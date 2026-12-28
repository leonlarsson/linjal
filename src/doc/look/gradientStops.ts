import { hsvToRgb, parseColor, rgbToHsv, rotateHue, shade, toHex } from "#/lib/color";
import { clamp, lerp } from "#/lib/math";

import type { TGradientStop } from "../schema/paint";

/**
 * Working on a gradient's stops: where they lie in order, the colour between them, and the
 * gradient editor's tools. A gradient is drawn by blending each channel straight from one stop
 * to the next (as canvas and SVG both do), so the colour between stops is worked out that way
 * too: a stop added there, or one taken away by Simplify, leaves the picture as it was.
 */

/** The stops' indices in the order they lie along the gradient (ties in the order kept). */
export const stopOrder = (stops: TGradientStop[]) =>
	stops.map((_, i) => i).sort((a, b) => stops[a].offset - stops[b].offset || a - b);

const channelsOf = (color: string) => {
	const { r, g, b, a } = parseColor(color);

	return [r, g, b, a * 255];
};

const colorOfChannels = ([r, g, b, a]: number[]) =>
	toHex({ r: clamp(r, 0, 255), g: clamp(g, 0, 255), b: clamp(b, 0, 255), a: clamp(a / 255, 0, 1) });

/** The gradient's colour at `offset`, as it's drawn. */
export const colorAtOffset = (stops: TGradientStop[], offset: number) => {
	const isInOrder = stops.every((stop, i) => i === 0 || stops[i - 1].offset <= stop.offset);
	const sorted = isInOrder ? stops : stopOrder(stops).map((i) => stops[i]);

	if (offset <= sorted[0].offset) {
		return sorted[0].color;
	}

	const after = sorted.findIndex((stop) => stop.offset >= offset);

	if (after < 0) {
		return sorted[sorted.length - 1].color;
	}

	const a = sorted[after - 1];
	const b = sorted[after];
	const t = b.offset > a.offset ? (offset - a.offset) / (b.offset - a.offset) : 1;
	const from = channelsOf(a.color);
	const to = channelsOf(b.color);

	return colorOfChannels(from.map((value, k) => lerp(value, to[k], t)));
};

/**
 * The stops that make a visible difference: a stop whose colour is within `tolerance` (in
 * channel levels, 0 to 255) of what the stops kept on each side would blend to there is left
 * out. The first and last always stay. Returned in order along the gradient.
 */
export const simplifyStops = (stops: TGradientStop[], tolerance: number): TGradientStop[] => {
	const sorted = stopOrder(stops).map((i) => stops[i]);

	if (sorted.length <= 2) {
		return sorted;
	}

	const channels = sorted.map((stop) => channelsOf(stop.color));
	const keep = new Set([0, sorted.length - 1]);
	// Douglas–Peucker over the colours, by how far a stop strays from the line between two kept ones.
	const split = (from: number, to: number) => {
		let worst = 0;
		let at = -1;
		const span = sorted[to].offset - sorted[from].offset;

		for (let i = from + 1; i < to; i++) {
			const t = span > 0 ? (sorted[i].offset - sorted[from].offset) / span : 0;

			for (let k = 0; k < 4; k++) {
				const error = Math.abs(lerp(channels[from][k], channels[to][k], t) - channels[i][k]);

				if (error > worst) {
					worst = error;
					at = i;
				}
			}
		}

		if (at >= 0 && worst > tolerance) {
			keep.add(at);
			split(from, at);
			split(at, to);
		}
	};
	split(0, sorted.length - 1);

	return sorted.filter((_, i) => keep.has(i));
};

/**
 * The stops `picked` spread evenly between the first and last of them, in the order they lie;
 * with fewer than three picked, every stop is spread across the whole gradient.
 */
export const spreadStops = (stops: TGradientStop[], picked: number[]): TGradientStop[] => {
	const chosen = picked.length >= 3 ? picked : stops.map((_, i) => i);
	const inOrder = stopOrder(stops).filter((i) => chosen.includes(i));

	if (inOrder.length < 2) {
		return stops;
	}

	const first = picked.length >= 3 ? stops[inOrder[0]].offset : 0;
	const last = picked.length >= 3 ? stops[inOrder[inOrder.length - 1]].offset : 1;
	const offsets = new Map(
		inOrder.map((index, rank) => [
			index,
			Math.round(lerp(first, last, rank / (inOrder.length - 1)) * 10000) / 10000,
		]),
	);

	return stops.map((stop, i) =>
		offsets.has(i) ? { ...stop, offset: offsets.get(i) ?? stop.offset } : stop,
	);
};

/** The gradient the other way round: each stop's place mirrored. */
export const reverseStops = (stops: TGradientStop[]): TGradientStop[] =>
	stops.map((stop) => ({ ...stop, offset: 1 - stop.offset }));

export interface IColorAdjustment {
	/** Degrees to turn the hue. */
	hueShift: number;
	/** Lightness to add, from -1 to 1. */
	lightness: number;
	/** How much of each colour's own opacity is kept, from 0 to 1. */
	opacityScale: number;
}

/** A colour with its hue turned, lightened or darkened, and made more see-through. */
export const adjustColor = (
	color: string,
	{ hueShift, lightness, opacityScale }: IColorAdjustment,
) => {
	const turned =
		lightness === 0 ? rotateHue(color, hueShift) : shade(rotateHue(color, hueShift), lightness);

	if (opacityScale === 1) {
		return turned;
	}

	const rgba = parseColor(turned);

	return toHex({ ...rgba, a: clamp(rgba.a * opacityScale, 0, 1) });
};

/**
 * Recolours the stops `picked` as the stop `main` goes from its colour to `to`: each takes the
 * new hue, and the same share more or less of saturation, brightness and opacity as `main`
 * did. So a band of shades picked whole becomes that band in the colour chosen, its shading
 * kept, whichever of its stops is the main one. `main` itself gets `to` exactly. (Turning
 * every hue by the same angle instead is `adjustColor()`.)
 */
export const recolorStops = (
	stops: TGradientStop[],
	picked: number[],
	main: number,
	to: string,
): TGradientStop[] => {
	const from = stops[main];

	if (!from) {
		return stops;
	}

	const before = parseColor(from.color);
	const after = parseColor(to);
	const was = rgbToHsv(before);
	const now = rgbToHsv(after);
	// A share of what it was; from nothing, there's no share to take, so the new amount itself.
	const scaled = (own: number, old: number, next: number) =>
		old < 0.001 ? next : clamp((own * next) / old, 0, 1);

	return stops.map((stop, i) => {
		if (i === main) {
			return { ...stop, color: to };
		}

		if (!picked.includes(i)) {
			return stop;
		}

		const rgba = parseColor(stop.color);
		const hsv = rgbToHsv(rgba);

		return {
			...stop,
			color: toHex(
				hsvToRgb(
					{
						// A grey chosen has no hue to give: each stop keeps its own.
						h: now.s < 0.001 ? hsv.h : now.h,
						s: scaled(hsv.s, was.s, now.s),
						v: scaled(hsv.v, was.v, now.v),
					},
					scaled(rgba.a, before.a, after.a),
				),
			),
		};
	});
};

/**
 * Moves the stops `moving` by `delta` together, never past either end: the move is cut short
 * so the one nearest an end stops there and the rest keep their spacing.
 */
export const moveStops = (
	stops: TGradientStop[],
	moving: number[],
	delta: number,
): TGradientStop[] => {
	if (moving.length === 0) {
		return stops;
	}

	const offsets = moving.map((i) => stops[i].offset);
	const allowed = clamp(delta, -Math.min(...offsets), 1 - Math.max(...offsets));

	return stops.map((stop, i) =>
		moving.includes(i)
			? { ...stop, offset: Math.round((stop.offset + allowed) * 10000) / 10000 }
			: stop,
	);
};
