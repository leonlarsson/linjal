import type { TPattern } from "#/doc/patterns/patternSchema";
import { boundsOf, cross, dot, type IBounds, mod, type TMatrix, type TVec } from "#/lib/math";

/**
 * What a tile that repeats is worked out with. A tile is a box and two steps: go either step,
 * any number of times, and everything is as it was. The straight grid steps one tile across and
 * one down; a half-drop steps across and half a tile down; a brick steps down and half a tile
 * across. Nothing is cut at the box: a generator makes each thing once, on this endless sheet,
 * and it's drawn again wherever a copy of it reaches into the box, so what crosses one edge
 * comes in at the other by itself.
 */

export type TRepeatLayout = TPattern["repeatLayout"];

export interface IWrap {
	/** The box of one tile. */
	tile: IBounds;
	/** The two steps to a neighbouring tile. */
	steps: [TVec, TVec];
	/** What has to be drawn: the tile, or more of the sheet when more is asked for. */
	shown: IBounds;
}

export const widthOf = (box: IBounds) => box.maxX - box.minX;
export const heightOf = (box: IBounds) => box.maxY - box.minY;

const STEPS: Record<TRepeatLayout, (width: number, height: number) => [TVec, TVec]> = {
	straight: (width, height) => [
		[width, 0],
		[0, height],
	],
	halfDrop: (width, height) => [
		[width, height / 2],
		[0, height],
	],
	brick: (width, height) => [
		[width, 0],
		[width / 2, height],
	],
};

export const wrapOf = (tile: IBounds, layout: TRepeatLayout, shown = tile): IWrap => ({
	tile,
	steps: STEPS[layout](widthOf(tile), heightOf(tile)),
	shown,
});

/** Where so many of each step lead. */
export const stepped = ({ steps: [a, b] }: Pick<IWrap, "steps">, i: number, j: number): TVec => [
	a[0] * i + b[0] * j,
	a[1] * i + b[1] * j,
];

/** The two steps' inverse: how many of each step a way is. */
const inSteps = ({ steps: [a, b] }: Pick<IWrap, "steps">, [x, y]: TVec): TVec => {
	const turn = a[0] * b[1] - a[1] * b[0];

	return [(x * b[1] - y * b[0]) / turn, (y * a[0] - x * a[1]) / turn];
};

/** As near to the next tile as this share of one is on it, so rounding never deals a place twice. */
const HAIR = 1e-7;

/** The way from a place to the same place in the tile's own box. */
export const wayIntoTile = (wrap: IWrap, [x, y]: TVec): TVec => {
	const { tile, steps } = wrap;
	const [width, height] = [widthOf(tile), heightOf(tile)];
	const across = -Math.floor((x - tile.minX) / width + HAIR);
	const down = -Math.floor((y - tile.minY) / height + HAIR);

	// Whichever step moves both ways is taken first, and the other puts right what it moved.
	if (steps[1][0] === 0) {
		const by: TVec = [steps[0][0] * across, steps[0][1] * across];
		const then = -Math.floor((y + by[1] - tile.minY) / height + HAIR);

		return [by[0], by[1] + steps[1][1] * then];
	}

	const by: TVec = [steps[1][0] * down, steps[1][1] * down];
	const then = -Math.floor((x + by[0] - tile.minX) / width + HAIR);

	return [by[0] + steps[0][0] * then, by[1]];
};

/** Every way that takes something in `bounds` to where it reaches what's shown, `pad` round it. */
export const waysToShown = (wrap: IWrap, bounds: IBounds, pad = 0): TVec[] => {
	const { shown } = wrap;
	const [left, right] = [shown.minX - bounds.maxX - pad, shown.maxX - bounds.minX + pad];
	const [top, bottom] = [shown.minY - bounds.maxY - pad, shown.maxY - bounds.minY + pad];
	const corners = [
		inSteps(wrap, [left, top]),
		inSteps(wrap, [right, top]),
		inSteps(wrap, [right, bottom]),
		inSteps(wrap, [left, bottom]),
	];
	const reach = boundsOf(corners);
	const ways: TVec[] = [];

	for (let j = Math.floor(reach.minY); j <= Math.ceil(reach.maxY); j++) {
		for (let i = Math.floor(reach.minX); i <= Math.ceil(reach.maxX); i++) {
			const [x, y] = stepped(wrap, i, j);

			if (x >= left && x <= right && y >= top && y <= bottom) {
				// Never -0, which a document read back from JSON loses.
				ways.push([x + 0, y + 0]);
			}
		}
	}

	return ways;
};

/** The way from one place to another by the shortest way there is, over the tile's edges or not. */
export const nearestWay = ({ steps: [a, b] }: Pick<IWrap, "steps">, from: TVec, to: TVec): TVec => {
	const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
	// Whichever step moves both ways is tried either side; the other goes straight, so it's rounded.
	const isAcross = b[0] === 0;
	const first = Math.floor(isAcross ? dx / a[0] : dy / b[1]);
	let best: TVec = [dx, dy];
	let least = Number.POSITIVE_INFINITY;

	for (let i = first; i <= first + 1; i++) {
		const x = isAcross ? dx - a[0] * i : dx - b[0] * i;
		const y = isAcross ? dy - a[1] * i : dy - b[1] * i;
		const way: TVec = isAcross
			? [x, y - b[1] * Math.round(y / b[1])]
			: [x - a[0] * Math.round(x / a[0]), y];
		const far = way[0] * way[0] + way[1] * way[1];

		if (far < least) {
			least = far;
			best = way;
		}
	}

	return best;
};

/** How far apart two places are, by the shortest way over the tile's edges. */
export const distanceAcross = (wrap: Pick<IWrap, "steps">, from: TVec, to: TVec) =>
	Math.hypot(...nearestWay(wrap, from, to));

/** How near a place is to its own nearest copy: what's wider than that meets itself. */
export const nearestCopy = (wrap: Pick<IWrap, "steps">) =>
	Math.min(
		...[
			[1, 0],
			[0, 1],
			[1, -1],
			[-1, 2],
			[2, -1],
		].map(([i, j]) => Math.hypot(...stepped(wrap, i, j))),
	);

export const movedBy = (spots: TVec[], [dx, dy]: TVec): TVec[] =>
	spots.map(([x, y]): TVec => [x + dx, y + dy]);

/** Everything in a list wherever a copy of it shows: each with the way it was moved. */
export const copiesShown = <T>(
	wrap: IWrap,
	list: T[],
	boundsOfOne: (one: T) => IBounds,
	pad = 0,
): { one: T; index: number; by: TVec }[] =>
	list.flatMap((one, index) =>
		waysToShown(wrap, boundsOfOne(one), pad).map((by) => ({ one, index, by })),
	);

/** Round things (a middle and a reach) wherever a copy of one shows. */
export const roundsShown = <T extends { at: TVec }>(
	wrap: IWrap,
	list: T[],
	reachOf: (one: T) => number,
	pad = 0,
): T[] =>
	copiesShown(
		wrap,
		list,
		(one) => {
			const reach = reachOf(one);
			const [x, y] = one.at;

			return { minX: x - reach, minY: y - reach, maxX: x + reach, maxY: y + reach };
		},
		pad,
	).map(({ one, by }) => ({ ...one, at: [one.at[0] + by[0], one.at[1] + by[1]] as TVec }));

/** What's shown and `pad` more all round. */
export const roomShown = ({ shown }: IWrap, pad: number): IBounds => ({
	minX: shown.minX - pad,
	minY: shown.minY - pad,
	maxX: shown.maxX + pad,
	maxY: shown.maxY + pad,
});

/**
 * A grid of so many columns and rows across the tile, going on over its edges: a cell past an
 * edge is one of the tile's own (`column`, `row`), `by` further on. Half-drop needs an even
 * number of rows and a brick an even number of columns, or the grid wouldn't meet itself:
 * `fittedGrid()` gives such numbers.
 */
export const gridCell = (
	{ tile, steps }: Pick<IWrap, "tile" | "steps">,
	columns: number,
	rows: number,
	column: number,
	row: number,
): { column: number; row: number; by: TVec } => {
	// How many rows a step across moves on, and how many columns a step down does.
	const rowsAcross = Math.round((steps[0][1] / heightOf(tile)) * rows);
	const columnsDown = Math.round((steps[1][0] / widthOf(tile)) * columns);

	if (columnsDown === 0) {
		const i = Math.floor(column / columns);
		const left = row - i * rowsAcross;
		const j = Math.floor(left / rows);

		return {
			column: column - i * columns,
			row: left - j * rows,
			by: stepped({ steps }, i, j),
		};
	}

	const j = Math.floor(row / rows);
	const left = column - j * columnsDown;
	const i = Math.floor(left / columns);

	return { column: left - i * columns, row: row - j * rows, by: stepped({ steps }, i, j) };
};

/** The columns and rows of a grid that reach what's shown, `more` cells past it each way. */
export const gridShown = (wrap: IWrap, columns: number, rows: number, more = 1) => {
	const { tile, shown } = wrap;
	const [across, down] = [widthOf(tile) / columns, heightOf(tile) / rows];

	return {
		fromColumn: Math.floor((shown.minX - tile.minX) / across + HAIR) - more,
		toColumn: Math.ceil((shown.maxX - tile.minX) / across - HAIR) + more,
		fromRow: Math.floor((shown.minY - tile.minY) / down + HAIR) - more,
		toRow: Math.ceil((shown.maxY - tile.minY) / down - HAIR) + more,
	};
};

/** A whole number that `by` goes into, the nearest to `value` and never less than one of it. */
export const nearestMultiple = (value: number, by: number) =>
	Math.max(Math.round(value / by), 1) * by;

/** The largest number that goes into both. */
export const commonDivisor = (a: number, b: number): number =>
	b === 0 ? Math.abs(a) : commonDivisor(b, a % b);

export const commonMultiple = (a: number, b: number) => (a * b) / commonDivisor(a, b);

const isWholeNumber = (value: number) => Math.abs(value - Math.round(value)) < 1e-6;

/** Whether a way along a grid is so many whole times two others, in the grid's columns and rows. */
const isReached = ([a, b]: [TVec, TVec], at: TVec) => {
	const turn = cross(a, b);

	return isWholeNumber(cross(at, b) / turn) && isWholeNumber(cross(a, at) / turn);
};

/** How many columns straight across, and rows straight down, lead to the same again. */
export const plainStepsOf = (again: [TVec, TVec]): TVec => {
	const whole = Math.round(Math.abs(cross(...again)));
	const first = (step: TVec) => {
		for (let i = 1; i < whole; i++) {
			if (isReached(again, [step[0] * i, step[1] * i])) {
				return i;
			}
		}

		return Math.max(whole, 1);
	};

	return [first([1, 0]), first([0, 1])];
};

/**
 * How far a matrix pulls what it moves out of shape, how much larger or smaller it makes it, and
 * how far it turns it, as one number: less is better, and shape counts for most.
 */
export const strainOf = ([a, b, c, d]: TMatrix) => {
	const size = Math.sqrt(Math.abs(a * d - b * c));
	// How much longer a line of one px comes out one way than another, as a logarithm.
	const spread = Math.max((a * a + b * b + c * c + d * d) / 2 / size ** 2, 1);
	const stretch = Math.log(spread + Math.sqrt(spread * spread - 1));

	return stretch * 3 + Math.abs(Math.log(size)) + Math.abs(Math.atan2(b - c, a + d)) * 2;
};

/** A grid laid on a tile: how many columns and rows go across it, and how large one is there. */
export interface IFittedGrid {
	columns: number;
	rows: number;
	/** A column's width and a row's height. */
	cell: TVec;
}

/**
 * The columns and rows of a grid that fit a tile with the least change to its cells, when it's
 * the same again only after certain steps (`again`, in columns and rows): each row half a cell
 * along from the last, say, or colors that come round every third column.
 */
export const fittedGrid = (
	{ tile, steps }: Pick<IWrap, "tile" | "steps">,
	[across, down]: TVec,
	again: [TVec, TVec] = [
		[1, 0],
		[0, 1],
	],
): IFittedGrid => {
	const [width, height] = [widthOf(tile), heightOf(tile)];
	const plain = plainStepsOf(again);
	const countsNear = (wanted: number, by: number) => {
		const from = Math.max(Math.floor(Math.min(wanted * 0.8, wanted - by)), 1);
		const to = Math.ceil(Math.max(wanted * 1.25, wanted + by, by * 2));

		return Array.from({ length: to - from + 1 }, (_, i) => from + i);
	};
	const gridOf = (columns: number, rows: number): IFittedGrid => ({
		columns,
		rows,
		cell: [width / columns, height / rows],
	});
	// Twice the plain steps meets every layout, so there's always one.
	let best = gridOf(plain[0] * 2, plain[1] * 2);
	let least = Number.POSITIVE_INFINITY;

	for (const columns of countsNear(width / across, plain[0])) {
		for (const rows of countsNear(height / down, plain[1])) {
			const meets = steps.every(([x, y]) =>
				isReached(again, [(x / width) * columns, (y / height) * rows]),
			);

			if (!meets) {
				continue;
			}

			const grid = gridOf(columns, rows);
			const strain = strainOf([grid.cell[0] / across, 0, 0, grid.cell[1] / down, 0, 0]);

			if (strain < least - 1e-9) {
				least = strain;
				best = grid;
			}
		}
	}

	return best;
};

/**
 * The columns and rows nearest to a size, each by itself, for a grid whose cells may be any
 * shape: so many bends along so many lines.
 */
export const looseGrid = (
	{ tile, steps }: Pick<IWrap, "tile" | "steps">,
	[across, down]: TVec,
): IFittedGrid => {
	const [width, height] = [widthOf(tile), heightOf(tile)];
	const columns = nearestMultiple(width / across, steps[1][0] === 0 ? 1 : 2);
	const rows = nearestMultiple(height / down, steps[0][1] === 0 ? 1 : 2);

	return { columns, rows, cell: [width / columns, height / rows] };
};

/** How far apart things that only go across lie before they're the same again, and those that go down. */
export const plainPeriods = ({ tile, steps }: Pick<IWrap, "tile" | "steps">): TVec => [
	widthOf(tile) / (steps[1][0] === 0 ? 1 : 2),
	heightOf(tile) / (steps[0][1] === 0 ? 1 : 2),
];

/**
 * A wave across the sheet that's the same after either step: how far it is into one at a place
 * is that place along `way`, whose length is waves to a px.
 */
export interface IWave {
	way: TVec;
	/** Which way it runs, in degrees. */
	angle: number;
}

const waveOf = ({ steps: [a, b] }: Pick<IWrap, "steps">, m: number, n: number): { way: TVec } => {
	const turn = a[0] * b[1] - a[1] * b[0];

	return { way: [(m * b[1] - n * a[1]) / turn + 0, (n * a[0] - m * b[0]) / turn + 0] };
};

/** How far one direction is from another, in degrees, when a line's two ends are alike. */
export const offLine = (a: number, b: number) => Math.abs(mod(a - b + 90, 180) - 90);

/**
 * The wave that runs nearest to an angle, of the long ones that meet themselves. A steeper one
 * crosses more of the tile's edges and is that much shorter, so each step past the straight and
 * the diagonal ones has to bring it `calm` degrees nearer; none crosses more than `most`.
 */
export const nearestWave = (
	wrap: Pick<IWrap, "steps">,
	angle: number,
	{ calm = 14, most = 2, isLongEnough = (_length: number): boolean => true } = {},
): IWave => {
	const wanted = (angle * Math.PI) / 180;
	const towards: TVec = [Math.cos(wanted), Math.sin(wanted)];
	const found: { wave: IWave; off: number }[] = [];

	for (let m = -most; m <= most; m++) {
		for (let n = -most; n <= most; n++) {
			// Twice another wave is that one with more of the same.
			if (commonDivisor(m, n) !== 1) {
				continue;
			}

			const { way } = waveOf(wrap, m, n);

			// Run the way that's asked, not its opposite.
			if (dot(way, towards) < -1e-12) {
				continue;
			}

			const steepness = Math.max(Math.abs(m), Math.abs(n)) - 1;

			if (steepness > 0 && !isLongEnough(1 / Math.hypot(...way))) {
				continue;
			}

			const wave = { way, angle: (Math.atan2(way[1], way[0]) * 180) / Math.PI };
			found.push({ wave, off: offLine(wave.angle, angle) + steepness * calm });
		}
	}

	return found.reduce((best, one) => (one.off < best.off - 1e-9 ? one : best)).wave;
};

/** How many waves on a place is, from the tile's corner. */
export const wavesAt = ({ tile }: IWrap, { way }: IWave, [x, y]: TVec) =>
	(x - tile.minX) * way[0] + (y - tile.minY) * way[1];

/** Out and back once a wave: 0 where it starts, 1 halfway, 0 again where the next begins. */
export const outAndBack = (waves: number) => 1 - Math.abs(mod(waves, 1) * 2 - 1);

/**
 * How far a place is from a middle and every copy of it: 0 there, 1 as far from them all as it
 * gets, smoothly everywhere, so rounds of color run into the next tile's.
 */
export const shareFromMiddle = (wrap: IWrap, middle: TVec, at: TVec) => {
	// The two shortest waves lie alike to either side of the layout's own line.
	const waves = [waveOf(wrap, 1, 0), waveOf(wrap, 0, 1), waveOf(wrap, 1, 1), waveOf(wrap, 1, -1)]
		.sort((a, b) => Math.hypot(...a.way) - Math.hypot(...b.way))
		.slice(0, 2);
	const off: TVec = [at[0] - middle[0], at[1] - middle[1]];
	const sum = waves.reduce((all, { way }) => all + Math.sin(Math.PI * dot(way, off)) ** 2, 0);

	return Math.sqrt(sum / 2);
};

/** A name for each place, the same for two within a fiftieth of a px, however each was worked out. */
export const spotNames = () => {
	const known = new Map<string, number>();
	let count = 0;

	return ([x, y]: TVec) => {
		const [gx, gy] = [Math.round(x * 50), Math.round(y * 50)];

		for (let i = -1; i <= 1; i++) {
			for (let j = -1; j <= 1; j++) {
				const found = known.get(`${gx + i},${gy + j}`);

				if (found !== undefined) {
					return found;
				}
			}
		}

		known.set(`${gx},${gy}`, count);

		return count++;
	};
};

/** What puts copies side by side in one order whichever edge they cross: later ones are drawn over. */
export const orderAt = ([x, y]: TVec) => y + x * 0.20203;
