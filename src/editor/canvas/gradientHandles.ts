import { surfaceProperty } from "#/doc/animation/animatable";
import { poseShape } from "#/doc/animation/pose";
import type { IPosedShape } from "#/doc/display/posed";
import { paintBoxOf } from "#/doc/display/reach";
import { gradientAxisOf, isGradient, type TGradientPaint } from "#/doc/look/paint";
import type { TPaint } from "#/doc/schema/paint";
import type { TShape } from "#/doc/schema/shape";
import { keepOnHotReload } from "#/lib/hot";
import { applyMatrix, type IBounds, type TVec } from "#/lib/math";

import { writeAnimated } from "../animating/animate";
import { editor, shapeById } from "../store/store";

import { sceneShown } from "./shown";

/**
 * A gradient worked on the canvas: which paint is in hand (a shape's fill, or one surface's
 * own), where its line and stops are on the page, and writing it back. The Gradient tool
 * drags these; the overlay draws them.
 */

export type TGradient = TGradientPaint;

export interface IGradientTarget {
	shapeId: string;
	/** The surface whose own fill it is; null for the shape's fill. */
	surfaceKey: string | null;
}

type TState = ReturnType<typeof editor>;

/** The surface last clicked with the tool, and which stop is picked: remembered between presses. */
const hand = keepOnHotReload("gradient-hand", () => ({
	shapeId: null as string | null,
	surfaceKey: null as string | null,
}));

/** Says which of a shape's paints the tool works on: a surface's own, or (null) the shape's fill. */
export const takeInHand = (shapeId: string, surfaceKey: string | null) => {
	hand.shapeId = shapeId;
	hand.surfaceKey = surfaceKey;
};

/** The shape as the panels have it: keyframes applied, effects left out. */
const shownOf = (state: TState, shapeId: string) => {
	const shape = shapeById(state.doc, shapeId);

	return shape ? poseShape(state.doc, shape, state.time, false) : null;
};

/** The paint the tool works on: of the shape being edited, or of the one selected shape. */
export const gradientTargetOf = (state: TState): IGradientTarget | null => {
	const { editingId, shapeIds, surfaceKeys } = state.selection;
	const shapeId = editingId ?? (shapeIds.length === 1 ? shapeIds[0] : null);
	const shown = shapeId ? shownOf(state, shapeId) : null;

	if (!shapeId || !shown || shown.isLocked) {
		return null;
	}

	const hasOwn = (key: string | null) => key !== null && (shown.surfaces[key] ?? null) !== null;
	// A surface selected while editing comes first, then the one last clicked with the tool.
	const picked = editingId && surfaceKeys.length === 1 ? surfaceKeys[0] : null;
	const remembered = hand.shapeId === shapeId ? hand.surfaceKey : null;
	const surfaceKey = hasOwn(picked) ? picked : hasOwn(remembered) ? remembered : null;

	return { shapeId, surfaceKey };
};

export const paintOfTarget = (state: TState, target: IGradientTarget): TPaint | null => {
	const shown = shownOf(state, target.shapeId);

	if (!shown) {
		return null;
	}

	return target.surfaceKey === null ? shown.fill : (shown.surfaces[target.surfaceKey] ?? null);
};

/** Writes the paint in hand: as a keyframe where it has keyframes. `coalesce` makes a drag one undo step. */
export const setPaintOfTarget = (target: IGradientTarget, paint: TPaint, coalesce?: string) => {
	editor().commit(
		(doc) => {
			writeAnimated(
				doc,
				target.shapeId,
				target.surfaceKey === null ? "fill" : surfaceProperty(target.surfaceKey),
				paint,
			);
		},
		{ coalesce },
	);
};

export interface IGradientGeometry {
	target: IGradientTarget;
	paint: TGradient;
	posed: IPosedShape;
	/** The box the gradient spans, in the shape's own space. */
	box: IBounds;
	/** Its first and last colours' places on the page (a radial one's middle and edge). */
	start: TVec;
	end: TVec;
	/** Each stop's place on the page, in the paint's own order. */
	stops: { at: TVec; color: string; index: number }[];
}

/** The shape as posed and the box its paint spans; what's needed to place a gradient that isn't one yet. */
export const boxOfTarget = (state: TState, target: IGradientTarget) => {
	const posed = sceneShown(state).byId.get(target.shapeId);
	const shown = shownOf(state, target.shapeId);

	if (!posed || !shown) {
		return null;
	}

	// The box of the shape as shown, with whatever paint is there (any paint spans the same box).
	const paint = paintOfTarget(state, target);
	const withPaint: TShape =
		target.surfaceKey === null
			? { ...posed.shape, fill: paint ?? { kind: "solid", color: "#000000" } }
			: posed.shape;
	const box = paintBoxOf({ ...posed, shape: withPaint }, target.surfaceKey);

	return box ? { posed, box } : null;
};

/** A spot on the page as a share of the box: [0, 0] its top left corner, [1, 1] its bottom right. */
export const shareOfSpot = (posed: IPosedShape, box: IBounds, at: TVec): TVec => {
	const [x, y] = applyMatrix(posed.inverse, at);

	return [
		(x - box.minX) / Math.max(box.maxX - box.minX, 1e-6),
		(y - box.minY) / Math.max(box.maxY - box.minY, 1e-6),
	];
};

/** A spot on the page in the shape's own space. */
export const localOfSpot = (posed: IPosedShape, at: TVec): TVec => applyMatrix(posed.inverse, at);

/** Where the gradient in hand lies on the page; null when the paint in hand isn't a gradient. */
export const gradientGeometryOf = (state: TState): IGradientGeometry | null => {
	const target = gradientTargetOf(state);
	const paint = target ? paintOfTarget(state, target) : null;

	if (!target || !isGradient(paint)) {
		return null;
	}

	const placed = boxOfTarget(state, target);

	if (!placed) {
		return null;
	}

	const { posed, box } = placed;
	const [from, to] = gradientAxisOf(paint, box);
	const start = applyMatrix(posed.matrix, from);
	const end = applyMatrix(posed.matrix, to);

	return {
		target,
		paint,
		posed,
		box,
		start,
		end,
		stops: paint.stops.map((stop, index) => ({
			index,
			color: stop.color,
			at: [
				start[0] + (end[0] - start[0]) * stop.offset,
				start[1] + (end[1] - start[1]) * stop.offset,
			],
		})),
	};
};
