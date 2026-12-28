import { type TPaint, type TPaintSpan } from "#/doc/schema/paint";
import { centerOf, type IBounds, mod, type TVec } from "#/lib/math";

import { colorAtOffset } from "../gradientStops";

import { conicOf, shareOfSpiralAt } from "./conic";
import { resolvePaint } from "./resolvePaint";
import { tint } from "./stops";

/** The paints that are gradients: colors at stops, laid along a line, out from a middle or round one. */
export type TGradientPaint = Extract<TPaint, { kind: "linear" | "radial" | "conic" }>;

export const isGradient = (paint: TPaint | null | undefined): paint is TGradientPaint =>
	!!paint && (paint.kind === "linear" || paint.kind === "radial" || paint.kind === "conic");

/** The edge gradient: colors run in from the outline (`edgePieces()`). */
export type TEdgePaint = Extract<TPaint, { kind: "edge" }>;

/**
 * The paints that have stops: the gradients and the edge gradient.
 * The edge gradient isn't one of the gradients.
 */
export type TStopsPaint = TGradientPaint | TEdgePaint;

export const hasStops = (paint: TPaint | null | undefined): paint is TStopsPaint =>
	isGradient(paint) || paint?.kind === "edge";

/**
 * What a paint is laid across: a surface by itself or the whole shape.
 * A colour and grain don't depend on a box.
 * So they're the same either way and are drawn as one across the shape.
 */
export const spanOfPaint = (paint: TPaint): TPaintSpan => ("span" in paint ? paint.span : "shape");

/**
 * The line a gradient runs along in `box`: from its first colour to its last.
 * For a radial one, from its middle straight out to its edge.
 */
export const gradientAxisOf = (paint: TGradientPaint, box: IBounds): [TVec, TVec] => {
	if (paint.kind === "conic") {
		const { cx, cy, r, angle } = conicOf(paint, box);

		return [
			[cx, cy],
			[cx + Math.cos(angle) * r, cy + Math.sin(angle) * r],
		];
	}

	const resolved = resolvePaint(paint, box, 0);

	if (resolved.kind === "linear") {
		return [
			[resolved.x1, resolved.y1],
			[resolved.x2, resolved.y2],
		];
	}

	if (resolved.kind === "radial") {
		return [
			[resolved.cx, resolved.cy],
			[resolved.cx + resolved.r, resolved.cy],
		];
	}

	return [centerOf(box), centerOf(box)];
};

/** How far along its stops a gradient is at a place, from 0 to 1, when it's laid across `box`. */
export const shareOfGradientAt = (paint: TGradientPaint, box: IBounds, at: TVec): number => {
	if (paint.kind === "conic") {
		return shareOfSpiralAt(conicOf(paint, box), at[0], at[1]);
	}

	const resolved = resolvePaint(paint, box, 0);

	if (resolved.kind === "linear") {
		const dx = resolved.x2 - resolved.x1;
		const dy = resolved.y2 - resolved.y1;
		const along =
			((at[0] - resolved.x1) * dx + (at[1] - resolved.y1) * dy) / (dx * dx + dy * dy || 1);

		return Math.min(Math.max(along, 0), 1);
	}

	if (resolved.kind === "radial") {
		return Math.min(Math.hypot(at[0] - resolved.cx, at[1] - resolved.cy) / resolved.r, 1);
	}

	return 0;
};

/**
 * A gradient's colour at a place.
 * `stray` moves it along the stops from where it lies.
 * Round and round on a spiral, no further than its ends on the others.
 */
export const colorOfGradientAt = (
	paint: TGradientPaint,
	box: IBounds,
	at: TVec,
	hueShift = 0,
	stray = 0,
) => {
	const share = shareOfGradientAt(paint, box, at) + stray;
	const offset =
		paint.kind === "conic" && paint.gradientTurns !== 0
			? mod(share, 1)
			: Math.min(Math.max(share, 0), 1);

	return tint(colorAtOffset(paint.stops, offset), hueShift);
};
