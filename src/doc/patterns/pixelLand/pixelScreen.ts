import { newShapeOf } from "#/doc/makers";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { lightnessOf } from "#/lib/color";
import { clamp } from "#/lib/math";

import { bayerOf } from "../dither/dither";
import type { TPattern } from "../patternSchema";
import { middleOf, numberedIds } from "../shared/parts";

/**
 * A screen of pixels to draw a picture on, one place in a row of a few colors to a pixel, and
 * what turns it into shapes. Nothing is ever blended: a tone between two colors is some pixels of
 * the one among those of the other, by an ordered grid.
 */

/** The first two rows of colors, dark to light, a pixel takes its color from: the sky's and the land's. */
export const SKY = 0;
export const LAND = 1;
export type TRamp = number;

export interface IRamps {
	/** Where each ramp's colors are among the pattern's, dark to light. */
	ramps: [number[], number[]];
}

/** How many colors the sky takes where the land has some of its own, and how many that needs in all. */
export const SKY_COLORS = 5;
export const OWN_LAND_FROM = 7;

/** The colors of the sky and the land, each from dark to light: the same ones unless there are many. */
export const rampsOf = (colors: string[]): IRamps => {
	const byLight = (places: number[]) =>
		[...places].sort((a, b) => lightnessOf(colors[a]) - lightnessOf(colors[b]) || a - b);
	const all = colors.map((_, place) => place);

	if (colors.length < OWN_LAND_FROM) {
		return { ramps: [byLight(all), byLight(all)] };
	}

	return { ramps: [byLight(all.slice(0, SKY_COLORS)), byLight(all.slice(SKY_COLORS))] };
};

export type TDitherGrid = TPattern["pixelLand"]["ditherGrid"];

/** When a pixel takes the next color as the tone at its place rises, for each grid. */
const thresholdsOf = (grid: TDitherGrid): ((x: number, y: number) => number) => {
	if (grid === "none") {
		return () => 0.5;
	}

	if (grid === "lines") {
		const order = [0, 2, 1, 3];

		return (_, y) => (order[y & 3] + 0.5) / 4;
	}

	const side = { checks: 2, fine: 4, smooth: 8 }[grid];
	const table = bayerOf(side);

	return (x, y) => (table[y & (side - 1)][x & (side - 1)] + 0.5) / side ** 2;
};

export interface IScreen {
	columns: number;
	rows: number;
	/** How light each pixel is, in steps of its ramp: 1.5 is half of the second and half of the third. */
	level: Float32Array;
	ramp: Uint8Array;
	/** How many steps each ramp has over its darkest. */
	steps: number[];
	set: (x: number, y: number, ramp: TRamp, level: number) => void;
	/** The threshold at a pixel, for what's mixed of two things and not of two tones. */
	threshold: (x: number, y: number) => number;
	/** Which of the pattern's colors each pixel is in the end. */
	resolved: () => Uint16Array;
}

export const makeScreen = (
	columns: number,
	rows: number,
	ramps: number[][],
	grid: TDitherGrid,
): IScreen => {
	const level = new Float32Array(columns * rows);
	const ramp = new Uint8Array(columns * rows);
	const threshold = thresholdsOf(grid);
	const steps = ramps.map((ramp) => ramp.length - 1);

	return {
		columns,
		rows,
		level,
		ramp,
		steps,
		threshold,
		set: (x, y, of, value) => {
			if (x >= 0 && y >= 0 && x < columns && y < rows) {
				level[y * columns + x] = value;
				ramp[y * columns + x] = of;
			}
		},
		resolved: () => {
			const colors = new Uint16Array(columns * rows);

			for (let y = 0, at = 0; y < rows; y++) {
				for (let x = 0; x < columns; x++, at++) {
					const of = ramp[at];
					const value = clamp(level[at], 0, steps[of]);
					const under = Math.floor(value + 1e-4);
					const isOver = value - under > threshold(x, y) + 1e-4;
					colors[at] = ramps[of][Math.min(under + (isOver ? 1 : 0), steps[of])];
				}
			}

			return colors;
		},
	};
};

/** Where a screen's pixels lie on the page: whole px, from the bottom up. */
export interface IScreenPlace {
	/** A pixel's side. */
	cell: number;
	columns: number;
	rows: number;
	/** The left edge of the first column and the top edge of the first row. */
	left: number;
	top: number;
}

/** The most pixels a picture has: past that they're drawn larger. */
export const MOST_PIXELS = 170_000;

/**
 * The pixels that cover a box, each a whole number of px. The columns are centered and those at
 * the sides cut off with the picture; the rows stand on the bottom edge, and what's left over it
 * at the top, less than a pixel, is the backdrop's.
 */
export const screenPlaceOf = (box: TPattern["box"], size: number): IScreenPlace => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const finest = Math.ceil(Math.sqrt((width * height) / MOST_PIXELS) - 1e-6);
	// Never so large that there's no picture left.
	const coarsest = Math.max(Math.floor(Math.min(width, height) / 12), 1);
	const cell = clamp(Math.round(size), Math.max(finest, 1), Math.max(coarsest, finest, 1));
	const columns = Math.max(Math.ceil(width / cell - 1e-6), 1);
	const rows = Math.max(Math.floor(height / cell + 1e-6), 1);

	return {
		cell,
		columns,
		rows,
		left: box.minX - Math.floor((columns * cell - width) / 2),
		top: box.maxY - rows * cell,
	};
};

/** A color's rows as a shape's points and edges, and the runs they're made of. */
interface IMadeRows extends Pick<TShape, "points" | "edges"> {
	runs: number[];
}

/**
 * The rows of the last picture made, by color, and where it lay. As one moves, about half of them
 * are those of the step before: they're handed on as they are, so whatever was worked out from
 * them is found again, and a loop that's kept holds them once.
 */
let lastMade: { place: string; rows: IMadeRows[] } = { place: "", rows: [] };

const isSameRuns = (one: number[], other: number[]) =>
	one.length === other.length && one.every((value, i) => value === other[i]);

const LINE = { handleA: null, handleB: null, color: null, width: null, isHidden: false };

/**
 * Pixels as shapes, one to a color: each row's runs of it as lines a pixel wide. The colors are
 * laid over one another in the order given, and each also lies under the pixels of a later one
 * beside its own, so where two meet no sliver of what's under both can show, at any zoom; and a
 * color under a dithered other is one long line, not a hundred short ones. Where the colors are a
 * run of shades, `shadesUnder` lays each under that many after it too: rows of one shade then show
 * the next to it between them, at a zoom that puts them between px, and not whatever is behind.
 */
export const shapesOfPixels = (
	pixels: Uint16Array,
	place: IScreenPlace,
	order: number[],
	{ box, colors }: { box: TPattern["box"]; colors: string[] },
	groupId: string,
	shadesUnder = 0,
): TShape[] => {
	const { cell, columns, rows, left, top } = place;
	const rankOf = new Uint16Array(colors.length);
	order.forEach((color, rank) => {
		rankOf[color] = rank;
	});
	const ranks = pixels.map((color) => rankOf[color]);
	// Each color's runs: a row, where it begins and where it ends. All are found in one go over the
	// pixels, each color's last run held open for as long as the next pixel goes on with it.
	const runs = order.map(() => [] as number[]);
	const [openRow, openFrom, openTo] = [0, 1, 2].map(() => new Int32Array(order.length).fill(-1));
	const lay = (rank: number, y: number, x: number) => {
		if (openRow[rank] === y && openTo[rank] >= x) {
			openTo[rank] = x + 1;

			return;
		}

		if (openRow[rank] >= 0) {
			runs[rank].push(openRow[rank], openFrom[rank], openTo[rank]);
		}

		openRow[rank] = y;
		openFrom[rank] = x;
		openTo[rank] = x + 1;
	};

	for (let y = 0, at = 0; y < rows; y++) {
		for (let x = 0; x < columns; x++, at++) {
			const own = ranks[at];
			lay(own, y, x);

			for (let under = 1; under <= shadesUnder && under <= own; under++) {
				lay(own - under, y, x);
			}

			// It lies under those of a later color right beside, over or under it too.
			const l = x > 0 ? ranks[at - 1] : own;
			const r = x < columns - 1 ? ranks[at + 1] : own;
			const u = y > 0 ? ranks[at - columns] : own;
			const d = y < rows - 1 ? ranks[at + columns] : own;

			if (l < own) {
				lay(l, y, x);
			}

			if (r < own) {
				lay(r, y, x);
			}

			if (u < own) {
				lay(u, y, x);
			}

			if (d < own) {
				lay(d, y, x);
			}
		}
	}

	order.forEach((_, rank) => {
		if (openRow[rank] >= 0) {
			runs[rank].push(openRow[rank], openFrom[rank], openTo[rank]);
		}
	});
	// The shapes' points and lines go by the same numbers, so each name is made once.
	const names: string[] = [];
	const nextName = numberedIds("p");
	const nameOf = (i: number) => {
		while (names.length <= i) {
			names.push(nextName());
		}

		return names[i];
	};
	const clampX = (x: number) => clamp(left + x * cell, box.minX, box.maxX);
	const placeKey = [cell, columns, rows, left, top, box.minX, box.maxX].join();
	const before = lastMade.place === placeKey ? lastMade.rows : [];
	const madeOf = (rank: number): IMadeRows => {
		const list = runs[rank];

		if (list.length === 0) {
			// One of no length for a color that isn't there now, so a loop always has the same shapes.
			list.push(rows - 1, 0, 0);
		}

		const known = before[rank];

		if (known && isSameRuns(known.runs, list)) {
			return known;
		}

		const points: TPoint[] = [];
		const edges: TEdge[] = [];

		for (let i = 0; i < list.length; i += 3) {
			const y = top + (list[i] + 0.5) * cell;
			const [a, b] = [nameOf(i), nameOf(i + 1)];
			points.push(
				{ id: a, x: clampX(list[i + 1]), y, isDot: false, cornerRadius: null },
				{ id: b, x: clampX(list[i + 2]), y, isDot: false, cornerRadius: null },
			);
			edges.push({ ...LINE, id: nameOf(i + 2), a, b });
		}

		return { runs: list, points, edges };
	};
	const made = order.map((_, rank) => madeOf(rank));
	lastMade = { place: placeKey, rows: made };

	return order.map((color, rank) => {
		const { points, edges } = made[rank];
		// Its thousands of points are known to be right, so they're not looked through one by one.
		const shape = newShapeOf({
			name: `Pixels ${rank + 1}`,
			groupId,
			origin: middleOf(box),
			fill: null,
			stroke: {
				enabled: true,
				paint: { kind: "solid", color: colors[color] },
				width: cell,
				cap: "butt",
				join: "miter",
			},
		} as unknown as Partial<TShape>);

		return { ...shape, points, edges };
	});
};
