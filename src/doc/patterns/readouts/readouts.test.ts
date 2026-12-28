import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { makePattern } from "#/doc/patterns/makePattern";
import { READOUT_INSTRUMENTS, ReadoutsSchema } from "#/doc/patterns/readouts/readoutSchema";

import type { TPattern } from "../patternSchema";

import { INSTRUMENTS } from "./instruments";
import { readoutCardsIn } from "./readouts";

const BOX = { minX: 0, minY: 0, maxX: 960, maxY: 540 };

const optionsOf = (readouts: object = {}, more: Partial<TPattern> = {}): TPattern => ({
	...DEFAULT_PATTERN,
	kind: "readouts",
	variant: "single",
	count: 6,
	colors: ["#efede6", "#1c1c1a", "#e4472b", "#2456e0"],
	box: BOX,
	readouts: ReadoutsSchema.parse(readouts),
	...more,
});

/** Everything drawn, without the ids that are new each time. */
const looksOf = (options: TPattern) =>
	makePattern(options).shapes.map(({ id: _id, groupId: _groupId, points, edges, ...shape }) => ({
		...shape,
		surfaces: Object.values(shape.surfaces),
		at: points.map(({ x, y }) => [x, y]),
		edges: edges.length,
	}));

const namesOf = (options: TPattern) => makePattern(options).shapes.map(({ name }) => name);

describe("Readouts", () => {
	it.each(READOUT_INSTRUMENTS)("%s comes back where it started, and moves on the way", (one) => {
		const at = (flowShift: number) => looksOf(optionsOf({ instrument: one }, { flowShift }));
		expect(at(1)).toEqual(at(0));
		expect(at(0.37)).not.toEqual(at(0));
	});

	it.each(READOUT_INSTRUMENTS)("%s has the same shapes all through its loop", (one) => {
		const at = (flowShift: number) => namesOf(optionsOf({ instrument: one }, { flowShift }));
		const still = at(0);

		for (let i = 1; i < 24; i++) {
			expect(at(i / 24)).toEqual(still);
		}
	});

	it.each(READOUT_INSTRUMENTS)("%s stays inside its room, and says what's true of it", (one) => {
		const { shapes } = makePattern(optionsOf({ instrument: one, captions: 0 }));

		for (const { points } of shapes) {
			for (const { x, y } of points) {
				expect(x).toBeGreaterThanOrEqual(-0.5);
				expect(x).toBeLessThanOrEqual(960.5);
				expect(y).toBeGreaterThanOrEqual(-0.5);
				expect(y).toBeLessThanOrEqual(540.5);
			}
		}

		expect(INSTRUMENTS[one].title.length).toBeLessThanOrEqual(14);
	});

	it("lays as many cards out as asked, over the whole picture, and none on another", () => {
		for (const variant of ["sheet", "strip", "board"]) {
			for (const count of [2, 5, 8, 13]) {
				const cards = readoutCardsIn(optionsOf({}, { variant, count }));
				expect(cards).toHaveLength(count);
				const area = cards.reduce((sum, { width, height }) => sum + width * height, 0);
				expect(area).toBeCloseTo(1, 2);
			}
		}
	});

	it("shows every instrument once before one comes up twice", () => {
		const cards = readoutCardsIn(optionsOf({}, { variant: "sheet", count: 24 }));
		expect(new Set(cards.map(({ instrument }) => instrument)).size).toBe(24);
	});

	it("draws the same when the cards it dealt are taken over", () => {
		const cards = readoutCardsIn(optionsOf({}, { variant: "board" }));
		const dealt = looksOf(optionsOf({ gap: 0 }, { variant: "board" }));
		expect(looksOf(optionsOf({ gap: 0, dealsCards: false, cards }, { variant: "board" }))).toEqual(
			dealt,
		);
	});
});
