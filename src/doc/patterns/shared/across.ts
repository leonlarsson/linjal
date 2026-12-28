import { makeEdge, makePoint } from "#/doc/makers";
import { type TStroke } from "#/doc/schema/look";
import { type TPaint } from "#/doc/schema/paint";
import { type TEdge, type TPoint } from "#/doc/schema/shape";
import { boundsOf, dot, seededRandom, type TVec } from "#/lib/math";

import {
	areaOf,
	backOf,
	joined,
	movedOffSide,
	simplified,
	sizeFor,
	type TPatternOptions,
} from "./parts";
import {
	fittedGrid,
	gridCell,
	gridShown,
	heightOf,
	type IFittedGrid,
	type IWrap,
	looseGrid,
	movedBy,
	nearestWave,
	nearestWay,
	outAndBack,
	roomShown,
	wavesAt,
	wayIntoTile,
	waysToShown,
	widthOf,
} from "./wrap";

/**
 * What strays, joins and winds on a tile that repeats. A line can leave one edge and come in at
 * the other again and again before it meets itself, so lines are followed over the whole sheet,
 * once each, and every copy of one that shows is drawn from the same start: its dashes, its
 * bends and its ends then lie alike in all of them.
 */

/** One side of a line that goes on across the sheet, with its two handles. */
interface ILineSide {
	from: TVec;
	to: TVec;
	handleA: TVec | null;
	handleB: TVec | null;
}

/** A line followed until it comes back to itself, or to its end. */
export interface ILineAcross {
	sides: ILineSide[];
	/** How far on it's the same again: nowhere for a loop; null for a line with two ends. */
	way: TVec | null;
}

export const isLoop = ({ way }: ILineAcross) =>
	way !== null && Math.abs(way[0]) < 1e-6 && Math.abs(way[1]) < 1e-6;

/** Where to look along a piece of a curve, and how much each look counts (Gauss and Legendre's). */
const LOOKS = [
	[0.1834346424956498, 0.362683783378362],
	[0.525532409916329, 0.3137066458778873],
	[0.7966664774136267, 0.2223810344533745],
	[0.9602898564975363, 0.1012285362903763],
].flatMap(([at, weight]) => [
	[(1 - at) / 2, weight / 2],
	[(1 + at) / 2, weight / 2],
]);

/**
 * How long a line's side is, far closer than `curveLength()` needs to be: a browser measures its
 * dashes by the true length, and a hundred sides on a hair has grown to a pixel.
 */
const lengthOfSide = ({ from, to, handleA, handleB }: ILineSide) => {
	if (!handleA && !handleB) {
		return Math.hypot(to[0] - from[0], to[1] - from[1]);
	}

	const legs = [0, 1].map((axis) => {
		const [out, back] = [from[axis] + (handleA?.[axis] ?? 0), to[axis] + (handleB?.[axis] ?? 0)];

		return [out - from[axis], back - out, to[axis] - back];
	});
	const speedAt = (t: number) =>
		3 * Math.hypot(...legs.map(([a, b, c]) => a * (1 - t) ** 2 + 2 * b * t * (1 - t) + c * t ** 2));
	const pieces = 4;

	return Array.from({ length: pieces }, (_, piece) =>
		LOOKS.reduce((sum, [at, weight]) => sum + speedAt((piece + at) / pieces) * weight, 0),
	).reduce((sum, own) => sum + own / pieces, 0);
};

export const lengthOfLine = ({ sides }: Pick<ILineAcross, "sides">) =>
	sides.reduce((sum, side) => sum + lengthOfSide(side), 0);

/** How long some edges are, one after another. */
export const lengthOfEdges = ({ points, edges }: { points: TPoint[]; edges: TEdge[] }) => {
	const byId = new Map(points.map(({ id, x, y }) => [id, [x, y] as TVec]));

	return lengthOfLine({
		sides: edges.map(({ a, b, handleA, handleB }) => ({
			from: byId.get(a) as TVec,
			to: byId.get(b) as TVec,
			handleA,
			handleB,
		})),
	});
};

/** A smooth line through places, which goes on `way` further with the first of them again. */
export const smoothAcross = (spots: TVec[], way: TVec): ILineAcross => {
	const count = spots.length;
	const spotAt = (at: number): TVec => {
		const turns = Math.floor(at / count);
		const [x, y] = spots[at - turns * count];

		return [x + way[0] * turns, y + way[1] * turns];
	};
	const lengthOf = (a: TVec, b: TVec) => Math.hypot(b[0] - a[0], b[1] - a[1]);
	// The way along the line at a place: from the one before to the one after.
	const along = (at: number): TVec => {
		const [before, after] = [spotAt(at - 1), spotAt(at + 1)];
		const length = lengthOf(before, after) || 1;

		return [(after[0] - before[0]) / length, (after[1] - before[1]) / length];
	};

	return {
		way,
		sides: spots.map((from, i) => {
			const to = spotAt(i + 1);
			const reach = lengthOf(from, to) / 3;
			const [out, into] = [along(i), along(i + 1)];

			return {
				from,
				to,
				handleA: [out[0] * reach, out[1] * reach],
				handleB: backOf([into[0] * reach, into[1] * reach]),
			};
		}),
	};
};

/** One copy of a line as points and edges, from its own start. */
const partsOfLine = (sides: ILineSide[], isClosed: boolean) => {
	const points = sides.map(({ from }) => makePoint(from));

	if (!isClosed) {
		points.push(makePoint(sides[sides.length - 1].to));
	}

	const edges = sides.map(({ handleA, handleB }, i) =>
		makeEdge(points[i].id, points[(i + 1) % points.length].id, handleA, handleB),
	);

	return { points, edges };
};

/**
 * A line wherever it shows: each copy of a loop, or of a line with ends, by itself, and one that
 * goes on for ever as one long line for each of its copies side by side, begun at a whole turn.
 */
export const linesShown = (
	wrap: IWrap,
	line: ILineAcross,
	pad: number,
): { points: TPoint[]; edges: TEdge[] }[] => {
	const { sides, way } = line;
	const moved = ([dx, dy]: TVec) =>
		sides.map((side) => ({
			...side,
			from: [side.from[0] + dx, side.from[1] + dy] as TVec,
			to: [side.to[0] + dx, side.to[1] + dy] as TVec,
		}));
	const bounds = boundsOf(
		sides.flatMap(({ from, to, handleA, handleB }): TVec[] => [
			from,
			to,
			[from[0] + (handleA?.[0] ?? 0), from[1] + (handleA?.[1] ?? 0)],
			[to[0] + (handleB?.[0] ?? 0), to[1] + (handleB?.[1] ?? 0)],
		]),
	);
	const ways = waysToShown(wrap, bounds, pad);

	if (way === null || isLoop(line)) {
		return ways.map((by) => partsOfLine(moved(by), way !== null));
	}

	// Ways that differ by whole turns of the line are the same line, further on.
	const squared = dot(way, way);
	const abreast = new Map<string, { aside: TVec; turns: number[] }>();

	for (const by of ways) {
		const turn = Math.floor(dot(by, way) / squared + 1e-6);
		const aside: TVec = [by[0] - way[0] * turn, by[1] - way[1] * turn];
		const key = aside.map((value) => Math.round(value * 100)).join();
		const known = abreast.get(key);

		if (known) {
			known.turns.push(turn);
		} else {
			abreast.set(key, { aside, turns: [turn] });
		}
	}

	return [...abreast.values()].map(({ aside, turns }) => {
		const [first, last] = [Math.min(...turns), Math.max(...turns)];
		const all = Array.from({ length: last - first + 1 }, (_, i) =>
			moved([aside[0] + way[0] * (first + i), aside[1] + way[1] * (first + i)]),
		);

		return partsOfLine(all.flat(), false);
	});
};

/** A cell's four sides, as a line comes in or goes out by them. */
export type TCellSide = "top" | "right" | "bottom" | "left";

const ACROSS_FROM: Record<TCellSide, { side: TCellSide; column: number; row: number }> = {
	top: { side: "bottom", column: 0, row: -1 },
	right: { side: "left", column: 1, row: 0 },
	bottom: { side: "top", column: 0, row: 1 },
	left: { side: "right", column: -1, row: 0 },
};

/** One cell a line goes through, by its place on the sheet. */
export interface ICellStep {
	column: number;
	row: number;
	enter: TCellSide;
	leave: TCellSide;
}

/**
 * Lines that go from cell to cell of a grid, in by one side and out by another, each followed
 * over the sheet until it's back where it began: every cell's part of one once.
 */
export const linesOverCells = (
	wrap: IWrap,
	{ columns, rows }: Pick<IFittedGrid, "columns" | "rows">,
	pairsOf: (column: number, row: number) => [TCellSide, TCellSide][],
): { steps: ICellStep[]; way: TVec }[] => {
	const pairs = Array.from({ length: columns * rows }, (_, i) =>
		pairsOf(i % columns, Math.floor(i / columns)),
	);
	const done = new Set<number>();
	const lines: { steps: ICellStep[]; way: TVec }[] = [];

	for (let i = 0; i < pairs.length; i++) {
		for (let which = 0; which < pairs[i].length; which++) {
			// Two lines through one cell at the most.
			if (done.has(i * 2 + which)) {
				continue;
			}

			let [column, row] = [i % columns, Math.floor(i / columns)];
			let [enter] = pairs[i][which];
			const steps: ICellStep[] = [];
			let way: TVec = [0, 0];

			for (;;) {
				const own = gridCell(wrap, columns, rows, column, row);
				const at = own.row * columns + own.column;
				const through = pairs[at].findIndex((pair) => pair.includes(enter));

				if (steps.length > 0 && at === i && through === which) {
					way = own.by;
					break;
				}

				const [a, b] = pairs[at][through];
				const leave = a === enter ? b : a;
				done.add(at * 2 + through);
				steps.push({ column, row, enter, leave });
				const next = ACROSS_FROM[leave];
				column += next.column;
				row += next.row;
				enter = next.side;
			}

			lines.push({ steps, way: [way[0] + 0, way[1] + 0] });
		}
	}

	return lines;
};

/** The colors of a line that go across the sheet and come round with it, for a shape in `bounds`. */
export const paintAcross = (
	wrap: IWrap,
	colors: string[],
	angle: number,
	bounds: { minX: number; minY: number; maxX: number; maxY: number },
): TStroke["paint"] => {
	if (colors.length === 1) {
		return { kind: "solid", color: colors[0] };
	}

	const wave = nearestWave(wrap, angle);
	const corners: TVec[] = [
		[bounds.minX, bounds.minY],
		[bounds.maxX, bounds.minY],
		[bounds.maxX, bounds.maxY],
		[bounds.minX, bounds.maxY],
	];
	const reaches = corners.map((corner) => wavesAt(wrap, wave, corner));
	const [first, last] = [Math.floor(Math.min(...reaches)), Math.ceil(Math.max(...reaches))];
	const squared = dot(wave.way, wave.way);
	// The gradient's line, from where the first wave begins to where the last one ends.
	const placeOf = (waves: number): TVec => [
		(wrap.tile.minX + (wave.way[0] / squared) * waves - bounds.minX) / widthOf(bounds),
		(wrap.tile.minY + (wave.way[1] / squared) * waves - bounds.minY) / heightOf(bounds),
	];
	const steps = (colors.length - 1) * 2;
	const all = (last - first) * steps;

	return {
		kind: "linear",
		stops: Array.from({ length: all + 1 }, (_, i) => ({
			offset: i / all,
			color: colors[Math.round(outAndBack(i / steps) * (colors.length - 1))],
		})),
		gradientAngle: angle,
		gradientLine: [placeOf(first), placeOf(last)],
		span: "shape",
	} as Extract<TPaint, { kind: "linear" }>;
};

/** How far through its colors each of so many in a row is: out and back, no two neighbours alike. */
export const shareInTurn = (at: number, count: number) => {
	const own = ((at % count) + count) % count;
	const peak = Math.max(Math.floor(count / 2), 1);

	return own <= peak ? own / peak : (count - own) / (count - peak);
};

/** One line of Waves, Peaks or Steps, from past one side of what's shown to past the other. */
export interface ILayerAcross {
	/** Its bends, or a step's two ends. */
	line: TVec[];
	/** The bends before its first and after its last, which those two lean by. */
	before: TVec;
	after: TVec;
	/** How far through the colors it is. */
	share: number;
	/** After how many bends it's the same again. */
	turn: number;
}

/** The bends of Waves, Peaks and Steps: so many along each line, and as many lines as rows. */
export const bendsAcross = (options: TPatternOptions, wrap: IWrap): IFittedGrid => {
	const { size, count, variant } = options;
	const [width, height] = [widthOf(wrap.tile), heightOf(wrap.tile)];
	const [fewest, most] = variant === "lines" ? [1, 60] : [2, 24];
	const wanted = Math.min(Math.max(Math.round(count), fewest), most);

	return looseGrid(wrap, [Math.min(Math.max(size, 4, width / 200), width / 2), height / wanted]);
};

/**
 * The lines of Waves, Peaks and Steps, the top one first, over all that's shown: a grid of bends
 * whose heights are thrown once for the tile. Where the layout moves a neighbour down, a line
 * goes on into it as another of the tile's lines.
 */
export const layersAcross = (options: TPatternOptions, wrap: IWrap): ILayerAcross[] => {
	const { tile } = wrap;
	const { kind, height } = options;
	const random = seededRandom(options.seed);
	const { columns, rows, cell } = bendsAcross(options, wrap);
	const swing = cell[1] * height * 0.95;
	const bends = Array.from({ length: columns * rows }, () => ({
		up: (random() - 0.5) * 2 * swing,
		// Peaks don't stand at even distances.
		aside: kind === "peaks" ? (random() - 0.5) * 0.7 * cell[0] : 0,
	}));
	const bendAt = (column: number, row: number): TVec => {
		const own = gridCell(wrap, columns, rows, column, row);
		const { up, aside } = bends[own.row * columns + own.column];

		return [tile.minX + column * cell[0] + aside, tile.minY + (row + 0.5) * cell[1] + up];
	};
	const lineOf = (row: number, from: number, to: number): TVec[] => {
		const spots = Array.from({ length: to - from + 1 }, (_, i) => bendAt(from + i, row));

		return kind === "steps"
			? spots.slice(0, -1).flatMap(([x, y], i): TVec[] => [
					[x, y],
					[spots[i + 1][0], y],
				])
			: spots;
	};
	// How many lines there are before their colors come round: half a tile's, where a line goes
	// on half a tile up or down.
	const goesOn = Math.round((wrap.steps[0][1] / heightOf(tile)) * rows);
	const inTurn = goesOn || rows;
	const { fromColumn, toColumn, fromRow, toRow } = gridShown(wrap, columns, rows, 3);

	return Array.from({ length: toRow - fromRow + 1 }, (_, i) => {
		const row = fromRow + i;
		// Begun where the line does, so its dashes lie the same in every copy.
		let from = fromColumn;

		for (;;) {
			const own = gridCell(wrap, columns, rows, from, row);

			if (own.column === 0 && own.row < inTurn) {
				break;
			}

			from--;
		}

		// And a whole turn of it at least, which its dashes are measured by, with a step's last
		// upright, which belongs to the bend after it.
		const inOneTurn = columns * (goesOn ? 2 : 1);
		const to = Math.max(toColumn, from + inOneTurn + (kind === "steps" ? 1 : 0));

		return {
			line: lineOf(row, from, to),
			before: bendAt(from - 1, row),
			after: bendAt(to + 1, row),
			share: shareInTurn(row, inTurn),
			turn: inOneTurn * (kind === "steps" ? 2 : 1),
		};
	});
};

/** The tile's own shards, and the same ones all round them for what's joined of several. */
export interface IShardsAcross {
	/** The tile's own, each once. */
	own: TVec[][];
	/** Those and their copies near the tile, with which of the tile's own each one is a copy of. */
	around: { shard: TVec[]; number: number; isOwn: boolean }[];
}

/**
 * Shards on a tile that repeats: points thrown on a grid that goes on over the edges, joined as
 * they lie among their own copies, and each triangle whose middle is on the tile kept once.
 */
export const shardsAcross = (options: TPatternOptions, wrap: IWrap): IShardsAcross => {
	const { size, stray, seed } = options;
	const { tile } = wrap;
	const random = seededRandom(seed);
	const side = Math.max(sizeFor(tile, size, 2), sizeFor(tile, 2, 2) * 1.6);
	const { columns, rows, cell } = fittedGrid(wrap, [side, side]);
	const reach = 0.12 + stray * 0.42;
	const apart = Math.min(...cell) * 0.5;
	const spots: TVec[] = [];

	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const thrown = (): TVec => [
				tile.minX + (column + (random() - 0.5) * 2 * reach) * cell[0],
				tile.minY + (row + (random() - 0.5) * 2 * reach) * cell[1],
			];
			// Those near it that are thrown already, its edges' other side among them.
			const near = [-2, -1, 0, 1, 2].flatMap((down) =>
				[-2, -1, 0, 1, 2].flatMap((across) => {
					const own = gridCell(wrap, columns, rows, column + across, row + down);
					const spot = spots[own.row * columns + own.column];

					return spot ? [spot] : [];
				}),
			);
			const isClear = (at: TVec) =>
				near.every((other) => Math.hypot(...nearestWay(wrap, at, other)) >= apart);
			let spot = thrown();

			for (let tries = 0; tries < 16 && !isClear(spot); tries++) {
				spot = thrown();
			}

			spots.push(spot);
		}
	}

	const home: IWrap = { ...wrap, shown: tile };
	const pad = Math.max(...cell) * 3;
	const joinedNow = () => {
		const sheet = spots.flatMap((at, spot) =>
			waysToShown(home, { minX: at[0], minY: at[1], maxX: at[0], maxY: at[1] }, pad).map(
				(by): { at: TVec; spot: number } => ({ at: [at[0] + by[0], at[1] + by[1]], spot }),
			),
		);
		// Leant over by a hair: points in even rows lie four to a circle, which can be joined two
		// ways, and leaning makes it the same one everywhere.
		const leant = new Map<TVec, { at: TVec; spot: number }>();

		for (const one of sheet) {
			leant.set([one.at[0] + one.at[1] * 0.0017, one.at[1]], one);
		}

		return joined([...leant.keys()]).flatMap((triangle) => {
			const corners = triangle.map((corner) => leant.get(corner) as { at: TVec; spot: number });
			const [x, y] = [0, 1].map((axis) => corners.reduce((sum, { at }) => sum + at[axis] / 3, 0));
			const [dx, dy] = wayIntoTile(home, [x, y]);

			return dx === 0 && dy === 0 ? [corners] : [];
		});
	};
	let triangles = joinedNow();

	for (let pass = 0; pass < 4; pass++) {
		let moved = false;

		for (const corners of triangles) {
			const push = movedOffSide(corners.map(({ at }) => at));

			if (push) {
				const { spot } = corners[push.tip];
				spots[spot] = [spots[spot][0] + push.by[0], spots[spot][1] + push.by[1]];
				moved = true;
			}
		}

		if (!moved) {
			break;
		}

		triangles = joinedNow();
	}

	const own = triangles.map((corners) => corners.map(({ at }) => at));

	return {
		own,
		around: own.flatMap((shard, number) =>
			waysToShown(home, boundsOf(shard), side * 3).map((by) => ({
				shard: movedBy(shard, by),
				number,
				isOwn: by[0] === 0 && by[1] === 0,
			})),
		),
	};
};

/**
 * Which side of a grid of samples a number names, on a grid so many cells wide: the sample it
 * starts from, and whether it runs across or down from it.
 */
export const gridSideAt = (side: number, columns: number) => {
	const sample = Math.floor(side / 2);

	return {
		column: sample % (columns + 1),
		row: Math.floor(sample / (columns + 1)),
		isAcross: side % 2 === 0,
	};
};

/** The two sides a level's line joins in a cell, by which of its corners are as high as that. */
export const crossingsOf = (
	topLeft: number,
	topRight: number,
	bottomRight: number,
	bottomLeft: number,
	level: number,
): [TCellSide, TCellSide][] => {
	const index =
		(topLeft >= level ? 8 : 0) |
		(topRight >= level ? 4 : 0) |
		(bottomRight >= level ? 2 : 0) |
		(bottomLeft >= level ? 1 : 0);
	// Where four corners disagree two ways, the middle decides.
	const isMiddleHigh = (topLeft + topRight + bottomRight + bottomLeft) / 4 >= level;

	switch (index) {
		case 1:
		case 14:
			return [["left", "bottom"]];
		case 2:
		case 13:
			return [["bottom", "right"]];
		case 3:
		case 12:
			return [["left", "right"]];
		case 4:
		case 11:
			return [["top", "right"]];
		case 6:
		case 9:
			return [["top", "bottom"]];
		case 7:
		case 8:
			return [["left", "top"]];
		case 5:
		case 10:
			return (index === 5) === isMiddleHigh
				? [
						["left", "top"],
						["bottom", "right"],
					]
				: [
						["top", "right"],
						["left", "bottom"],
					];
		default:
			return [];
	}
};

/** The land of a contour map on a tile that repeats: heights at a grid's corners, and lines round them. */
export interface ILandAcross {
	/** A level's lines, each followed to where it meets itself. */
	linesAt: (level: number) => ILineAcross[];
	/** Outlines of all that's as high as a level, closed off well past what's shown. */
	outlinesAt: (level: number) => TVec[][];
}

/** Whether there's a side worth having between two places: one of no length bounds no surface. */
const isApart = (a: TVec, b: TVec) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.05;

/**
 * The lines of a land whose heights go round with the tile. `heights` holds one for each
 * corner of the grid, by row then column. A line keeps the same few bends wherever it's drawn
 * (none further than `tolerance` from where it was), and a loop smaller than `leastArea` goes.
 */
export const landAcross = (
	wrap: IWrap,
	{ columns, rows, cell }: IFittedGrid,
	heights: Float64Array,
	{ tolerance, leastArea }: { tolerance: number; leastArea: number },
	contourLines: (
		grid: {
			columns: number;
			rows: number;
			values: Float64Array;
			at: (column: number, row: number) => TVec;
		},
		level: number,
	) => { spots: TVec[]; sides: number[] }[],
): ILandAcross => {
	const { tile } = wrap;
	const heightAt = (column: number, row: number) => {
		const own = gridCell(wrap, columns, rows, column, row);

		return heights[own.row * columns + own.column];
	};
	const placeOf = (column: number, row: number): TVec => [
		tile.minX + column * cell[0],
		tile.minY + row * cell[1],
	];
	/** A cell's side, as the corner it starts from and whether it runs across. */
	const sideOf = (column: number, row: number, side: TCellSide) => ({
		isAcross: side === "top" || side === "bottom",
		column: column + (side === "right" ? 1 : 0),
		row: row + (side === "bottom" ? 1 : 0),
	});
	const nameOf = (isAcross: boolean, column: number, row: number) => {
		const own = gridCell(wrap, columns, rows, column, row);

		return `${isAcross ? "h" : "v"}${own.column},${own.row}`;
	};
	const tracedAt = (level: number) => {
		/** The crossings a line keeps, by the side they're on, each with the line it's in. */
		const kept = new Set<string>();
		const lines = linesOverCells(wrap, { columns, rows }, (column, row) =>
			crossingsOf(
				heightAt(column, row),
				heightAt(column + 1, row),
				heightAt(column + 1, row + 1),
				heightAt(column, row + 1),
				level,
			),
		).flatMap(({ steps, way }): ILineAcross[] => {
			const names = new Map<TVec, string>();
			const spots = steps.map(({ column, row, enter }): TVec => {
				const side = sideOf(column, row, enter);
				const [a, b] = side.isAcross
					? [heightAt(side.column, side.row), heightAt(side.column + 1, side.row)]
					: [heightAt(side.column, side.row), heightAt(side.column, side.row + 1)];
				const share = Math.min(Math.max((level - a) / (b - a || 1e-9), 0), 1);
				const [x, y] = placeOf(side.column, side.row);
				const spot: TVec = side.isAcross ? [x + cell[0] * share, y] : [x, y + cell[1] * share];
				names.set(spot, nameOf(side.isAcross, side.column, side.row));

				return spot;
			});
			const isRound = way[0] === 0 && way[1] === 0;
			const few = (
				isRound
					? simplified(spots, tolerance)
					: simplified([...spots, [spots[0][0] + way[0], spots[0][1] + way[1]]], tolerance).slice(
							0,
							-1,
						)
			).filter((spot, i, all) => i === 0 || isApart(spot, all[i - 1]));

			if (isRound && (few.length < 3 || areaOf(few) <= leastArea)) {
				return [];
			}

			for (const spot of few) {
				kept.add(names.get(spot) as string);
			}

			return [smoothAcross(few, way)];
		});

		return { lines, kept };
	};
	const traced = new Map<number, ReturnType<typeof tracedAt>>();
	const linesOf = (level: number) => {
		const known = traced.get(level) ?? tracedAt(level);
		traced.set(level, known);

		return known;
	};

	return {
		linesAt: (level) => linesOf(level).lines,
		outlinesAt: (level) => {
			const { lines, kept } = linesOf(level);
			// So far past what's shown that no bend that shows leans by one that isn't there.
			const longest = Math.max(
				...lines.flatMap(({ sides }) =>
					sides.map(({ from, to }) => Math.hypot(to[0] - from[0], to[1] - from[1])),
				),
				0,
			);
			const room = roomShown(wrap, longest * 2);
			const shown = gridShown({ ...wrap, shown: room }, columns, rows, 2);
			// Closed off past the room on every side by land as low as can be, and inside that by a
			// wall higher than any level, so no hollow comes near enough to the rim to cross it.
			const [fromColumn, fromRow] = [shown.fromColumn - 1, shown.fromRow - 1];
			const wide = shown.toColumn - fromColumn + 1;
			const long = shown.toRow - fromRow + 1;
			const fromRim = (column: number, row: number) =>
				Math.min(column, row, wide - column, long - row);
			const values = new Float64Array((wide + 1) * (long + 1));

			for (let row = 0; row <= long; row++) {
				for (let column = 0; column <= wide; column++) {
					const inside = fromRim(column, row);
					values[row * (wide + 1) + column] =
						inside > 1 ? heightAt(fromColumn + column, fromRow + row) : inside === 1 ? 2 : -1;
				}
			}

			const grid = {
				columns: wide,
				rows: long,
				values,
				at: (column: number, row: number) => placeOf(fromColumn + column, fromRow + row),
			};

			return contourLines(grid, level).flatMap(({ spots, sides }) => {
				const few = spots.flatMap((spot, i) => {
					const { column, row, isAcross } = gridSideAt(sides[i], wide);
					const isAtRim =
						Math.min(
							fromRim(column, row),
							fromRim(column + (isAcross ? 1 : 0), row + (isAcross ? 0 : 1)),
						) <= 1;

					return isAtRim || kept.has(nameOf(isAcross, fromColumn + column, fromRow + row))
						? [{ spot, isAtRim }]
						: [];
				});
				// Nothing is left out along the rim, so two there can all but coincide.
				const apart = few.filter(({ spot, isAtRim }, i) => {
					const before = few[(i || few.length) - 1];

					return (
						!isAtRim ||
						(isApart(spot, few[(i + 1) % few.length].spot) &&
							(before.isAtRim || isApart(spot, before.spot)))
					);
				});

				return apart.length >= 3 ? [apart.map(({ spot }) => spot)] : [];
			});
		},
	};
};
