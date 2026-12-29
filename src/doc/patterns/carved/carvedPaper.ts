import { rectShape } from "#/doc/makers";
import type { TShape } from "#/doc/schema/shape";
import { clamp, type IBounds, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { noiseField } from "../shared/noise";
import { NO_STROKE, outlinesShape } from "../shared/outlinesShape";

const MOST_FLECKS = 7000;
const MOST_EDGE_POINTS = 14_000;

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

/**
 * A closed outline as a curve through its points, in steps of about so long.
 * With a roundness of 0 it runs straight from point to point, as it came.
 */
export const curvedThrough = (spots: TVec[], step: number, roundness: number): TVec[] => {
	const apart = ([ax, ay]: TVec, [bx, by]: TVec) => Math.hypot(bx - ax, by - ay);
	// Two all but on one spot have no way of their own from one to the other.
	const all = spots.filter((spot, i) => apart(spot, spots[(i + 1) % spots.length]) > step * 0.5);

	if (roundness <= 0 || all.length < 4) {
		return spots;
	}

	const count = all.length;
	const long = all.map((spot, i) => apart(spot, all[(i + 1) % count]));
	const ways = all.map(([x, y], i): TVec => {
		const [before, after] = [all[(i + count - 1) % count], all[(i + 1) % count]];
		const [near, far] = [long[(i + count - 1) % count], long[i]];
		const share = near / (near + far);

		return [
			lerp((x - before[0]) / near, (after[0] - x) / far, share),
			lerp((y - before[1]) / near, (after[1] - y) / far, share),
		];
	});

	return all.flatMap((from, i): TVec[] => {
		const [to, out, back] = [all[(i + 1) % count], ways[i], ways[(i + 1) % count]];
		const pieces = Math.ceil(long[i] / step);

		return Array.from({ length: pieces }, (_, k): TVec => {
			const t = k / pieces;
			const [a, b] = [t * (1 - t) ** 2 * long[i], t * t * (1 - t) * long[i]];
			const at = t * t * (3 - 2 * t);
			const on = (axis: 0 | 1) =>
				lerp(
					lerp(from[axis], to[axis], t),
					lerp(from[axis], to[axis], at) + out[axis] * a - back[axis] * b,
					roundness,
				);

			return [on(0), on(1)];
		});
	});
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

	return Math.max(short * 0.0035, long / MOST_EDGE_POINTS);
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

/** A place for every chip, so none ever crosses another, and by chance how many of them are there. */
const flecksOf = ({ box, seed, carved: own }: TPattern): TVec[][] => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const short = Math.min(width, height);
	const share = own.wear ** 1.6 * 0.7;
	const side = Math.max(
		short * 0.0075 * own.wearSize,
		Math.sqrt((width * height * share) / MOST_FLECKS),
	);
	const where = noiseField(seed + 502, short * 0.22, 0.6);
	const random = seededRandom(seed * 31 + 17);
	const flecks: TVec[][] = [];

	for (let row = 0; row * side < height; row++) {
		const y = (row + 0.5) * side;

		// Every other row is half a place along, or they'd line up into a grid.
		for (let x = (row % 2) * side * 0.5; x < width; x += side) {
			const [chance, size, turn, long] = [random(), random(), random(), random()];
			const [across, down] = [random() - 0.5, random() - 0.5];
			const ragged = [random(), random(), random(), random(), random(), random()];
			const near = clamp((where(x, y) - 0.5) * 3.4 + 0.75, 0.12, 1.6);

			if (chance > share * near) {
				continue;
			}

			// Few are large. A long one is thin, as a scratch is.
			const radius = side * (0.12 + 0.34 * size ** 2.5 + 0.03 * own.wear);
			const thin = lerp(0.35, 1, long);
			const room = side - radius * 2;
			const [mx, my] = [box.minX + x + across * room, box.minY + y + down * room];
			const [cos, sin] = [Math.cos(turn * TAU), Math.sin(turn * TAU)];
			flecks.push(
				ragged.map((far, i): TVec => {
					const angle = ((i + far * 0.6) / ragged.length) * TAU;
					const reach = radius * (0.62 + far * 0.38);
					const [px, py] = [Math.cos(angle) * reach, Math.sin(angle) * reach * thin];

					return [mx + px * cos - py * sin, my + px * sin + py * cos];
				}),
			);
		}
	}

	return flecks;
};

/** The flecks last laid out: they lie still while the land moves, and take longer than it does. */
let lastWorn: { key: string; outlines: TVec[][] } = { key: "", outlines: [] };

/** Ink that's come off in flecks, more of it in some places than in others. */
export const wornShape = (options: TPattern, groupId: string, sheet: string): TShape | null => {
	const { box, seed, carved: own } = options;

	if (own.wear <= 0) {
		return null;
	}

	const key = [seed, box.minX, box.minY, box.maxX, box.maxY, own.wear, own.wearSize].join(" ");

	if (lastWorn.key !== key) {
		lastWorn = { key, outlines: flecksOf(options) };
	}

	const { outlines } = lastWorn;

	if (outlines.length === 0) {
		return null;
	}

	return outlinesShape("Worn off", groupId, outlines, sheet, box, {
		opacity: 0.5 + own.wear * 0.35,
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
