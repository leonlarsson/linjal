import { parseColor } from "#/lib/color";
import { TAU } from "#/lib/math";

import { colorAtOffset, stopOrder } from "../look/gradientStops";
import type { TResolvedPaint } from "../look/paint";
import { type TGradientStop } from "../schema/paint";

import { type PdfFile, pdfNumber, type TPdfRef } from "./pdfFile";

/**
 * A gradient's colors as a PDF has them. PDF knows gradients along a line and out from a middle;
 * one round a middle is a fan of thin triangles, each blending from one color to the next. How
 * see-through a gradient is comes apart from its colors, as a grey one of its own that masks it.
 */

export type TPdfGradient = Extract<TResolvedPaint, { kind: "linear" | "radial" | "conic" }>;

/**
 * What a gradient is written of: its colors, or how see-through it is, as greys. Those are
 * written as colors too, since not every reader draws the triangles of a grey one.
 */
export type TChannel = "color" | "alpha";

/** A corner of a triangle: a byte that says a new one starts, where it is, and its color. */
const CORNER_BYTES = 1 + 8 + 3;

/** How many steps a turn of a conic gradient is blended in, besides one at each of its stops. */
const FAN = 360;

const valuesOf = (color: string, channel: TChannel) => {
	const { r, g, b, a } = parseColor(color);

	return channel === "alpha" ? [a, a, a] : [r / 255, g / 255, b / 255];
};

const listOf = (values: number[]) => `[${values.map((value) => pdfNumber(value, 4)).join(" ")}]`;

const inOrder = (stops: TGradientStop[]) =>
	stopOrder(stops).map((i) => ({
		...stops[i],
		offset: Math.min(Math.max(stops[i].offset, 0), 1),
	}));

/** How finely most readers work a shading's colors out: in this many even steps from end to end. */
const READER_STEPS = 256;

/** How far a part of a gradient goes in under the next, as a share of the whole. */
const PART_OVERLAP = 1e-3;

/** How many of the 255 levels the color between two stops changes by, in the channel that changes most. */
const levelsBetween = (one: TGradientStop, other: TGradientStop) => {
	const [from, to] = [parseColor(one.color), parseColor(other.color)];

	return Math.max(
		Math.abs(from.r - to.r),
		Math.abs(from.g - to.g),
		Math.abs(from.b - to.b),
		Math.abs(from.a - to.a) * 255,
	);
};

/**
 * The stops in runs that a reader draws right, each a shading of its own. In one with a hard edge
 * the reader would put it at the nearest of its steps, which can be off by many pixels, and one
 * that changes over and over would show the steps.
 */
const runsOf = (stops: TGradientStop[]): TGradientStop[][] => {
	const sorted = inOrder(stops);
	const runs: TGradientStop[][] = [[sorted[0]]];
	let levels = 0;

	for (const [i, to] of sorted.slice(1).entries()) {
		const from = sorted[i];
		const length = to.offset - from.offset;
		const change = levelsBetween(from, to);
		const isEdge = length < 1e-6 && change > 0;
		const isSteep = change / Math.max(length * READER_STEPS, 1e-9) > 12;
		levels += change;

		if (isEdge) {
			runs.push([to]);
			levels = 0;
			continue;
		}

		if ((isSteep || levels > READER_STEPS) && runs[runs.length - 1].length > 1) {
			runs.push([from]);
			levels = change;
		}

		runs[runs.length - 1].push(to);

		if (isSteep) {
			// What comes after a steep part starts over too.
			runs.push([to]);
			levels = 0;
		}
	}

	return runs;
};

/** A run of stops as a function from how far along the run it is to the color there. */
const functionOf = (run: TGradientStop[], channel: TChannel) => {
	const from = run[0].offset;
	const length = run[run.length - 1].offset - from;
	const pieces = run
		.slice(1)
		.map((to, i) => ({ from: run[i], to }))
		.filter((piece) => piece.to.offset - piece.from.offset > 1e-6);
	const said = pieces.map(
		(piece) =>
			`<</FunctionType 2/Domain[0 1]/C0${listOf(valuesOf(piece.from.color, channel))}/C1${listOf(valuesOf(piece.to.color, channel))}/N 1>>`,
	);

	if (said.length === 1) {
		return said[0];
	}

	const bounds = pieces.slice(1).map((piece) => pdfNumber((piece.from.offset - from) / length, 6));

	return `<</FunctionType 3/Domain[0 1]/Functions[${said.join("")}]/Bounds[${bounds.join(" ")}]/Encode[${pieces.map(() => "0 1").join(" ")}]>>`;
};

/** The triangles of a gradient round a middle. */
const addFan = (
	file: PdfFile,
	{ cx, cy, angle, far, stops }: Extract<TPdfGradient, { kind: "conic" }>,
	channel: TChannel,
) => {
	const sorted = inOrder(stops);
	const edges = [
		...new Set([
			...Array.from({ length: FAN + 1 }, (_, i) => i / FAN),
			...sorted.map((stop) => stop.offset),
		]),
	].sort((a, b) => a - b);
	const reach = (far * 1.5) / Math.cos(Math.PI / FAN);
	const bytes = new Uint8Array((edges.length - 1) * 3 * CORNER_BYTES);
	const view = new DataView(bytes.buffer);
	let at = 0;
	const corner = (x: number, y: number, values: number[]) => {
		// Places are told as shares of the square the fan lies in; the leading 0 starts a triangle.
		view.setUint32(at + 1, Math.round(((x - cx + reach) / (reach * 2)) * 0xffffffff));
		view.setUint32(at + 5, Math.round(((y - cy + reach) / (reach * 2)) * 0xffffffff));
		values.forEach((value, i) => {
			bytes[at + 9 + i] = Math.round(value * 255);
		});
		at += CORNER_BYTES;
	};

	for (let i = 0; i < edges.length - 1; i++) {
		const [from, to] = [edges[i], edges[i + 1]];
		// Just inside its two sides, so one that starts at a hard edge has the color past it.
		const inside = (to - from) * 1e-3;
		const [one, other] = [from + inside, to - inside].map((offset) =>
			valuesOf(colorAtOffset(sorted, offset), channel),
		);
		corner(
			cx,
			cy,
			one.map((value, k) => (value + other[k]) / 2),
		);

		for (const [offset, values] of [
			[from, one],
			[to, other],
		] as const) {
			const way = angle + offset * TAU;
			corner(cx + Math.cos(way) * reach * 0.999, cy + Math.sin(way) * reach * 0.999, values);
		}
	}

	const n = (value: number) => pdfNumber(value, 4);

	return file.addStream(
		`/ShadingType 4/ColorSpace/DeviceRGB/BitsPerCoordinate 32/BitsPerComponent 8/BitsPerFlag 8/Decode[${n(cx - reach)} ${n(cx + reach)} ${n(cy - reach)} ${n(cy + reach)} 0 1 0 1 0 1]`,
		bytes,
	);
};

/**
 * A gradient, or how see-through it is, as shadings other objects can name, each drawn over the
 * one before: most take one. The first covers all before where it starts and the last all after
 * it, as a gradient's end colors do.
 */
export const addShadings = async (
	file: PdfFile,
	paint: TPdfGradient,
	channel: TChannel,
): Promise<TPdfRef[]> => {
	if (paint.kind === "conic") {
		return [await addFan(file, paint, channel)];
	}

	const runs = runsOf(paint.stops);

	return runs.map((stops, i) => {
		const first = stops[0];
		const last = stops[stops.length - 1];
		// One color more under the next run, so nothing shows between the two; and a run that's one
		// stop, the color after a hard edge at the very end, gets a length.
		const run =
			i < runs.length - 1 || stops.length === 1 || last.offset === first.offset
				? [...stops, { ...last, offset: last.offset + PART_OVERLAP }]
				: stops;
		const [from, to] = [first.offset, run[run.length - 1].offset];
		const n = (value: number) => pdfNumber(value, 4);
		const coords =
			paint.kind === "linear"
				? [from, to].flatMap((at) => [
						paint.x1 + (paint.x2 - paint.x1) * at,
						paint.y1 + (paint.y2 - paint.y1) * at,
					])
				: [from, to].flatMap((at) => [paint.cx, paint.cy, paint.r * at]);

		return file.add(
			`<</ShadingType ${paint.kind === "linear" ? 2 : 3}/ColorSpace/DeviceRGB/Coords[${coords.map(n).join(" ")}]/Function ${functionOf(run, channel)}/Extend[${i === 0} ${i === runs.length - 1}]>>`,
		);
	});
};

/** How see-through a gradient is where that's the same all through it, else null. */
export const evenAlphaOf = ({ stops }: TPdfGradient) => {
	const [first, ...rest] = stops.map((stop) => parseColor(stop.color).a);

	return rest.every((alpha) => Math.abs(alpha - first) < 1e-3) ? (first ?? 1) : null;
};
