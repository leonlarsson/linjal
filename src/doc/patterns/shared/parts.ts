import { surfaceKeyOf, topologyOf } from "#/doc/geometry/topology";
import { newId } from "#/doc/ids";
import { makeEdge, makePoint, newShapeOf, rectShape } from "#/doc/makers";
import { type TPattern } from "#/doc/patterns/patternSchema";
import { type TGroup } from "#/doc/schema";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { mixColors, parseColor } from "#/lib/color";
import { pairTable } from "#/lib/maps";
import { clamp, type IBounds, seededRandom, TAU, type TVec } from "#/lib/math";
import { seedOfText } from "#/lib/seedText";

import { gridCell, type IWrap, looseGrid, roomShown } from "./wrap";

/**
 * What the pattern generator's kinds are built from: outlines cut by lines and boxes, points
 * joined into triangles, a smooth field of noise, lines made smooth, marks of a given outline,
 * and the shapes all of those become. No kind lives here; `doc/patterns/index.ts` lists them.
 */

export type TPatternOptions = TPattern;

/** Each colour's share of a pattern, adding up to 1: alike unless `colorShares` says. */
export const sharesOf = ({
	colors,
	colorShares,
}: Pick<TPatternOptions, "colors" | "colorShares">) => {
	const raw = colors.map((_, i) => Math.max(colorShares[i] ?? 1, 0));
	const whole = raw.reduce((sum, one) => sum + one, 0);

	return whole > 0 ? raw.map((one) => one / whole) : colors.map(() => 1 / colors.length);
};

/** A number from 0 to 1 for a place, the same every time. */
export const throwAt = (x: number, y: number, seed: number) => {
	let h = Math.imul(x + 0x9e37, 0x85ebca6b) ^ Math.imul(y + 0x79b9, 0xc2b2ae35) ^ seed;
	h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
	h = Math.imul(h ^ (h >>> 12), 0x297a2d39);

	return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

/**
 * Which throw one of a list has: its own by its id, so taking another away or putting them in
 * another order leaves it as it was. The ids the panel gives (`c1`, `c2`) count from 0.
 */
export const throwOfId = (id: string) => {
	const counted = /^[a-z]([1-9]\d{0,2})$/.exec(id);

	return counted ? Number(counted[1]) - 1 : (seedOfText(id, 997) ?? 0) + 1000;
};

/** Which colour band `k` takes, for bands that take the colours in turn (`k` may be below 0). */
export const bandColorOf = (k: number, colorCount: number) =>
	((k % colorCount) + colorCount) % colorCount;

/**
 * Where band `k` starts, for bands that take the colours in turn, each as wide as its colour's
 * share: `width` on average, band 0 starting at 0.
 */
export const bandStartsOf = (shares: number[], width: number) => {
	const turnWidth = width * shares.length;
	const starts = shares.reduce(
		(list, share) => [...list, (list.at(-1) ?? 0) + share * turnWidth],
		[0],
	);

	return (k: number) => {
		const turn = Math.floor(k / shares.length);

		return turn * turnWidth + starts[k - turn * shares.length];
	};
};

/**
 * The angles `rays` rays round a middle start at, each as wide as its colour's share (ray `i`
 * takes colour `i` in turn), all round once, each strayed by up to `stray` of its own width.
 */
export const rayTurnsOf = (rays: number, shares: number[], random: () => number, stray: number) => {
	const widths = Array.from({ length: rays }, (_, i) => shares[i % shares.length]);
	const whole = widths.reduce((sum, one) => sum + one, 0) || 1;
	let at = 0;

	return widths.map((width, i) => {
		const start = at;
		at += (width / whole) * TAU;
		const room = Math.min(width, widths[(i + rays - 1) % rays]) / whole;

		return start + (random() - 0.5) * room * TAU * 0.8 * stray;
	});
};

/** The shapes of a pattern, the lowest first, and the group they're in. */
export interface IPatternMade {
	shapes: TShape[];
	groups: TGroup[];
	/**
	 * On a tile that repeats, how long some shapes' lines are before they're the same again, by
	 * the shape's id: a whole number of dashes goes into that.
	 */
	lineLengths?: Map<string, number>;
	/**
	 * On a tile that repeats, its outlines are of shapes joined together, which can go on past
	 * what's drawn: dashes then start over at every corner, where they lie alike in every copy.
	 */
	startsDashesAtCorners?: boolean;
}

export const NO_STROKE = { enabled: false } as const;

/** A quarter of a circle as one curve: how long its handles are, as a share of the radius. */
export const QUARTER = 0.5522847498;

/** How hard two colors are to tell apart side by side: 1 for as good as one color, 0 for two. */
export const alikeness = (one: string, other: string) => {
	const [a, b] = [parseColor(one), parseColor(other)];
	const apart = Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));
	const t = clamp((apart - 50) / 20, 0, 1);

	return 1 - t * t * (3 - 2 * t);
};

/** The colour a share of the way along the colours, from the first at 0 to the last at 1. */
export const rampOf = (colors: string[], share: number) => {
	if (colors.length === 1) {
		return colors[0];
	}

	const at = Math.min(Math.max(share, 0), 1) * (colors.length - 1);
	const from = Math.min(Math.floor(at), colors.length - 2);

	return mixColors(colors[from], colors[from + 1], at - from);
};

/** The colours marks are drawn in: all but the first, which is the ground they lie on. */
export const markColorsOf = (colors: string[]) => (colors.length > 1 ? colors.slice(1) : colors);

export const middleOf = (box: IBounds): TVec => [
	(box.minX + box.maxX) / 2,
	(box.minY + box.maxY) / 2,
];

export const cornersOf = (box: IBounds): TVec[] => [
	[box.minX, box.minY],
	[box.maxX, box.minY],
	[box.maxX, box.maxY],
	[box.minX, box.maxY],
];

/** Where in the box a share of it is: [0.5, 0.5] is its middle. */
export const atShareOf = (box: IBounds, share: TVec): TVec => [
	box.minX + (box.maxX - box.minX) * share[0],
	box.minY + (box.maxY - box.minY) * share[1],
];

/** What's left of an outline on the side of a line that `normal` points away from. */
export const cutBy = (outline: TVec[], on: TVec, normal: TVec): TVec[] => {
	const sideOf = (at: TVec) => (at[0] - on[0]) * normal[0] + (at[1] - on[1]) * normal[1];
	const kept: TVec[] = [];
	outline.forEach((a, i) => {
		const b = outline[(i + 1) % outline.length];
		const [sideA, sideB] = [sideOf(a), sideOf(b)];

		if (sideA <= 0) {
			kept.push(a);
		}

		if (sideA < 0 !== sideB < 0 && sideA !== 0 && sideB !== 0) {
			const t = sideA / (sideA - sideB);
			kept.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
		}
	});

	return kept;
};

/** An outline without corners that all but coincide with the one before them. */
export const tidyOutline = (outline: TVec[], closest = 0.01): TVec[] => {
	const kept: TVec[] = [];

	for (const at of outline) {
		const last = kept.at(-1);

		if (!last || Math.hypot(at[0] - last[0], at[1] - last[1]) > closest) {
			kept.push(at);
		}
	}

	const [first, last] = [kept[0], kept.at(-1)];

	if (
		kept.length > 1 &&
		first &&
		last &&
		Math.hypot(first[0] - last[0], first[1] - last[1]) <= closest
	) {
		kept.pop();
	}

	return kept;
};

/** What's left of an outline inside a box. */
export const withinBox = (outline: TVec[], box: IBounds) => {
	let kept = cutBy(outline, [box.minX, 0], [-1, 0]);
	kept = cutBy(kept, [box.maxX, 0], [1, 0]);
	kept = cutBy(kept, [0, box.minY], [0, -1]);

	return tidyOutline(cutBy(kept, [0, box.maxY], [0, 1]));
};

export const areaOf = (outline: TVec[]) => {
	let twice = 0;
	outline.forEach((a, i) => {
		const b = outline[(i + 1) % outline.length];
		twice += a[0] * b[1] - b[0] * a[1];
	});

	return Math.abs(twice) / 2;
};

/** Outlines cut down to a box, leaving out what's too small to see. */
export const keptInBox = (outlines: TVec[][], box: IBounds) =>
	outlines.flatMap((outline) => {
		const kept = withinBox(outline, box);

		return kept.length >= 3 && areaOf(kept) > 0.5 ? [kept] : [];
	});

/** No more cells than this, however small they're asked for: past it a shape is too heavy to work on. */
export const MOST_CELLS = 4000;

/** The size to go by so that no more than `MOST_CELLS` cells of it fit the box. */
export const sizeFor = (box: IBounds, size: number, cellsPerSquare = 1) => {
	const area = (box.maxX - box.minX) * (box.maxY - box.minY);

	return Math.max(size, Math.sqrt((area * cellsPerSquare) / MOST_CELLS), 2);
};

/**
 * The largest side of a cell with which a whole number of columns and rows is what it is for this
 * one: a hair larger, there's a column or a row less.
 */
export const largestAlike = (box: IBounds, side: number) => {
	const alikeAlong = (length: number) => length / (Math.max(Math.round(length / side), 1) - 0.5);

	return Math.min(alikeAlong(box.maxX - box.minX), alikeAlong(box.maxY - box.minY));
};

/** A place turned by an angle (in radians) about another. */
export const turnedAbout = (at: TVec, about: TVec, turn: number): TVec => {
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const [dx, dy] = [at[0] - about[0], at[1] - about[1]];

	return [about[0] + dx * cos - dy * sin, about[1] + dx * sin + dy * cos];
};

/**
 * For a tiling laid at an angle: the box, unturned, that it has to cover so that once turned
 * about the box's middle it covers the whole box.
 */
export const coverOfTurned = (box: IBounds, turn: number): IBounds => {
	const middle = middleOf(box);
	const corners = cornersOf(box).map((corner) => turnedAbout(corner, middle, -turn));
	const xs = corners.map((corner) => corner[0]);
	const ys = corners.map((corner) => corner[1]);

	return {
		minX: Math.min(...xs),
		minY: Math.min(...ys),
		maxX: Math.max(...xs),
		maxY: Math.max(...ys),
	};
};

/**
 * Cells whose sides another cell's corner lies on are given that corner too (bricks, where a
 * joint meets the middle of the brick above), so neighbours share every side exactly and
 * each cell is a surface of its own.
 */
export const joinedAtCorners = (cells: TVec[][], closest = 0.02): TVec[][] => {
	const bucket = 32;
	const corners = new Map<string, TVec[]>();
	const keyOf = (x: number, y: number) => `${Math.floor(x / bucket)},${Math.floor(y / bucket)}`;

	for (const cell of cells) {
		for (const corner of cell) {
			const key = keyOf(corner[0], corner[1]);
			const known = corners.get(key);

			if (known) {
				known.push(corner);
			} else {
				corners.set(key, [corner]);
			}
		}
	}

	return cells.map((cell) =>
		cell.flatMap((from, i) => {
			const to = cell[(i + 1) % cell.length];
			const length = Math.hypot(to[0] - from[0], to[1] - from[1]);

			if (length < closest * 4) {
				return [from];
			}

			const along: TVec = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
			const found: { t: number; at: TVec }[] = [];
			const seen = new Set<string>();
			const [lowX, highX] = [Math.min(from[0], to[0]), Math.max(from[0], to[0])];
			const [lowY, highY] = [Math.min(from[1], to[1]), Math.max(from[1], to[1])];

			for (let bx = Math.floor(lowX / bucket); bx <= Math.floor(highX / bucket); bx++) {
				for (let by = Math.floor(lowY / bucket); by <= Math.floor(highY / bucket); by++) {
					for (const at of corners.get(`${bx},${by}`) ?? []) {
						const t = (at[0] - from[0]) * along[0] + (at[1] - from[1]) * along[1];

						if (t <= closest || t >= length - closest) {
							continue;
						}

						const off = Math.abs((at[0] - from[0]) * -along[1] + (at[1] - from[1]) * along[0]);
						const key = `${Math.round(at[0] * 50)},${Math.round(at[1] * 50)}`;

						if (off <= closest && !seen.has(key)) {
							seen.add(key);
							found.push({ t, at });
						}
					}
				}
			}

			found.sort((a, b) => a.t - b.t);

			return [from, ...found.map((one) => one.at)];
		}),
	);
};

/** Triangles joining strewn points so that none is long and thin where a rounder one would do. */
export const joined = (spots: TVec[]): TVec[][] => {
	const xs = spots.map((spot) => spot[0]);
	const ys = spots.map((spot) => spot[1]);
	const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1);
	const middle: TVec = [
		(Math.max(...xs) + Math.min(...xs)) / 2,
		(Math.max(...ys) + Math.min(...ys)) / 2,
	];
	// One triangle round everything to begin with; what touches it is taken out at the end.
	const all: TVec[] = [
		...spots,
		[middle[0] - span * 20, middle[1] - span],
		[middle[0], middle[1] + span * 20],
		[middle[0] + span * 20, middle[1] - span],
	];
	interface ITriangle {
		corners: [number, number, number];
		x: number;
		y: number;
		reach: number;
	}
	const triangleOf = (a: number, b: number, c: number): ITriangle | null => {
		const [[ax, ay], [bx, by], [cx, cy]] = [all[a], all[b], all[c]];
		const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));

		if (Math.abs(d) < 1e-9) {
			return null;
		}

		const x =
			((ax * ax + ay * ay) * (by - cy) +
				(bx * bx + by * by) * (cy - ay) +
				(cx * cx + cy * cy) * (ay - by)) /
			d;
		const y =
			((ax * ax + ay * ay) * (cx - bx) +
				(bx * bx + by * by) * (ax - cx) +
				(cx * cx + cy * cy) * (bx - ax)) /
			d;

		return { corners: [a, b, c], x, y, reach: (ax - x) ** 2 + (ay - y) ** 2 };
	};
	const first = triangleOf(spots.length, spots.length + 1, spots.length + 2);
	let triangles: ITriangle[] = first ? [first] : [];
	spots.forEach(([x, y], spot) => {
		// Every triangle whose circle holds the new point goes; the hole is joined to the point.
		const sides = new Map<string, [number, number]>();
		const kept: ITriangle[] = [];

		for (const triangle of triangles) {
			if ((x - triangle.x) ** 2 + (y - triangle.y) ** 2 >= triangle.reach) {
				kept.push(triangle);
				continue;
			}

			const [a, b, c] = triangle.corners;

			for (const [from, to] of [
				[a, b],
				[b, c],
				[c, a],
			]) {
				const key = from < to ? `${from}+${to}` : `${to}+${from}`;

				// A side two of them share is inside the hole.
				if (sides.has(key)) {
					sides.delete(key);
				} else {
					sides.set(key, [from, to]);
				}
			}
		}

		for (const [from, to] of sides.values()) {
			const made = triangleOf(from, to, spot);

			if (made) {
				kept.push(made);
			}
		}

		triangles = kept;
	});

	return triangles
		.filter((triangle) => triangle.corners.every((corner) => corner < spots.length))
		.map((triangle) => triangle.corners.map((corner) => all[corner]));
};

/** The least a shard's height is, as a share of its longest side: thinner reads as a splinter. */
const THINNEST_SHARD = 0.22;

/**
 * For a triangle that's a sliver, its tip all but on the side across from it: which corner that
 * is and which way it goes to stand well off the side. Null for one that's thick enough.
 */
export const movedOffSide = (triangle: TVec[]): { tip: number; by: TVec } | null => {
	const lengths = triangle.map((corner, at) =>
		Math.hypot(corner[0] - triangle[(at + 1) % 3][0], corner[1] - triangle[(at + 1) % 3][1]),
	);
	const longest = lengths.indexOf(Math.max(...lengths));
	const from = triangle[longest];
	const to = triangle[(longest + 1) % 3];
	const tip = triangle[(longest + 2) % 3];
	const along: TVec = [(to[0] - from[0]) / lengths[longest], (to[1] - from[1]) / lengths[longest]];
	const off = (tip[0] - from[0]) * -along[1] + (tip[1] - from[1]) * along[0];
	const wanted = lengths[longest] * THINNEST_SHARD;

	if (Math.abs(off) >= wanted) {
		return null;
	}

	const push = (wanted - Math.abs(off)) * (off < 0 ? -1 : 1) * 1.1;

	return { tip: (longest + 2) % 3, by: [-along[1] * push, along[0] * push] };
};

/** How many values a side the square has that a noise field goes over and over. */
const NOISE_SIDE = 256;

/**
 * The squares of the seeds last asked for, a kind having two fields at most: a slider's next step
 * and a loop's next frame are of the same seeds, and throwing one takes as long as reading it does.
 */
const noiseKept: { seed: number; values: Float64Array }[] = [];

const noiseValuesOf = (seed: number) => {
	const known = noiseKept.find((one) => one.seed === seed);

	if (known) {
		return known.values;
	}

	const random = seededRandom(seed * 92821 + 3);
	const values = new Float64Array(NOISE_SIDE * NOISE_SIDE).map(random);
	noiseKept.unshift({ seed, values });
	noiseKept.length = Math.min(noiseKept.length, 4);

	return values;
};

/** How fast each octave of a drifting noise goes round, in whole turns per turn of the drift. */
const DRIFT_PACES = [1, -1, 2, -3];

/**
 * A smooth field of noise from a seed: about 0 to 1 anywhere, with hills `scale` apart, and
 * finer bumps on them as `roughness` goes from 0 to 1.
 */
export const noiseField = (
	seed: number,
	scale: number,
	roughness: number,
	shift = 0,
	/** How far each octave drifts from where it was, in its own grid's cells. */
	reach = 0.25,
	/** On a tile that repeats, the noise goes round with it. */
	wrap?: IWrap,
) => {
	const values = noiseValuesOf(seed);
	// Round and round the square, which is a whole power of two wide, so its last bits say where.
	const valueAt = (x: number, y: number) =>
		values[(y & (NOISE_SIDE - 1)) * NOISE_SIDE + (x & (NOISE_SIDE - 1))];
	const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
	const once = (x: number, y: number) => {
		const ix = Math.floor(x);
		const iy = Math.floor(y);
		const tx = smooth(x - ix);
		const ty = smooth(y - iy);
		const topLeft = valueAt(ix, iy);
		const bottomLeft = valueAt(ix, iy + 1);
		const top = topLeft + (valueAt(ix + 1, iy) - topLeft) * tx;
		const bottom = bottomLeft + (valueAt(ix + 1, iy + 1) - bottomLeft) * tx;

		return top + (bottom - top) * ty;
	};
	const gain = 0.25 + roughness * 0.35;
	const octaves = 4;
	let whole = 0;

	for (let octave = 0; octave < octaves; octave++) {
		whole += gain ** octave;
	}

	// Drifting, each octave goes round a circle of its own at a whole pace (some the other way),
	// so the land changes as they part and is as it was after a whole turn; none at 0.
	const drift = Array.from({ length: octaves }, (_, octave) => {
		if (shift === 0) {
			return [0, 0];
		}

		const angle = TAU * shift * DRIFT_PACES[octave] + octave * 1.9;
		const start = octave * 1.9;

		return [
			reach * (Math.cos(angle) - Math.cos(start)),
			reach * (Math.sin(angle) - Math.sin(start)),
		];
	});

	if (wrap) {
		return noiseAcross(wrap, { scale, gain, whole, drift, valueAt, smooth });
	}

	const each = drift.map(([dx, dy], octave) => ({
		fine: 2 ** octave / Math.max(scale, 1),
		share: gain ** octave,
		dx,
		dy,
	}));

	// Each octave is moved a little so their grids don't line up.
	return (x: number, y: number) => {
		let sum = 0;

		for (let octave = 0; octave < octaves; octave++) {
			const { fine, share, dx, dy } = each[octave];
			sum += once(x * fine + octave * 31.7 + dx, y * fine - octave * 17.3 + dy) * share;
		}

		return sum / whole;
	};
};

/** The same noise on a tile that repeats: each octave on a grid of its own that goes round with it. */
const noiseAcross = (
	wrap: IWrap,
	{
		scale,
		gain,
		whole,
		drift,
		valueAt,
		smooth,
	}: {
		scale: number;
		gain: number;
		whole: number;
		drift: number[][];
		valueAt: (x: number, y: number) => number;
		smooth: (t: number) => number;
	},
) => {
	const { tile } = wrap;
	const [width, height] = [tile.maxX - tile.minX, tile.maxY - tile.minY];
	const octaves = drift.map(([dx, dy], octave) => {
		const side = Math.max(scale, 1) / 2 ** octave;
		// At least a hill and a valley each way, however large the hills are asked for.
		const { columns, rows, cell } = looseGrid(wrap, [
			Math.min(side, width / 2),
			Math.min(side, height / 2),
		]);
		const spotAt = (column: number, row: number) => {
			const own = gridCell(wrap, columns, rows, column, row);

			return valueAt(own.column + octave * 71, own.row + octave * 37);
		};

		return (x: number, y: number) => {
			const [gx, gy] = [
				(x - tile.minX) / cell[0] + octave * 0.37 + dx,
				(y - tile.minY) / cell[1] + octave * 0.61 + dy,
			];
			const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
			const [tx, ty] = [smooth(gx - ix), smooth(gy - iy)];
			const [a, b] = [spotAt(ix, iy), spotAt(ix + 1, iy)];
			const [c, d] = [spotAt(ix, iy + 1), spotAt(ix + 1, iy + 1)];
			const top = a + (b - a) * tx;

			return top + (c + (d - c) * tx - top) * ty;
		};
	});

	return (x: number, y: number) =>
		octaves.reduce((sum, once, octave) => sum + once(x, y) * gain ** octave, 0) / whole;
};

/** A line through places with fewer of them, none of those left out further than `tolerance` from it. */
export const simplified = (spots: TVec[], tolerance: number): TVec[] => {
	if (spots.length < 3) {
		return spots;
	}

	const keep = new Array<boolean>(spots.length).fill(false);
	keep[0] = true;
	keep[spots.length - 1] = true;
	const stack: [number, number][] = [[0, spots.length - 1]];

	while (stack.length > 0) {
		const [from, to] = stack.pop() as [number, number];
		const [a, b] = [spots[from], spots[to]];
		const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
		let farthest = -1;
		let far = tolerance;

		for (let i = from + 1; i < to; i++) {
			const off =
				Math.abs((spots[i][0] - a[0]) * (b[1] - a[1]) - (spots[i][1] - a[1]) * (b[0] - a[0])) /
				length;

			if (off > far) {
				far = off;
				farthest = i;
			}
		}

		if (farthest >= 0) {
			keep[farthest] = true;
			stack.push([from, farthest], [farthest, to]);
		}
	}

	return spots.filter((_, i) => keep[i]);
};

/** A handle the other way round, without a -0 (which a document read back from JSON loses). */
export const backOf = ([x, y]: TVec): TVec => [x === 0 ? 0 : -x, y === 0 ? 0 : -y];

/**
 * Points and edges of a smooth line through places. Each point's handles lie along the line
 * from its neighbour before to its neighbour after, each a third of its own edge long, so a
 * short edge beside a long one gets a short handle and never overshoots into a hook. A
 * closed line comes back round to its first point.
 */
export const smoothLineParts = (spots: TVec[], isClosed: boolean) => {
	const points = spots.map((at) => makePoint(at));
	const count = spots.length;
	const lengthOf = (a: TVec, b: TVec) => Math.hypot(b[0] - a[0], b[1] - a[1]);
	const along = (at: number): TVec => {
		const before = isClosed ? spots[(at + count - 1) % count] : spots[Math.max(at - 1, 0)];
		const after = isClosed ? spots[(at + 1) % count] : spots[Math.min(at + 1, count - 1)];
		const length = lengthOf(before, after) || 1;

		return [(after[0] - before[0]) / length, (after[1] - before[1]) / length];
	};
	const edges: TEdge[] = [];
	const sides = isClosed ? count : count - 1;

	for (let i = 0; i < sides; i++) {
		const next = (i + 1) % count;
		const reach = lengthOf(spots[i], spots[next]) / 3;
		const [out, into] = [along(i), along(next)];
		edges.push(
			makeEdge(
				points[i].id,
				points[next].id,
				[out[0] * reach, out[1] * reach],
				backOf([into[0] * reach, into[1] * reach]),
			),
		);
	}

	return { points, edges };
};

/**
 * Ids numbered in the order they're asked for, after `prefix`: the same every time for what's
 * made the same way, where `newId()` throws new ones. Point and edge ids only have to be unique
 * within their shape (a duplicate keeps them), and they're shorter than thrown ones.
 */
export const numberedIds = (prefix: string) => {
	let count = 0;

	return () => `${prefix}${(count++).toString(36)}`;
};

/**
 * One shape from outlines given as corners: corners that coincide (or all but) become one
 * point and sides that coincide one edge, so neighbours share them. With `edgesOfCells`, the
 * edges each outline went round, in its order, and `touchesItself` when one comes back to a point
 * it has been at (a spike of corners that all but coincide, a pinch), so what it encloses may be
 * bounded by other edges than those. With `idOf`, the points and edges take their ids from it
 * rather than new random ones (`numberedIds()`).
 */
export const outlinesParts = (outlines: TVec[][], idOf: () => string = newId) => {
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	const STEP = 100;
	// Points by their square of the grid, and edges by the points they join, each by its number.
	const pointIn = pairTable();
	const edgeOf = pairTable();
	// A corner is the point already made within a hundredth of it, in its own square of the
	// grid or the next, so two worked out a little differently are still one.
	const pointAt = (at: TVec) => {
		const gx = Math.round(at[0] * STEP);
		const gy = Math.round(at[1] * STEP);

		for (let dx = -1; dx <= 1; dx++) {
			for (let dy = -1; dy <= 1; dy++) {
				const known = pointIn.get(gx + dx, gy + dy);

				if (known !== -1) {
					return known;
				}
			}
		}

		pointIn.set(gx, gy, points.length);
		points.push({ id: idOf(), x: at[0], y: at[1], isDot: false, cornerRadius: null });

		return points.length - 1;
	};
	let touchesItself = false;
	const edgesOfCells = outlines.map((outline) => {
		const corners = outline.map(pointAt);
		const ids: string[] = [];

		for (let i = 0; i < corners.length; i++) {
			const a = corners[i];
			const b = corners[i + 1 === corners.length ? 0 : i + 1];

			if (a === b) {
				continue;
			}

			const [low, high] = a < b ? [a, b] : [b, a];
			let edge = edgeOf.get(low, high);

			if (edge === -1) {
				edge = edges.length;
				edgeOf.set(low, high, edge);
				edges.push({
					id: idOf(),
					a: points[a].id,
					b: points[b].id,
					handleA: null,
					handleB: null,
					color: null,
					width: null,
					isHidden: false,
				});
			}

			ids.push(edges[edge].id);
		}

		// Round once, an outline has as many points as sides.
		if (!touchesItself && new Set(corners).size !== ids.length) {
			touchesItself = true;
		}

		return ids;
	});

	return { points, edges, edgesOfCells, touchesItself };
};

/**
 * Whether every surface can be told by its outline once they're one network with no gaps: it's
 * one of theirs, or an outline touches itself, which a mesh's surfaces are matched for anyway.
 */
export const areAllSurfaces = (outlines: TVec[][]) => {
	const { points, edges, edgesOfCells, touchesItself } = outlinesParts(outlines);
	const own = new Set(edgesOfCells.map(surfaceKeyOf));

	return touchesItself || topologyOf({ points, edges }).surfaces.every(({ key }) => own.has(key));
};

/**
 * A shape made by `outlinesParts()` with only its outlines filled. Where outlines lie all round
 * a gap, the gap is a surface too and would take the shape's fill: it's kept empty.
 */
export const withGapsEmpty = (shape: TShape, edgesOfCells: string[][]): TShape => {
	const own = new Set(edgesOfCells.map(surfaceKeyOf));
	const gaps = topologyOf(shape).surfaces.filter(({ key }) => !own.has(key));

	return {
		...shape,
		surfaces: { ...shape.surfaces, ...Object.fromEntries(gaps.map(({ key }) => [key, null])) },
	};
};

/** A closed shape of straight sides, or of several outlines at once. */
export const outlinesShape = (
	name: string,
	groupId: string,
	outlines: TVec[][],
	color: string,
	box: IBounds,
	rest: Partial<TShape> = {},
) => {
	const { points, edges } = outlinesParts(outlines);

	return newShapeOf({
		name,
		groupId,
		points,
		edges,
		origin: middleOf(box),
		fill: { kind: "solid", color },
		stroke: NO_STROKE,
		...rest,
	} as Partial<TShape>);
};

/** A rectangle over the whole box in the first colour, which the rest lies on. */
export const backdropOf = (
	{ box: whole, colors }: Pick<TPatternOptions, "box" | "colors">,
	groupId: string,
	wrap?: IWrap,
) => {
	// Under a tile that repeats, a little past its edges, where it's cut off.
	const box = wrap ? roomShown(wrap, 8) : whole;

	return rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Backdrop",
		groupId,
		fill: { kind: "solid", color: colors[0] },
		stroke: NO_STROKE,
	} as Partial<TShape>);
};

/** The points and edges of circles (or ellipses, given two radii), as one shape's. */
export const circlesOf = (circles: { at: TVec; radius: number; radiusY?: number }[]) => {
	const points: TPoint[] = [];
	const edges: TEdge[] = [];

	for (const { at, radius, radiusY = radius } of circles) {
		const [kx, ky] = [radius * QUARTER, radiusY * QUARTER];
		const ring = [
			makePoint([at[0] + radius, at[1]]),
			makePoint([at[0], at[1] + radiusY]),
			makePoint([at[0] - radius, at[1]]),
			makePoint([at[0], at[1] - radiusY]),
		];
		points.push(...ring);
		edges.push(
			makeEdge(ring[0].id, ring[1].id, [0, ky], [kx, 0]),
			makeEdge(ring[1].id, ring[2].id, [-kx, 0], [0, ky]),
			makeEdge(ring[2].id, ring[3].id, [0, -ky], [-kx, 0]),
			makeEdge(ring[3].id, ring[0].id, [kx, 0], [0, -ky]),
		);
	}

	return { points, edges };
};

/** The corners of a regular outline round a place: `sides` of them, the first at `turn`. */
export const regularOutline = (at: TVec, radius: number, sides: number, turn: number): TVec[] =>
	Array.from({ length: sides }, (_, i): TVec => {
		const angle = turn + (TAU * i) / sides;

		return [at[0] + Math.cos(angle) * radius, at[1] + Math.sin(angle) * radius];
	});

/** A star's corners round a place: `tips` points, the inner corners `inner` of the way out. */
export const starOutline = (at: TVec, radius: number, tips: number, inner: number, turn: number) =>
	Array.from({ length: tips * 2 }, (_, i): TVec => {
		const angle = turn + (Math.PI * i) / tips;
		const reach = i % 2 === 0 ? radius : radius * inner;

		return [at[0] + Math.cos(angle) * reach, at[1] + Math.sin(angle) * reach];
	});

export type TMarkShape = TPattern["markShape"];

/** The marks `mixed` chooses among: confetti's usual shapes. */
const MIXED_MARKS: TMarkShape[] = ["strip", "circle", "triangle", "square", "strip", "star"];

/**
 * A mark's outline as corners round a place, `radius` its reach and `turn` how it's turned, or
 * null for a circle (which is drawn of curves). `mixed` picks one by `pick`, from 0 to 1.
 */
export const markOutline = (
	shape: TMarkShape,
	at: TVec,
	radius: number,
	turn: number,
	pick = 0,
): TVec[] | null => {
	const mark =
		shape === "mixed"
			? MIXED_MARKS[Math.floor(pick * MIXED_MARKS.length) % MIXED_MARKS.length]
			: shape;

	switch (mark) {
		case "square":
			return regularOutline(at, radius * 0.92, 4, turn + Math.PI / 4);
		case "diamond":
			return regularOutline(at, radius, 4, turn);
		case "triangle":
			return regularOutline(at, radius * 1.1, 3, turn - Math.PI / 2);
		case "hexagon":
			return regularOutline(at, radius, 6, turn);
		case "star":
			return starOutline(at, radius * 1.15, 5, 0.45, turn - Math.PI / 2);
		case "cross": {
			const [w, l] = [radius * 0.34, radius];
			const arm: TVec[] = [
				[w, -w],
				[l, -w],
				[l, w],
				[w, w],
				[w, l],
				[-w, l],
				[-w, w],
				[-l, w],
				[-l, -w],
				[-w, -w],
				[-w, -l],
				[w, -l],
			];

			return arm.map((spot) => turnedAbout([at[0] + spot[0], at[1] + spot[1]], at, turn));
		}
		case "strip": {
			const [w, l] = [radius * 0.28, radius * 1.1];

			return [
				[-l, -w],
				[l, -w],
				[l, w],
				[-l, w],
			].map((spot) => turnedAbout([at[0] + spot[0], at[1] + spot[1]], at, turn) as TVec);
		}
		default:
			return null;
	}
};

/**
 * What a kind draws, worked out as if its box began at 0, 0 and moved to where it does: so what's
 * thrown by where a place is comes out the same wherever the pattern lies.
 */
export const madeFromCorner = (
	options: TPatternOptions,
	make: (options: TPatternOptions) => IPatternMade,
): IPatternMade => {
	const { minX, minY, maxX, maxY } = options.box;
	const made = make({
		...options,
		box: { minX: 0, minY: 0, maxX: maxX - minX, maxY: maxY - minY },
	});

	return {
		...made,
		shapes: made.shapes.map((shape) => ({
			...shape,
			origin: [shape.origin[0] + minX, shape.origin[1] + minY] as TVec,
			points: shape.points.map((point) => ({ ...point, x: point.x + minX, y: point.y + minY })),
		})),
	};
};
