import { rectShape } from "#/doc/makers";
import type { TShape } from "#/doc/schema/shape";
import { type IBounds, lerp, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { contourLines } from "../shared/contours";
import { noiseField } from "../shared/noise";
import { NO_STROKE, outlinesShape } from "../shared/outlinesShape";

const FLECK_SAMPLES = 90_000;
const MOST_EDGE_POINTS = 7000;

/** An outline (or a line, when it's open) with points no further apart than that. */
export const finely = (spots: TVec[], apart: number, isOpen = false) => {
	const fine: TVec[] = [];
	const sides = isOpen ? spots.length - 1 : spots.length;

	for (let i = 0; i < sides; i++) {
		const [ax, ay] = spots[i];
		const [bx, by] = spots[(i + 1) % spots.length];
		const pieces = Math.max(Math.ceil(Math.hypot(bx - ax, by - ay) / apart), 1);

		for (let j = 0; j < pieces; j++) {
			fine.push([lerp(ax, bx, j / pieces), lerp(ay, by, j / pieces)]);
		}
	}

	return isOpen ? [...fine, spots[spots.length - 1]] : fine;
};

/** How far apart points have to be to show a rough edge, without there being too many. */
export const finenessOf = (outlines: TVec[][], short: number) => {
	let long = 0;

	for (const outline of outlines) {
		for (let i = 0; i < outline.length; i++) {
			const [ax, ay] = outline[i];
			const [bx, by] = outline[(i + 1) % outline.length];
			long += Math.hypot(bx - ax, by - ay);
		}
	}

	return Math.max(short * 0.005, long / MOST_EDGE_POINTS);
};

/** Moves a place a little, always the same way there, so what shares an edge still does. */
export const roughnessOf = (
	seed: number,
	{ minX, minY }: IBounds,
	wide: number,
	far: number,
): ((at: TVec) => TVec) => {
	if (far <= 0) {
		return (at) => at;
	}

	const [first, second] = [noiseField(seed + 301, wide, 0.7), noiseField(seed + 302, wide, 0.7)];

	return ([x, y]) => [
		x + (first(x - minX, y - minY) - 0.5) * far,
		y + (second(x - minX, y - minY) - 0.5) * far,
	];
};

const shortOf = ({ minX, minY, maxX, maxY }: IBounds) => Math.min(maxX - minX, maxY - minY);

/** The sheet the picture is printed on: what the print is cut by, with its margin and torn edge. */
export const sheetEdge = ({ box, seed, carved: own }: TPattern, groupId: string): TShape => {
	const short = shortOf(box);
	const by = own.sheetMargin * short;
	const [minX, minY, maxX, maxY] = [box.minX + by, box.minY + by, box.maxX - by, box.maxY - by];

	if (by <= 0) {
		return rectShape(minX, minY, maxX - minX, maxY - minY, {
			name: "Edge",
			groupId,
			fill: null,
			stroke: NO_STROKE,
		} as Partial<TShape> as never);
	}

	const torn = roughnessOf(
		seed + 40,
		box,
		short * 0.05,
		Math.min(own.tornEdge * short * 0.035, by * 1.6),
	);
	const corners: TVec[] = [
		[minX, minY],
		[maxX, minY],
		[maxX, maxY],
		[minX, maxY],
	];

	return outlinesShape(
		"Edge",
		groupId,
		[finely(corners, short * 0.006).map(torn)],
		"#000000",
		box,
		{
			fill: null,
		},
	);
};

/** Ink that's come off in flecks, more of it in some places than in others. */
export const wornShape = (
	{ box, seed, carved: own }: TPattern,
	groupId: string,
	sheet: string,
): TShape | null => {
	if (own.wear <= 0) {
		return null;
	}

	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const short = shortOf(box);
	const side = Math.sqrt((width * height) / FLECK_SAMPLES);
	const [columns, rows] = [Math.ceil(width / side), Math.ceil(height / side)];
	const fine = noiseField(seed + 501, Math.max(short * 0.007 * own.wearSize, side * 2.2), 0.5);
	const where = noiseField(seed + 502, short * 0.3, 0.6);
	const values = new Float64Array((columns + 1) * (rows + 1));
	const at = (c: number, r: number): TVec => [
		box.minX + (c * width) / columns,
		box.minY + (r * height) / rows,
	];

	for (let r = 1; r < rows; r++) {
		for (let c = 1; c < columns; c++) {
			const [x, y] = [(c * width) / columns, (r * height) / rows];
			values[r * (columns + 1) + c] = fine(x, y) + (where(x, y) - 0.5) * 0.45;
		}
	}

	const outlines = contourLines({ columns, rows, values, at }, lerp(0.98, 0.6, own.wear ** 0.7))
		.map(({ spots }) => spots)
		.filter((spots) => spots.length > 3);

	if (outlines.length === 0) {
		return null;
	}

	return outlinesShape("Worn off", groupId, outlines, sheet, box, {
		opacity: 0.35 + own.wear * 0.4,
	});
};

/** Specks of light and dark over everything, as paper has. */
export const paperShapes = ({ box, carved: own }: TPattern, groupId: string) =>
	own.paperStrength <= 0
		? []
		: (["add", "multiply"] as const).map((blend, i) =>
				rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
					name: "Paper",
					groupId,
					fill: {
						kind: "grain",
						color: blend === "add" ? "#ffffff" : "#000000",
						backgroundColor: null,
						grainSize: own.paperSize,
						grainStrength: own.paperStrength * 0.22,
						grainSeed: i + 1,
					},
					stroke: NO_STROKE,
					blend,
				} as Partial<TShape> as never),
			);
