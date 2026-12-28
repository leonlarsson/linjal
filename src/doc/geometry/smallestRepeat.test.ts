import { describe, expect, it } from "vitest";

import type { TVec } from "#/lib/math";

import type { IRun } from "./pathRuns";
import { cutToBox, type IRepeatPart, smallestRepeat } from "./smallestRepeat";

const outline = (spots: TVec[]): IRun => ({
	isClosed: true,
	sides: spots.map((from, i) => ({ from, to: spots[(i + 1) % spots.length], handles: null })),
});

const square = (x: number, y: number, side: number) =>
	outline([
		[x, y],
		[x + side, y],
		[x + side, y + side],
		[x, y + side],
	]);

const areas = (runs: IRun[], look = "red"): IRepeatPart => ({
	look,
	runs,
	isArea: true,
	reach: 0,
	isDashed: false,
});

/** Every second square of a board, so many across and down. */
const board = (columns: number, rows: number, side: number) =>
	areas(
		Array.from({ length: columns * rows }, (_, i) => [i % columns, Math.floor(i / columns)])
			.filter(([column, row]) => (column + row) % 2 === 0)
			.map(([column, row]) => square(column * side, row * side, side)),
	);

describe("smallestRepeat", () => {
	it("finds the part of a board that makes the whole of it", () => {
		expect(smallestRepeat([board(8, 6, 20)], 160, 120)).toEqual([40, 40]);
	});

	it("keeps a tile whose parts all differ", () => {
		const odd = board(8, 6, 20);
		odd.runs.push(square(25, 5, 9));
		expect(smallestRepeat([odd], 160, 120)).toEqual([160, 120]);
	});

	it("goes by every look at once", () => {
		const dots = areas([0, 1].map((i) => square(5, 5 + i * 60, 8)));
		expect(smallestRepeat([board(8, 6, 20), dots], 160, 120)).toEqual([160, 120]);
		const inEach = areas(
			[0, 1, 2, 3, 4, 5, 6, 7].map((i) => square((i % 4) * 40 + 25, 5 + Math.floor(i / 4) * 60, 8)),
		);
		expect(smallestRepeat([board(8, 6, 20), inEach], 160, 120)).toEqual([40, 120]);
	});

	it("takes rows that lie over one another, as long as they lie the same way", () => {
		// Each row reaches down into the next, which is drawn over it.
		const rows = [-1, 0, 1, 2, 3].map((row) => areas([square(3, row * 20, 30)]));
		expect(smallestRepeat(rows, 40, 80)).toEqual([40, 20]);
		const inTurn = rows.map((part, i) => ({ ...part, look: i % 2 === 0 ? "red" : "blue" }));
		expect(smallestRepeat(inTurn, 40, 80)).toEqual([40, 40]);
	});

	it("takes whole px only, which a browser lays without a line between", () => {
		expect(smallestRepeat([board(6, 6, 12.5)], 75, 75)).toEqual([25, 25]);
		expect(smallestRepeat([board(6, 6, 12.25)], 73.5, 73.5)).toEqual([73.5, 73.5]);
	});
});

describe("cutToBox", () => {
	it("cuts an outline off at a box's sides", () => {
		const box = { minX: 0, minY: 0, maxX: 10, maxY: 10 };
		expect(cutToBox(square(5, 5, 10), box)).toHaveLength(4);
		expect(cutToBox(square(20, 5, 10), box)).toEqual([]);
	});
});
