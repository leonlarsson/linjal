import { addEdge, addPoint } from "#/doc/geometry/network";
import { newShape } from "#/doc/makers";
import { type TShape } from "#/doc/schema/shape";
import { applyMatrix, distance, type TVec } from "#/lib/math";

import { type ISnap, snap } from "../canvas/snapping";
import { clearOverlay, setOverlay } from "../canvas/toolOverlay";
import {
	addRepeated,
	finishRepeated,
	type ISymmetryInHand,
	intoFrame,
	networkThrough,
	repeatedShape,
	symmetryInHand,
} from "../commands/symmetry";
import { editor } from "../store/store";

import {
	drawFreehand,
	drawStraight,
	handlesOf,
	type IJoinedSpots,
	type IStretch,
	joinedSpots,
	networkAlong,
	newStretch,
	settledLineOf,
	trailOf,
} from "./freehand";
import {
	drawingShape,
	editShape,
	lookOfBrush,
	posedNow,
	settleOrigin,
	shapeDrawnInto,
	toLocal,
} from "./shared";
import type { IPointer, ITool } from "./types";

/** What a line that repeats is drawn with, from the press on. */
interface IRepeating extends ISymmetryInHand {
	/** The shape it'll be, with nothing in it yet. */
	blank: TShape;
	/** Where it began: on something it joins, if there was anything near. */
	start: ISnap;
	/** From the pointer to where the line began, taken back little by little as it goes. */
	pull: TVec;
	gone: number;
}

interface ILine {
	stretches: IStretch[];
	repeating: IRepeating | null;
	/** What it looks like while it's drawn, when it doesn't repeat. */
	look: TShape;
}

let line: ILine | null = null;

/** How close to where it began a line ends to be shut, in screen px. */
const SHUT_WITHIN = 12;
/** How far a line goes, for each px it was pulled to begin on something, till it's under the pointer again. */
const PULL_OVER = 5;

/** How far a spot may lie off the line before it's kept, in document units. */
const toleranceNow = () => {
	const { toolOptions, view } = editor();

	return (0.8 + toolOptions.pencilSmoothing * 5) / view.zoom;
};

const isShut = (spots: TVec[]) =>
	spots.length > 3 &&
	distance(spots[0], spots[spots.length - 1]) * editor().view.zoom < SHUT_WITHIN;

/** Where an end of a line that repeats lands: on a point or a copy near it, else where it is. */
const endSnapOf = (at: TVec, { frame, into }: ISymmetryInHand, isOff: boolean, start?: TVec) => {
	const found = snap(at, { shape: into, symmetry: { frame, start }, isOff });

	return found.pointId || found.symmetry ? found : { at, kind: null };
};

/** How the shape being edited looks, for a line that goes into it. */
const lookOfShape = ({ stroke, stamps, glow, opacity, blend, hueShift }: TShape) => ({
	stroke,
	stamps,
	glow,
	opacity,
	blend,
	hueShift,
});

const isSeen = ({ fill, stroke, stamps }: TShape) =>
	fill !== null || stamps.enabled || (stroke.enabled && stroke.width > 0);

/** A shape with nothing in it that looks as the next line will: like the brush, or the shape it goes into. */
const lookOfNext = (): TShape => {
	const into = posedNow(shapeDrawnInto()?.id ?? null);

	if (!into) {
		return newShape(lookOfBrush());
	}

	// The line is shown on the page, where the shape can be larger or smaller than it's kept.
	const [a, b, c, d] = into.matrix;
	const look = lookOfShape(into.shape);
	const width = look.stroke.width * Math.sqrt(Math.abs(a * d - b * c));

	return newShape({ ...look, stroke: { ...look.stroke, width } });
};

/** The line as a shape that repeats, as it'll be kept. */
const shapeAlong = (joined: IJoinedSpots, { blank, frame }: IRepeating): TShape => ({
	...blank,
	...networkThrough(
		networkAlong(joined, editor().toolOptions.pencilSmoothing, blank.fill !== null),
		intoFrame(frame),
	),
});

const showLine = (pointer: IPointer) => {
	if (!line) {
		return;
	}

	const { stretches, repeating, look } = line;

	if (!repeating) {
		const { spots, isCorner } = settledLineOf(stretches, toleranceNow());

		if (!isSeen(look) || spots.length < 2) {
			setOverlay({ trail: trailOf(stretches) });

			return;
		}

		const drawn = joinedSpots({ spots, isCorner }, isShut(spots));
		const { pencilSmoothing } = editor().toolOptions;
		setOverlay({
			drawnShape: { ...look, ...networkAlong(drawn, pencilSmoothing) },
		});

		return;
	}

	const spots = settledLineOf(stretches, toleranceNow());

	if (spots.spots.length < 2) {
		return;
	}

	const [first] = spots.spots;
	const end = endSnapOf(spots.spots[spots.spots.length - 1], repeating, pointer.mod, first);
	const isJoined = isShut(spots.spots) || end.kind !== null;
	setOverlay({
		...(isSeen(repeating.blank)
			? {
					drawnShape: shapeAlong(
						joinedSpots(spots, false, repeating.start.symmetry ?? null),
						repeating,
					),
				}
			: // Nothing of it would show: its path does instead.
				{ trail: spots.spots, copies: repeating.frame.copies.slice(1) }),
		// Where it joins something if it's let go now.
		snap: isJoined
			? { at: isShut(spots.spots) ? first : end.at, kind: end.kind === "edge" ? "edge" : "point" }
			: null,
	});
};

const onUp = (pointer: IPointer) => {
	const drawn = line;
	line = null;
	clearOverlay();
	const state = editor();

	if (!drawn || trailOf(drawn.stretches).length < 2) {
		return;
	}

	const smoothing = state.toolOptions.pencilSmoothing;
	const { stretches, repeating } = drawn;
	const thinned = settledLineOf(stretches, toleranceNow());
	const { spots } = thinned;

	if (spots.length < 2) {
		return;
	}

	const isLoop = isShut(spots);
	const end =
		repeating && !isLoop
			? endSnapOf(spots[spots.length - 1], repeating, pointer.mod, spots[0])
			: null;
	const joined = joinedSpots(
		thinned,
		isLoop,
		repeating?.start.symmetry ?? null,
		end?.symmetry ?? null,
	);

	if (repeating && !repeating.into) {
		addRepeated(shapeAlong(joined, repeating));
		finishRepeated();

		return;
	}

	const shapeId = drawingShape("Sketch");
	const posed = posedNow(shapeId);

	if (!posed) {
		return;
	}

	// The ends join what's already there, and each other: a loop drawn shut is a surface.
	const startId = snap(spots[0], { shape: posed }).pointId;
	const endId = isLoop ? undefined : snap(spots[spots.length - 1], { shape: posed }).pointId;
	const into = (spot: TVec | null) => spot && applyMatrix(posed.inverse, spot);
	const local: IJoinedSpots = {
		...joined,
		spots: joined.spots.map((spot) => toLocal(posed, spot)),
		before: into(joined.before),
		after: into(joined.after),
	};
	const made: string[] = [];
	editShape(
		shapeId,
		(shape) => {
			const ids: string[] = [];
			local.spots.forEach((spot, i) => {
				const isLast = i === local.spots.length - 1;
				const known = i === 0 ? startId : isLast ? (isLoop ? ids[0] : endId) : undefined;
				ids.push(known ?? addPoint(shape, spot));
			});
			const handles = handlesOf(local, smoothing);
			handles.forEach(([handleA, handleB], i) => {
				const id = addEdge(shape, ids[i], ids[i + 1], { handleA, handleB });

				if (id) {
					made.push(id);
				}
			});
			settleOrigin(shape);
		},
		{ changesSurfaces: true },
	);
	state.select({ pointIds: [], edgeIds: made, surfaceKeys: [] });
};

export const pencilTool: ITool = {
	id: "pencil",
	name: "Pencil",
	key: "B",
	hint: "Drag: draw freehand · Shift: straight lines, turning corners · Start or end on a point: join it · End where you started: close a surface",
	cursor: "crosshair",
	onDown: (pointer: IPointer) => {
		const repeats = symmetryInHand();

		if (!repeats) {
			line = { stretches: [newStretch(pointer.doc)], repeating: null, look: lookOfNext() };
			showLine(pointer);

			return;
		}

		const start = endSnapOf(pointer.doc, repeats, pointer.mod);
		const blank = repeatedShape(repeats.frame, {
			name: "Sketch",
			...(repeats.into ? lookOfShape(repeats.into.shape) : lookOfBrush()),
		});
		line = {
			stretches: [newStretch(start.at)],
			look: blank,
			repeating: {
				...repeats,
				blank,
				start,
				pull: [start.at[0] - pointer.doc[0], start.at[1] - pointer.doc[1]],
				gone: 0,
			},
		};
	},
	onMove: (pointer, isDown) => {
		if (!isDown || !line) {
			const repeats = isDown ? null : symmetryInHand();

			if (repeats) {
				// Where a line begun here would join its copies.
				const { at, kind } = endSnapOf(pointer.doc, repeats, pointer.mod);
				setOverlay({ snap: kind ? { at, kind } : null });
			}

			return;
		}

		const { zoom } = editor().view;
		const { stretches, repeating } = line;

		if (pointer.shift) {
			drawStraight(stretches, pointer.doc, zoom);
			showLine(pointer);

			return;
		}

		let to = pointer.doc;

		if (repeating) {
			const { pull } = repeating;
			const over = Math.hypot(pull[0], pull[1]) * PULL_OVER;
			const [from] = stretches[0].spots;
			repeating.gone = Math.max(repeating.gone, distance(from, to));
			const share = over > 0 ? Math.max(1 - repeating.gone / over, 0) : 0;
			to = [to[0] + pull[0] * share, to[1] + pull[1] * share];
		}

		if (drawFreehand(stretches, to, zoom)) {
			showLine(pointer);
		}
	},
	onUp,
	onCancel: () => {
		const had = line !== null;
		line = null;
		clearOverlay();

		return had;
	},
};
