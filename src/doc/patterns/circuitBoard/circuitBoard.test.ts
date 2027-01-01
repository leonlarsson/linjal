import { describe, expect, it } from "vitest";

import { CIRCUIT_STYLES, CircuitBoardSchema } from "#/doc/patterns/circuitBoard/circuitSchema";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { makePattern } from "#/doc/patterns/makePattern";
import type { TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { LATTICES, partOfLine, roundedLine } from "../shared/lattice";

import { routesOf } from "./circuitRoutes";

const optionsOf = (circuitBoard: object, more: Partial<TPattern> = {}): TPattern => ({
	...DEFAULT_PATTERN,
	kind: "circuitBoard",
	variant: "board",
	size: 16,
	count: 2,
	colors: ["#07261f", "#1f8f6b", "#f2c45a", "#0c0d10"],
	box: { minX: 0, minY: 0, maxX: 480, maxY: 300 },
	circuitBoard: CircuitBoardSchema.parse(circuitBoard),
	...more,
});

/** Everything drawn, without the ids that are new each time. */
const looksOf = (options: TPattern) =>
	makePattern(options).shapes.map(({ name, points }) => ({
		name,
		at: points.map(({ x, y }) => [Math.round(x * 100) / 100 + 0, Math.round(y * 100) / 100 + 0]),
	}));

describe("the traces of a circuit board", () => {
	it.each(["eighths", "square", "hex"] as const)("never touch each other, going %s", (name) => {
		const { routes } = routesOf({
			lattice: LATTICES[name],
			columns: 60,
			rows: 40,
			isFree: (column, row) => column < 20 || column > 30 || row < 10 || row > 20,
			starts: [{ column: 31, row: 15, heading: 0, owner: 0 }],
			fullness: 1,
			longest: 40,
			straightness: 0.4,
			togetherness: 0.7,
			windings: 0.2,
			pullAt: null,
			seed: 5,
		});
		const taken = new Set<string>();
		const slants = new Map<string, number>();

		for (const { places } of routes) {
			places.forEach(([c, r], i) => {
				expect(taken.has(`${c} ${r}`)).toBe(false);
				taken.add(`${c} ${r}`);
				const before = places[i - 1];

				if (name === "eighths" && before && before[0] !== c && before[1] !== r) {
					// Two slants across one square would cross.
					const square = `${Math.min(before[0], c)} ${Math.min(before[1], r)}`;
					const slant = c - before[0] === r - before[1] ? 1 : 2;
					expect(slants.get(square) ?? slant).toBe(slant);
					slants.set(square, slant);
				}
			});
		}

		expect(taken.size).toBeGreaterThan(900);
	});

	it("are cut to a length, and keep their ends when they're rounded", () => {
		const line: TVec[] = [
			[0, 0],
			[10, 0],
			[10, 10],
		];
		expect(partOfLine(line, 5, 15)).toEqual([
			[5, 0],
			[10, 0],
			[10, 5],
		]);
		expect(partOfLine(line, 30, 40)).toEqual([]);
		const round = roundedLine(line, 4);
		expect([round[0], round[round.length - 1]]).toEqual([line[0], line[2]]);
	});
});

describe("Circuit board", () => {
	it.each(CIRCUIT_STYLES)("%s closes its loop, and moves on the way", (variant) => {
		const at = (flowShift: number) =>
			looksOf(optionsOf({ lightShare: 0.6, melt: 0.2 }, { variant, flowShift }));
		expect(at(1)).toEqual(at(0));
		expect(at(0.37)).not.toEqual(at(0));
	});

	it.each([{ mirror: "four" }, { chipDetail: 1 }, { relief: 1, traceStyle: "hollow" }])(
		"keeps the same shapes through its loop with %o",
		(own) => {
			const names = (flowShift: number) =>
				looksOf(optionsOf({ lightShare: 0.6, ...own }, { flowShift })).map(({ name }) => name);

			for (const flowShift of [0.2, 0.5, 0.9]) {
				expect(names(flowShift)).toEqual(names(0));
			}
		},
	);

	it("lets no trace into what's put on it", () => {
		const part = { id: "c1", kind: "hole", x: 0.5, y: 0.5, size: 0.4 };
		const lines = looksOf(
			optionsOf({ parts: [part], lightShare: 0, partShare: 0 }, { variant: "traces" }),
		).filter(({ name }) => name === "Lines");

		for (const { at } of lines) {
			for (const [x, y] of at) {
				expect(Math.hypot(x - 240, y - 150)).toBeGreaterThan(59);
			}
		}
	});
});
