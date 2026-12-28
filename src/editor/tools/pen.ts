import type { IPosedShape } from "#/doc/display/posed";
import type { TCurve } from "#/doc/geometry/bezier";
import {
	addEdge,
	addPoint,
	connectWithLine,
	edgesAtPoint,
	removeLoosePoints,
	splitEdge,
} from "#/doc/geometry/network";
import type { TShape } from "#/doc/schema/shape";
import {
	applyMatrix,
	applyToDirection,
	length,
	multiply,
	scale,
	sub,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import { constrainAngle, type ISnap, snap } from "../canvas/snapping";
import { clearOverlay, setOverlay } from "../canvas/toolOverlay";
import { finishRepeated, type ISymmetryInHand, playOn, symmetryInHand } from "../commands/symmetry";
import { editor, NO_SELECTION, shapeById } from "../store/store";

import { drawingShape, dropIfEmpty, editShape, posedNow, settleOrigin, toLocal } from "./shared";
import type { IPointer, ITool } from "./types";

/**
 * The line being drawn: which shape, the point it last reached, the curve handle leaving it,
 * and the points it went through before, latest last.
 */
let chain: {
	shapeId: string;
	lastId: string;
	outHandle: TVec | null;
	trail: string[];
	/** It repeats and is a shape of its own: once it ends, the next line is another. */
	isOwn: boolean;
	/** It began on the center or a mirror line: reaching one again closes it with its copies. */
	startsOnCopies: boolean;
} | null = null;

/**
 * The line as it stands in the document now. An undo can take away the point the pen last
 * reached: the line then carries on from the latest point of its own that's still there, and
 * is over when none is.
 */
const standing = () => {
	if (!chain) {
		return null;
	}

	const shape = shapeById(editor().doc, chain.shapeId);
	const has = (id: string) => shape?.points.some((point) => point.id === id) ?? false;

	if (has(chain.lastId)) {
		return chain;
	}

	const trail = [...chain.trail];
	let back = trail.pop();

	while (back !== undefined && !has(back)) {
		back = trail.pop();
	}

	chain = back === undefined ? null : { ...chain, lastId: back, outHandle: null, trail };

	return chain;
};

/** The click in progress: dragging it out turns the corner into a curve. */
let press: {
	shapeId: string;
	pointId: string;
	edgeId: string | null;
	at: TVec;
	key: string;
	/** The click reached something already there: the line ends when it's let go. */
	endsLine: boolean;
	/** The mirror line it landed on: a handle dragged nearly square to it goes square to it. */
	mirror: TMatrix | null;
} | null = null;

let gestureCount = 0;

const lastOnPage = (): TVec | null => {
	standing();
	const posed = chain && posedNow(chain.shapeId);
	const point = posed?.index.pointById.get(chain?.lastId ?? "");

	return posed && point ? applyMatrix(posed.matrix, [point.x, point.y]) : null;
};

const firstOf = ({ trail, lastId }: { trail: string[]; lastId: string }) => trail[0] ?? lastId;

/** The handle of the one curve that leaves a point, if there is one. */
const handleLeaving = (shape: Pick<TShape, "edges">, pointId: string): TVec | null => {
	const edges = shape.edges.filter((edge) => edge.a === pointId || edge.b === pointId);
	const [only] = edges;

	return edges.length !== 1 ? null : only.a === pointId ? only.handleA : only.handleB;
};

/** Where the line in hand began, on the page. */
const startOnPage = (): TVec | null => {
	const posed = chain && posedNow(chain.shapeId);
	const point = chain && posed?.index.pointById.get(firstOf(chain));

	return posed && point ? applyMatrix(posed.matrix, [point.x, point.y]) : null;
};

/** Where the pointer lands: snapped, and when the line repeats, to where it'd meet its copies. */
const snapNow = (pointer: IPointer, posed: IPosedShape | null, repeats: ISymmetryInHand | null) =>
	snap(targetOf(pointer), {
		shape: posed,
		toEdges: true,
		symmetry: repeats && { frame: repeats.frame, start: startOnPage() },
		isOff: pointer.mod,
	});

/** Whether a line that lands there is closed by its own copies, so there's nothing more to draw. */
const closesWithCopies = ({ symmetry }: ISnap) =>
	chain !== null && symmetry !== undefined && (symmetry.kind === "start" || chain.startsOnCopies);

/** How far off square to a mirror line, at most, a handle is taken to be meant square to it. */
const SQUARE_WITHIN = Math.cos((12 * Math.PI) / 180);

/** A handle square to a mirror line where it nearly is, so the line runs smoothly into its mirror image. */
const squareTo = (mirror: TMatrix, pull: TVec): TVec => {
	const across = scale(sub(pull, applyToDirection(mirror, pull)), 0.5);

	return length(across) >= SQUARE_WITHIN * length(pull) ? across : pull;
};

const finish = () => {
	const had = chain !== null;
	const shapeId = chain?.shapeId ?? null;
	const isOwn = chain?.isOwn ?? false;
	chain = null;
	press = null;
	clearOverlay();

	if (shapeId) {
		const shape = shapeById(editor().doc, shapeId);
		const used = new Set(shape?.edges.flatMap((edge) => [edge.a, edge.b]));

		if (shape?.points.some((point) => !used.has(point.id) && !point.isDot)) {
			editShape(shapeId, (draft) => removeLoosePoints(draft));
		}

		dropIfEmpty(shapeId);
	}

	if (had) {
		// The line is done: its last point no longer stands out as the one being drawn from.
		editor().select({ pointIds: [], edgeIds: [], surfaceKeys: [] });
	}

	if (isOwn && shapeById(editor().doc, shapeId)) {
		finishRepeated();
	} else if (isOwn) {
		editor().select(NO_SELECTION);
	}

	editor().setStatus(null);

	if (had) {
		playOn();
	}

	return had;
};

const targetOf = (pointer: IPointer): TVec => {
	const from = lastOnPage();

	return pointer.shift && from ? constrainAngle(from, pointer.doc) : pointer.doc;
};

const onDown = (pointer: IPointer) => {
	const state = editor();
	standing();

	if (chain && chain.shapeId !== state.selection.editingId) {
		chain = null;
	}

	const repeats = symmetryInHand(state);
	gestureCount++;
	const key = `pen-${gestureCount}`;
	const shapeId = chain?.shapeId ?? drawingShape("Line", {}, key);
	const posed = posedNow(shapeId);

	if (!posed) {
		return;
	}

	const snapped = snapNow(pointer, posed, repeats);
	const isClosed = closesWithCopies(snapped);
	const local = toLocal(posed, snapped.at);
	const from = chain;
	let pointId = snapped.pointId ?? null;
	let edgeId: string | null = null;
	editShape(
		shapeId,
		(shape) => {
			if (!pointId && snapped.edge) {
				pointId = splitEdge(shape, snapped.edge.edgeId, snapped.edge.t)?.pointId ?? null;
			}

			pointId ??= addPoint(shape, local);

			if (from && from.lastId !== pointId) {
				if (from.outHandle) {
					edgeId = addEdge(shape, from.lastId, pointId, { handleA: from.outHandle });
				} else {
					// A straight line joins everything it crosses on the way.
					const made = connectWithLine(shape, from.lastId, pointId);
					edgeId = made[made.length - 1] ?? null;
				}

				if (snapped.pointId && edgeId && !pointer.alt) {
					// Ending on a point a curve already leaves: the line arrives along that curve's
					// handle, so the two meet smoothly. Dragging out of the click still reshapes it,
					// and Alt leaves a corner.
					const arriving = shape.edges.find((edge) => edge.id === edgeId);
					const others = shape.edges.filter(
						(edge) => edge.id !== edgeId && (edge.a === pointId || edge.b === pointId),
					);
					const leaving =
						others.length === 1
							? others[0].a === pointId
								? others[0].handleA
								: others[0].handleB
							: null;

					if (arriving && leaving) {
						const mirrored: TVec = [-leaving[0], -leaving[1]];

						if (arriving.b === pointId) {
							arriving.handleB = mirrored;
						} else {
							arriving.handleA = mirrored;
						}
					}
				}
			}

			const meets = snapped.symmetry?.kind === "start" ? snapped.symmetry.copy : null;
			const leaving = meets && !pointer.alt && from ? handleLeaving(shape, firstOf(from)) : null;
			const last = shape.edges.find((edge) => edge.id === edgeId);

			if (meets && leaving && last) {
				// Closing a ring with its copies: it arrives along the handle the next copy leaves by.
				const onCopy = applyToDirection(
					multiply(posed.inverse, multiply(meets, posed.matrix)),
					leaving,
				);
				last.handleB = [-onCopy[0], -onCopy[1]];
			}

			settleOrigin(shape);
		},
		// One undo step with the curve dragged out of this click.
		{ changesSurfaces: true, coalesce: key },
	);

	if (!pointId) {
		return;
	}

	if (from && from.lastId === pointId) {
		// The same point again (a double click): the line ends here.
		finish();

		return;
	}

	// The line has reached something that was already there: it ends here, once the click is
	// let go, so dragging out of it can still curve the last stretch.
	const endsLine = from !== null && (isClosed || Boolean(snapped.pointId || snapped.edge));
	const at = endsLine ? (posed.index.pointById.get(pointId) ?? null) : null;
	// Picking a line up again at its end: it carries on along the curve that arrives there.
	const ends = !from && snapped.pointId && !pointer.alt ? edgesAtPoint(posed.shape, pointId) : [];
	const arrives =
		ends.length === 1 ? (ends[0].a === pointId ? ends[0].handleA : ends[0].handleB) : null;
	chain = {
		shapeId,
		lastId: pointId,
		outHandle: arrives ? [-arrives[0], -arrives[1]] : null,
		trail: from ? [...from.trail, from.lastId] : [],
		isOwn: from ? from.isOwn : repeats !== null && !repeats.into,
		startsOnCopies: from ? from.startsOnCopies : snapped.symmetry !== undefined,
	};
	press = {
		shapeId,
		pointId,
		edgeId,
		at: at ? [at.x, at.y] : local,
		key,
		endsLine,
		mirror: snapped.symmetry?.kind === "mirror" ? snapped.symmetry.copy : null,
	};
	state.select({ pointIds: [pointId], edgeIds: [], surfaceKeys: [] });
	setOverlay({ lines: [], curves: [], snap: null });
};

const onMove = (pointer: IPointer, isDown: boolean) => {
	const state = editor();
	const line = standing();

	if (isDown && press && line) {
		// Dragging out of a click pulls curve handles out of the point.
		const posed = posedNow(press.shapeId);

		if (!posed) {
			return;
		}

		const start = applyMatrix(posed.matrix, press.at);
		const dragged = sub(pointer.doc, start);
		const pull = applyToDirection(
			posed.inverse,
			press.mirror && !pointer.mod ? squareTo(press.mirror, dragged) : dragged,
		);

		if (Math.hypot(pull[0], pull[1]) * state.view.zoom < 4) {
			return;
		}

		line.outHandle = pull;
		const { edgeId, pointId } = press;

		if (edgeId) {
			editShape(
				press.shapeId,
				(shape) => {
					const edge = shape.edges.find((candidate) => candidate.id === edgeId);

					if (edge?.b === pointId) {
						edge.handleB = [-pull[0], -pull[1]];
					} else if (edge) {
						edge.handleA = [-pull[0], -pull[1]];
					}
				},
				{ coalesce: press.key },
			);
		}

		const at = applyMatrix(posed.matrix, press.at);
		const out = applyMatrix(posed.matrix, [press.at[0] + pull[0], press.at[1] + pull[1]]);
		const back = applyMatrix(posed.matrix, [press.at[0] - pull[0], press.at[1] - pull[1]]);
		setOverlay({
			handles: [
				[at, out],
				[at, back],
			],
			lines: [],
			curves: [],
		});

		return;
	}

	const posed = posedNow(chain?.shapeId ?? state.selection.editingId);
	const repeats = symmetryInHand(state);
	const snapped = snapNow(pointer, posed, repeats);
	const copies = repeats?.frame.copies.slice(1) ?? [];
	const from = lastOnPage();
	const marker = snapped.kind ? { at: snapped.at, kind: snapped.kind } : null;

	if (!chain || !from || !posed) {
		setOverlay({ snap: marker, lines: [], curves: [] });

		return;
	}

	if (chain.outHandle) {
		const point = posed.index.pointById.get(chain.lastId);
		const control = point
			? applyMatrix(posed.matrix, [point.x + chain.outHandle[0], point.y + chain.outHandle[1]])
			: from;
		const curve: TCurve = [from, control, snapped.at, snapped.at];
		setOverlay({ snap: marker, lines: [], curves: [curve], handles: [[from, control]], copies });
	} else {
		setOverlay({ snap: marker, lines: [[from, snapped.at]], curves: [], handles: [], copies });
	}

	state.setStatus(
		snapped.symmetry
			? closesWithCopies(snapped)
				? "Click to close the line with its copies"
				: "Click to join the copies here"
			: snapped.kind === "point"
				? "Click to join this point"
				: snapped.kind === "edge"
					? "Click to join this edge at a new point"
					: "Click for a corner, drag for a curve. Enter or Esc ends the line.",
	);
};

const onUp = () => {
	if (press?.endsLine) {
		editor().endCoalescing();
		finish();

		return;
	}

	press = null;
	editor().endCoalescing();
	setOverlay({ handles: [] });
};

export const penTool: ITool = {
	id: "pen",
	name: "Pen",
	key: "P",
	hint: "Click: add a point · Drag: curve · Enter or Esc: end the line · Esc again: back to Select",
	cursor: "crosshair",
	onDown,
	onMove,
	onUp,
	onConfirm: finish,
	onCancel: () => {
		if (finish()) {
			return true;
		}

		// No line in progress: Escape puts the pen down, with what was drawn selected as a whole.
		const state = editor();
		const { editingId, shapeIds } = state.selection;
		state.select({ ...NO_SELECTION, shapeIds: editingId ? [editingId] : shapeIds });
		state.setTool("select");

		return true;
	},
	onLeave: finish,
};
