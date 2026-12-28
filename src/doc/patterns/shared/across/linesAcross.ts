import { makeEdge, makePoint } from "#/doc/makers";
import { type TEdge, type TPoint } from "#/doc/schema/shape";
import { boundsOf, dot, type TVec } from "#/lib/math";

import { backOf } from "../outlines";
import { gridCell, type IFittedGrid, type IWrap, waysToShown } from "../wrap";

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

const LOOKS = [
	[0.1834346424956498, 0.362683783378362],
	[0.525532409916329, 0.3137066458778873],
	[0.7966664774136267, 0.2223810344533745],
	[0.9602898564975363, 0.1012285362903763],
].flatMap(([at, weight]) => [
	[(1 - at) / 2, weight / 2],
	[(1 + at) / 2, weight / 2],
]);

/** How long a line's side is, far closer than `curveLength()` needs to be. */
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

/** A line wherever it shows. */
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

/** Lines that go from cell to cell of a grid. */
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
