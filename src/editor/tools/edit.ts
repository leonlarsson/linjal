import { pointProperty } from "#/doc/animation/animatable";
import type { IPosedShape } from "#/doc/display/posed";
import { curveOfEdge, isStraightEdge, pointOnCurve } from "#/doc/geometry/bezier";
import {
	edgesAtPoint,
	isPointSmooth,
	mergePoints,
	setEdgeCurved,
	setPointSmooth,
	splitEdge,
} from "#/doc/geometry/network";
import { edgeIdsOfSurfaceKey } from "#/doc/geometry/topology";
import type { TShape } from "#/doc/schema/shape";
import {
	applyMatrix,
	boundsContain,
	type IBounds,
	length,
	scale,
	sub,
	type TVec,
} from "#/lib/math";

import { valueAt, writeAnimated } from "../animating/animate";
import { cornerHandlesOf, type ICornerHandle, radiusAtHandle } from "../canvas/cornerHandles";
import { hitInShape, shapeAt, type THit } from "../canvas/hitTest";
import { constrainAngle, snap } from "../canvas/snapping";
import { clearOverlay, setOverlay, toolOverlay } from "../canvas/toolOverlay";
import { frameOfShape } from "../commands/symmetry";
import { editedShape, editor, type ISelection, NO_SELECTION, shapeById } from "../store/store";

import { editShape, pickReach, posedNow, sceneNow, toLocal } from "./shared";
import type { IPointer, ITool } from "./types";

/** Every point the selection takes with it: selected points, the ends of selected edges, the corners of selected surfaces. */
export const pointsOfSelection = (shape: Pick<TShape, "edges">, selection: ISelection) => {
	const ids = new Set(selection.pointIds);
	const edgeIds = new Set([
		...selection.edgeIds,
		...selection.surfaceKeys.flatMap(edgeIdsOfSurfaceKey),
	]);

	for (const edge of shape.edges) {
		if (edgeIds.has(edge.id)) {
			ids.add(edge.a);
			ids.add(edge.b);
		}
	}

	return ids;
};

type TDrag =
	| {
			kind: "points";
			shapeId: string;
			from: TVec;
			/** The point the drag started on, which snaps and welds. */
			primaryId: string | null;
			starts: Map<string, TVec>;
			hasMoved: boolean;
			weldTo: string | null;
			key: string;
	  }
	| {
			kind: "handle";
			shapeId: string;
			edgeId: string;
			end: "a" | "b";
			/** The handle across the point, kept in line with this one. */
			across: { edgeId: string; end: "a" | "b"; size: number } | null;
			key: string;
	  }
	| { kind: "bend"; shapeId: string; edgeId: string; t: number; key: string }
	| { kind: "corner"; shapeId: string; handle: ICornerHandle; key: string }
	| { kind: "box"; from: TVec; before: ISelection; hasMoved: boolean };

let drag: TDrag | null = null;
let gestureCount = 0;

const toggled = (list: string[], id: string) =>
	list.includes(id) ? list.filter((other) => other !== id) : [...list, id];

const hitOptions = (posed: IPosedShape) => {
	const { selection } = editor();

	return {
		points: true,
		surfaces: "all" as const,
		handlesOf: pointsOfSelection(posed.shape, selection),
	};
};

const hitNow = (pointer: IPointer): { posed: IPosedShape; hit: THit | null } | null => {
	const posed = posedNow(editor().selection.editingId);

	return posed
		? { posed, hit: hitInShape(posed, pointer.doc, pickReach(), hitOptions(posed)) }
		: null;
};

/** The corner handle under the pointer, of the points selected in the shape being edited. */
const cornerHandleAt = (pointer: IPointer) => {
	const state = editor();
	const posed = posedNow(state.selection.editingId);

	if (!posed || state.selection.pointIds.length === 0) {
		return null;
	}

	const reach = pickReach() * 1.3;
	const handle = cornerHandlesOf(posed, state.selection.pointIds, state.view.zoom).find(
		(one) => Math.hypot(one.at[0] - pointer.doc[0], one.at[1] - pointer.doc[1]) <= reach,
	);

	return handle ? { handle, shapeId: posed.base.id } : null;
};

const startMovingSelection = (shapeId: string, pointer: IPointer, primaryId: string | null) => {
	const state = editor();
	const shape = shapeById(state.doc, shapeId);

	if (!shape) {
		return;
	}

	const starts = new Map<string, TVec>();

	for (const id of pointsOfSelection(shape, state.selection)) {
		const value = valueAt(state.doc, shape, pointProperty(id), state.time);

		if (Array.isArray(value)) {
			starts.set(id, value);
		}
	}

	gestureCount++;
	drag = {
		kind: "points",
		shapeId,
		from: pointer.doc,
		primaryId,
		starts,
		hasMoved: false,
		weldTo: null,
		key: `edit-${gestureCount}`,
	};
};

const onDown = (pointer: IPointer) => {
	const state = editor();
	const corner = cornerHandleAt(pointer);
	const found = hitNow(pointer);
	gestureCount++;
	const key = `edit-${gestureCount}`;

	if (corner && found?.hit?.kind !== "point") {
		drag = { kind: "corner", ...corner, key };

		return;
	}

	if (!found?.hit) {
		// Nothing of the shape being edited: another shape steps in, else a box is dragged out.
		const other = shapeAt(sceneNow(), pointer.doc, pickReach());

		if (other && other.base.id !== state.selection.editingId) {
			state.select({ ...NO_SELECTION, shapeIds: [other.base.id], editingId: other.base.id });
			drag = null;

			return;
		}

		if (pointer.clickCount >= 2 && state.selection.editingId) {
			// Double click on nothing: out of the shape.
			state.select({ ...NO_SELECTION, shapeIds: [state.selection.editingId] });
			state.setTool("select");
			drag = null;

			return;
		}

		drag = { kind: "box", from: pointer.doc, before: state.selection, hasMoved: false };

		return;
	}

	const { hit, posed } = found;
	const shapeId = posed.base.id;
	const selection = state.selection;

	switch (hit.kind) {
		case "point": {
			if (pointer.clickCount >= 2) {
				const smooth = !isPointSmooth(posed.base, hit.pointId);
				editShape(shapeId, (shape) => setPointSmooth(shape, hit.pointId, smooth));
				drag = null;

				return;
			}

			if (pointer.shift) {
				state.select({ pointIds: toggled(selection.pointIds, hit.pointId) });
			} else if (!pointsOfSelection(posed.shape, selection).has(hit.pointId)) {
				state.select({ pointIds: [hit.pointId], edgeIds: [], surfaceKeys: [] });
			}

			startMovingSelection(shapeId, pointer, hit.pointId);

			return;
		}
		case "handle": {
			const edge = posed.base.edges.find((candidate) => candidate.id === hit.edgeId);
			const pointId = hit.end === "a" ? edge?.a : edge?.b;
			const others = pointId
				? edgesAtPoint(posed.base, pointId).filter((other) => other.id !== hit.edgeId)
				: [];
			const other = others.length === 1 ? others[0] : null;
			const otherEnd = other && other.a === pointId ? "a" : "b";
			const otherHandle = other && (otherEnd === "a" ? other.handleA : other.handleB);
			drag = {
				kind: "handle",
				shapeId,
				edgeId: hit.edgeId,
				end: hit.end,
				across:
					other && otherHandle && !pointer.alt
						? { edgeId: other.id, end: otherEnd, size: length(otherHandle) }
						: null,
				key,
			};

			return;
		}
		case "edge": {
			if (pointer.clickCount >= 2) {
				// Double click: a new point on the line, right there.
				let made: string | null = null;
				editShape(shapeId, (shape) => {
					made = splitEdge(shape, hit.edgeId, hit.t)?.pointId ?? null;
				});

				if (made) {
					state.select({ pointIds: [made], edgeIds: [], surfaceKeys: [] });
				}

				drag = null;

				return;
			}

			if (pointer.alt) {
				drag = { kind: "bend", shapeId, edgeId: hit.edgeId, t: hit.t, key };

				return;
			}

			if (pointer.shift) {
				state.select({ edgeIds: toggled(selection.edgeIds, hit.edgeId) });
			} else if (!selection.edgeIds.includes(hit.edgeId)) {
				state.select({ pointIds: [], edgeIds: [hit.edgeId], surfaceKeys: [] });
			}

			startMovingSelection(shapeId, pointer, null);

			return;
		}
		case "surface": {
			if (pointer.shift) {
				state.select({ surfaceKeys: toggled(selection.surfaceKeys, hit.key) });
			} else if (!selection.surfaceKeys.includes(hit.key)) {
				state.select({ pointIds: [], edgeIds: [], surfaceKeys: [hit.key] });
			}

			startMovingSelection(shapeId, pointer, null);

			return;
		}
	}
};

const hover = (pointer: IPointer) => {
	const found = hitNow(pointer);
	let next: ReturnType<typeof toolOverlay>["hover"] = null;

	if (found?.hit) {
		const { hit } = found;
		const shapeId = hit.shapeId;

		if (hit.kind === "point") {
			next = { shapeId, pointId: hit.pointId };
		} else if (hit.kind === "edge") {
			next = { shapeId, edgeId: hit.edgeId };
		} else if (hit.kind === "surface") {
			next = { shapeId, surfaceKey: hit.key };
		}
	} else {
		const other = shapeAt(sceneNow(), pointer.doc, pickReach());

		if (other && other.base.id !== editor().selection.editingId) {
			next = { shapeId: other.base.id };
		}
	}

	const isOnCorner = found?.hit?.kind !== "point" && cornerHandleAt(pointer) !== null;

	if (isOnCorner) {
		next = null;
	}

	const cursor =
		isOnCorner || found?.hit?.kind === "handle" || found?.hit?.kind === "point" ? "move" : null;

	if (
		JSON.stringify(next) !== JSON.stringify(toolOverlay().hover) ||
		toolOverlay().cursor !== cursor
	) {
		setOverlay({ hover: next, cursor });
	}
};

const onMove = (pointer: IPointer, isDown: boolean) => {
	const state = editor();

	if (!isDown || !drag) {
		hover(pointer);

		return;
	}

	const current = drag;

	switch (current.kind) {
		case "points": {
			const posed = posedNow(current.shapeId);

			if (!posed) {
				return;
			}

			if (
				!current.hasMoved &&
				Math.hypot(pointer.doc[0] - current.from[0], pointer.doc[1] - current.from[1]) *
					state.view.zoom <
					3
			) {
				return;
			}

			current.hasMoved = true;
			const target = pointer.shift ? constrainAngle(current.from, pointer.doc) : pointer.doc;
			let delta = sub(toLocal(posed, target), toLocal(posed, current.from));
			current.weldTo = null;
			const primaryStart = current.primaryId ? current.starts.get(current.primaryId) : undefined;

			if (primaryStart) {
				// The grabbed point goes where the pointer is, and snaps: onto another point to
				// join the two, or to the grid.
				const wanted = applyMatrix(posed.matrix, [
					primaryStart[0] + delta[0],
					primaryStart[1] + delta[1],
				]);
				const frame = frameOfShape(posed);
				const snapped = snap(wanted, {
					shape: posed,
					// A shape that repeats joins its copies at its center and mirror lines.
					symmetry: frame && { frame },
					exclude: new Set(current.starts.keys()),
					isOff: pointer.mod,
				});
				delta = sub(toLocal(posed, snapped.at), primaryStart);
				current.weldTo = snapped.kind === "point" ? (snapped.pointId ?? null) : null;
				setOverlay({ snap: snapped.kind ? { at: snapped.at, kind: snapped.kind } : null });
			}

			state.commit(
				(doc) => {
					for (const [id, start] of current.starts) {
						writeAnimated(doc, current.shapeId, pointProperty(id), [
							start[0] + delta[0],
							start[1] + delta[1],
						]);
					}
				},
				{ coalesce: current.key },
			);
			state.setStatus(
				current.weldTo
					? "Release to weld points"
					: `Move  ${delta[0].toFixed(1)}, ${delta[1].toFixed(1)}`,
			);
			break;
		}
		case "handle": {
			const posed = posedNow(current.shapeId);
			const edge = posed?.shape.edges.find((candidate) => candidate.id === current.edgeId);
			const point = edge && posed?.index.pointById.get(current.end === "a" ? edge.a : edge.b);

			if (!posed || !point) {
				return;
			}

			const local = toLocal(posed, pointer.doc);
			const handle: TVec = [local[0] - point.x, local[1] - point.y];
			editShape(
				current.shapeId,
				(shape) => {
					const own = shape.edges.find((candidate) => candidate.id === current.edgeId);

					if (!own) {
						return;
					}

					if (current.end === "a") {
						own.handleA = handle;
					} else {
						own.handleB = handle;
					}

					const across =
						current.across &&
						shape.edges.find((candidate) => candidate.id === current.across?.edgeId);
					const size = length(handle);

					if (current.across && across && size > 1e-6) {
						const opposite = scale(handle, -current.across.size / size);

						if (current.across.end === "a") {
							across.handleA = opposite;
						} else {
							across.handleB = opposite;
						}
					}
				},
				{ coalesce: current.key },
			);
			break;
		}
		case "corner": {
			const radius = radiusAtHandle(current.handle, pointer.doc, state.view.zoom);
			// Every selected point takes the radius, so a whole outline rounds at once.
			const ids = new Set(state.selection.pointIds);
			editShape(
				current.shapeId,
				(shape) => {
					for (const point of shape.points) {
						if (ids.has(point.id)) {
							point.cornerRadius = radius;
						}
					}
				},
				{ coalesce: current.key },
			);
			state.setStatus(`Corner radius  ${radius}`);
			break;
		}
		case "bend": {
			const posed = posedNow(current.shapeId);

			if (!posed) {
				return;
			}

			const local = toLocal(posed, pointer.doc);
			const t = Math.min(Math.max(current.t, 0.15), 0.85);
			editShape(
				current.shapeId,
				(shape) => {
					const edge = shape.edges.find((candidate) => candidate.id === current.edgeId);
					const a = edge && shape.points.find((point) => point.id === edge.a);
					const b = edge && shape.points.find((point) => point.id === edge.b);

					if (!edge || !a || !b) {
						return;
					}

					if (isStraightEdge(edge)) {
						setEdgeCurved(shape, edge.id, true);
					}

					// Both handles move so the curve passes through the pointer where it was grabbed.
					const on = pointOnCurve(curveOfEdge(edge, [a.x, a.y], [b.x, b.y]), t);
					const pull = scale(sub(local, on), 1 / (3 * t * (1 - t) * ((1 - t) ** 2 + t ** 2)));
					const handleA = edge.handleA ?? [0, 0];
					const handleB = edge.handleB ?? [0, 0];
					edge.handleA = [handleA[0] + pull[0] * (1 - t), handleA[1] + pull[1] * (1 - t)];
					edge.handleB = [handleB[0] + pull[0] * t, handleB[1] + pull[1] * t];
				},
				{ coalesce: current.key },
			);
			break;
		}
		case "box": {
			current.hasMoved = true;
			const box: IBounds = {
				minX: Math.min(current.from[0], pointer.doc[0]),
				minY: Math.min(current.from[1], pointer.doc[1]),
				maxX: Math.max(current.from[0], pointer.doc[0]),
				maxY: Math.max(current.from[1], pointer.doc[1]),
			};
			setOverlay({ box, isSelectionBox: true });
			const posed = posedNow(state.selection.editingId);

			if (!posed) {
				return;
			}

			const inside = posed.shape.points
				.filter((point) => boundsContain(box, applyMatrix(posed.matrix, [point.x, point.y])))
				.map((point) => point.id);
			state.select({
				pointIds: pointer.shift ? [...new Set([...current.before.pointIds, ...inside])] : inside,
				edgeIds: pointer.shift ? current.before.edgeIds : [],
				surfaceKeys: pointer.shift ? current.before.surfaceKeys : [],
			});
			break;
		}
	}
};

const onUp = (pointer: IPointer) => {
	const state = editor();
	const current = drag;
	drag = null;

	if (current?.kind === "points" && current.hasMoved && current.primaryId && current.weldTo) {
		const { primaryId, weldTo } = current;
		editShape(current.shapeId, (shape) => mergePoints(shape, weldTo, primaryId), {
			changesSurfaces: true,
		});
		state.select({ pointIds: [weldTo], edgeIds: [], surfaceKeys: [] });
	}

	if (current?.kind === "box" && !current.hasMoved && !pointer.shift) {
		state.select({ pointIds: [], edgeIds: [], surfaceKeys: [] });
	}

	clearOverlay();
	state.endCoalescing();
	state.setStatus(null);
};

export const editTool: ITool = {
	id: "edit",
	name: "Edit points",
	key: "A",
	hint: "Click: select · Drag: move · Drop a point on another: weld · Alt+drag an edge: bend · Double-click an edge: add a point · Double-click a point: smooth · Drag a corner's ring: round it",
	cursor: "default",
	onDown: (pointer) => {
		// With no shape open, the first click opens the one under it.
		if (!editedShape(editor())) {
			const hit = shapeAt(sceneNow(), pointer.doc, pickReach());

			if (hit) {
				editor().select({ ...NO_SELECTION, shapeIds: [hit.base.id], editingId: hit.base.id });
			} else {
				editor().select(NO_SELECTION);
			}

			return;
		}

		onDown(pointer);
	},
	onMove,
	onUp,
	onCancel: () => {
		const had = drag !== null;
		drag = null;
		clearOverlay();

		return had;
	},
};
