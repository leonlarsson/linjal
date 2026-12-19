import { addEdge, addPoint } from "#/doc/network";
import { distance, type TVec } from "#/lib/math";

import { snap } from "../snapping";
import { editor } from "../store";
import { clearOverlay, setOverlay } from "../toolOverlay";

import { drawingShape, editShape, posedNow, settleOrigin, toLocal } from "./shared";
import type { IPointer, ITool } from "./types";

/**
 * A stretch of what's drawn: freehand, or with Shift a straight run from its first spot to its
 * second, along one of eight directions (`axis`, null until the pointer has gone far enough to
 * tell which).
 */
interface IStretch {
	spots: TVec[];
	isStraight: boolean;
	axis: TVec | null;
}

let stretches: IStretch[] | null = null;

/** How far the pointer goes, in screen px, before a straight run takes its direction. */
const AXIS_AFTER = 6;
/** How far off a straight run's line, in screen px, the pointer goes to turn a corner. */
const TURN_AFTER = 14;

const trailOf = (drawn: IStretch[]): TVec[] => drawn.flatMap((stretch) => stretch.spots);

/** The nearest of the eight directions to where `by` points. */
const axisOf = (by: TVec): TVec => {
	const angle = Math.round(Math.atan2(by[1], by[0]) / (Math.PI / 4)) * (Math.PI / 4);
	return [Math.cos(angle), Math.sin(angle)];
};

/**
 * Takes a straight run to the pointer: along its direction as far as the pointer has gone, and
 * round a corner into a new run once the pointer leaves its line.
 */
const drawStraight = (drawn: IStretch[], to: TVec, zoom: number) => {
	let run = drawn[drawn.length - 1];
	if (!run.isStraight) {
		const from = run.spots[run.spots.length - 1];
		run = { spots: [from, from], isStraight: true, axis: null };
		drawn.push(run);
	}
	const [from] = run.spots;
	const by: TVec = [to[0] - from[0], to[1] - from[1]];
	if (!run.axis) {
		if (Math.hypot(by[0], by[1]) * zoom < AXIS_AFTER) {
			return;
		}
		run.axis = axisOf(by);
	}
	const along = Math.max(by[0] * run.axis[0] + by[1] * run.axis[1], 0);
	const off = Math.abs(by[0] * run.axis[1] - by[1] * run.axis[0]);
	const end: TVec = [from[0] + run.axis[0] * along, from[1] + run.axis[1] * along];
	run.spots = [from, end];
	if (off * zoom > TURN_AFTER && along * zoom > AXIS_AFTER) {
		drawn.push({
			spots: [end, end],
			isStraight: true,
			axis: axisOf([to[0] - end[0], to[1] - end[1]]),
		});
		drawStraight(drawn, to, zoom);
	}
};

/** Fewer points for the same line: drops those within `tolerance` of the line through their neighbours (Ramer–Douglas–Peucker). */
export const simplifyLine = (points: TVec[], tolerance: number): TVec[] => {
	if (points.length <= 2) {
		return points;
	}
	const first = points[0];
	const last = points[points.length - 1];
	const span = distance(first, last);
	let farthest = 0;
	let worst = 0;
	for (let i = 1; i < points.length - 1; i++) {
		const [x, y] = points[i];
		const away =
			span < 1e-9
				? distance(points[i], first)
				: Math.abs(
						(last[1] - first[1]) * x -
							(last[0] - first[0]) * y +
							last[0] * first[1] -
							last[1] * first[0],
					) / span;
		if (away > worst) {
			worst = away;
			farthest = i;
		}
	}
	if (worst <= tolerance) {
		return [first, last];
	}
	return [
		...simplifyLine(points.slice(0, farthest + 1), tolerance).slice(0, -1),
		...simplifyLine(points.slice(farthest), tolerance),
	];
};

const onUp = () => {
	const drawn = stretches;
	stretches = null;
	clearOverlay();
	const state = editor();
	if (!drawn || trailOf(drawn).length < 2) {
		return;
	}
	const smoothing = state.toolOptions.pencilSmoothing;
	// Freehand stretches are thinned; a straight run is its two ends, which stay corners.
	const spots: TVec[] = [];
	const isCorner: boolean[] = [];
	for (const stretch of drawn) {
		const kept = stretch.isStraight
			? stretch.spots
			: simplifyLine(stretch.spots, (0.8 + smoothing * 5) / state.view.zoom);
		for (const spot of kept) {
			const last = spots[spots.length - 1];
			if (last && distance(last, spot) < 1e-6) {
				isCorner[spots.length - 1] ||= stretch.isStraight;
				continue;
			}
			spots.push(spot);
			isCorner.push(stretch.isStraight);
		}
	}
	if (spots.length < 2) {
		return;
	}
	const shapeId = drawingShape("Sketch");
	const posed = posedNow(shapeId);
	if (!posed) {
		return;
	}
	// The ends join what's already there, and each other: a loop drawn shut is a surface.
	const startSnap = snap(spots[0], { shape: posed });
	const endSnap = snap(spots[spots.length - 1], { shape: posed });
	const isLoop =
		spots.length > 3 && distance(spots[0], spots[spots.length - 1]) * state.view.zoom < 12;
	const local = spots.map((spot) => toLocal(posed, spot));
	const made: string[] = [];
	editShape(
		shapeId,
		(shape) => {
			const ids = local.map((spot, i) => {
				if (i === 0 && startSnap.pointId) {
					return startSnap.pointId;
				}
				if (i === local.length - 1) {
					if (isLoop) {
						return "";
					}
					if (endSnap.pointId) {
						return endSnap.pointId;
					}
				}
				return addPoint(shape, spot);
			});
			if (isLoop) {
				ids[ids.length - 1] = ids[0];
				local[local.length - 1] = local[0];
			}
			// Handles along the line through each point's neighbours make the corners flow.
			const count = local.length;
			const tangentAt = (i: number): TVec | null => {
				if (smoothing <= 0 || isCorner[i]) {
					return null;
				}
				const before = local[i - 1] ?? (isLoop ? local[count - 2] : null);
				const after = local[i + 1] ?? (isLoop ? local[1] : null);
				if (!before || !after) {
					return null;
				}
				const reach = 0.1 + smoothing * 0.14;
				return [(after[0] - before[0]) * reach, (after[1] - before[1]) * reach];
			};
			for (let i = 1; i < count; i++) {
				const leaving = tangentAt(i - 1);
				const arriving = tangentAt(i);
				const id = addEdge(shape, ids[i - 1], ids[i], {
					handleA: leaving,
					handleB: arriving ? [-arriving[0], -arriving[1]] : null,
				});
				if (id) {
					made.push(id);
				}
			}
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
		stretches = [{ spots: [pointer.doc], isStraight: false, axis: null }];
		setOverlay({ trail: trailOf(stretches) });
	},
	onMove: (pointer, isDown) => {
		if (!isDown || !stretches) {
			return;
		}
		const { zoom } = editor().view;
		if (pointer.shift) {
			drawStraight(stretches, pointer.doc, zoom);
			setOverlay({ trail: trailOf(stretches) });
			return;
		}
		let current = stretches[stretches.length - 1];
		const last = current.spots[current.spots.length - 1];
		if (distance(last, pointer.doc) * zoom >= 2) {
			// Shift let go: freehand again, on from where the straight run ended.
			if (current.isStraight) {
				current = { spots: [last], isStraight: false, axis: null };
				stretches.push(current);
			}
			current.spots = [...current.spots, pointer.doc];
			setOverlay({ trail: trailOf(stretches) });
		}
	},
	onUp,
	onCancel: () => {
		const had = stretches !== null;
		stretches = null;
		clearOverlay();
		return had;
	},
};
