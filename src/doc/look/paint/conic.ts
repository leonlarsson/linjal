import { type TPath } from "#/doc/geometry/path";
import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { type TGradientStop, type TPaint } from "#/doc/schema/paint";
import { clamp, degToRad, type IBounds, mod, TAU } from "#/lib/math";

import { colorAtOffset } from "../gradientStops";

import { farFrom, tint } from "./stops";

/** A conic gradient where it lies in `box`: its middle, the way its first colour points, its reach. */
export const conicOf = (paint: Extract<TPaint, { kind: "conic" }>, box: IBounds) => {
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;

	return {
		cx: box.minX + width * paint.gradientCenter[0],
		cy: box.minY + height * paint.gradientCenter[1],
		r: Math.max(Math.max(width, height) * paint.gradientRadius, 0.01),
		angle: degToRad(paint.gradientAngle),
		turns: paint.gradientTurns,
	};
};

/** How many wedges a conic gradient is cut into where nothing draws one whole (SVG). */
const WEDGES = 360;

/** And for a line, which shows only a sliver of each: enough that each is a few px long on it. */
export const wedgesOfLine = (
	path: TPath,
	{ cx, cy }: Extract<TResolvedPaint, { kind: "conic" }>,
) => {
	const [first] = path;
	const out = first?.[0] === "M" ? Math.hypot(first[1] - cx, first[2] - cy) : 0;

	return Math.round(clamp((out * TAU) / 5, 48, WEDGES));
};

/** A spiral's wedges each carry a gradient of their own, so there are fewer of them. */
const SPIRAL_WEDGES = 240;

const MOST_SPIRAL_STOPS = 400;

/** A wedge round a middle, from its point out past `far`. `overlap` widens it under the next one. */
const wedgePath = (
	cx: number,
	cy: number,
	far: number,
	from: number,
	step: number,
	overlap: number,
): TPath => {
	// A wedge's outer corners lie outside the circle that its flat side would otherwise cut.
	const out = far / Math.cos(step / 2);
	const to = from + step * overlap;

	return [
		["M", cx, cy],
		["L", cx + Math.cos(from) * out, cy + Math.sin(from) * out],
		["L", cx + Math.cos(to) * out, cy + Math.sin(to) * out],
		["Z"],
	];
};

/** A conic gradient as wedges of one colour each, for what can't draw one whole. */
export const conicWedges = (paint: Extract<TResolvedPaint, { kind: "conic" }>, count = WEDGES) => {
	const step = TAU / count;

	return Array.from({ length: count }, (_, wedge) => ({
		path: wedgePath(paint.cx, paint.cy, paint.far, paint.angle + wedge * step, step, 1),
		color: colorAtOffset(paint.stops, (wedge + 0.5) / count),
	}));
};

/** How far along its stops a spiral is at a place, from 0 to 1. */
export const shareOfSpiralAt = (
	spiral: { cx: number; cy: number; angle: number; turns: number; r: number },
	x: number,
	y: number,
) => {
	const round = (Math.atan2(y - spiral.cy, x - spiral.cx) - spiral.angle) / TAU;

	return mod(round + (spiral.turns * Math.hypot(x - spiral.cx, y - spiral.cy)) / spiral.r, 1);
};

export const isSeeThrough = (color: string) =>
	color.length === 9 && color.slice(7).toLowerCase() !== "ff";

/**
 * A spiral as pieces to draw clipped to what it fills.
 * Nothing draws a spiral, so it's built from what the canvas and SVG both have.
 */
export const spiralPieces = (
	paint: Extract<TPaint, { kind: "conic" }>,
	box: IBounds,
	hueShift: number,
): { path: TPath; paint: TResolvedPaint }[] => {
	const { cx, cy, r, angle, turns } = conicOf(paint, box);
	const far = farFrom(cx, cy, box);
	const wedges = SPIRAL_WEDGES;
	const step = TAU / wedges;
	// Each reaches a little under the next, which covers the hairline between two of them.
	// Not where a colour is see-through, since there the overlap would show twice as strong.
	const overlap = paint.stops.some((stop) => isSeeThrough(stop.color)) ? 1 : 1.35;
	// How far the colours have gone round by the time they're `far` out.
	const roundAtFar = (turns * far) / r;
	const sorted = [...paint.stops].sort((one, other) => one.offset - other.offset);

	return Array.from({ length: wedges }, (_, wedge) => {
		const path = wedgePath(cx, cy, far, angle + wedge * step, step, overlap);
		const round = (wedge + 0.5) / wedges;
		// Out along a wedge the colours run through the stops at an even pace, over and over.
		// A gradient out from the middle with each stop wherever the wedge comes to it.
		const stops: TGradientStop[] = [];
		const add = (offset: number, share: number) =>
			stops.push({
				offset: Math.min(Math.max(offset, 0), 1),
				color: tint(colorAtOffset(paint.stops, share), hueShift),
			});
		const forward = roundAtFar > 0;
		const [low, high] = forward ? [round, round + roundAtFar] : [round + roundAtFar, round];
		const passed: { share: number; at: number }[] = [];

		for (
			let whole = Math.floor(low);
			whole <= Math.floor(high) && passed.length < MOST_SPIRAL_STOPS;
			whole++
		) {
			for (const stop of sorted) {
				const share = whole + stop.offset;

				if (share > low && share < high) {
					passed.push({ share, at: stop.offset });
				}
			}
		}

		if (!forward) {
			passed.reverse();
		}

		add(0, mod(round, 1));

		for (const { share, at } of passed) {
			add((share - round) / roundAtFar, at);
		}

		add(1, mod(round + roundAtFar, 1));

		return { path, paint: { kind: "radial", cx, cy, r: far, stops } };
	});
};
