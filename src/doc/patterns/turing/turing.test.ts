import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { makePattern } from "#/doc/patterns/makePattern";
import { TURING_DRAWN, TURING_STYLES, TuringSchema } from "#/doc/patterns/turing/turingSchema";

import type { TPattern } from "../patternSchema";

import { depthIn, levelFor, turingField } from "./turingField";

const BOX = { minX: 0, minY: 0, maxX: 480, maxY: 300 };

const optionsOf = (turing: object = {}, more: Partial<TPattern> = {}): TPattern => ({
	...DEFAULT_PATTERN,
	kind: "turing",
	variant: "maze",
	size: 14,
	colors: ["#0b2b26", "#f6e27a", "#7ccf7a", "#2f8fb0"],
	box: BOX,
	turing: TuringSchema.parse(turing),
	...more,
});

/** Everything drawn, without the ids that are new each time. */
const looksOf = (options: TPattern) =>
	makePattern(options).shapes.map(({ name, fill, points }) => ({
		name,
		fill,
		at: points.map(({ x, y }) => [Math.round(x * 100) / 100 + 0, Math.round(y * 100) / 100 + 0]),
	}));

const fieldWith = (ink: number) =>
	turingField({
		box: BOX,
		wave: 28,
		seed: 3,
		age: 1,
		inkAt: () => ink,
		sizeAt: () => 1,
		courseAt: null,
		turns: null,
		startAt: null,
	});

describe("the field behind Turing", () => {
	it("covers more of the picture the more ink there is", () => {
		const covered = [0.1, 0.3, 0.5, 0.7, 0.9].map((ink) => {
			const { values } = fieldWith(ink);

			return values.filter((value) => value > levelFor(ink)).length / values.length;
		});
		expect(covered).toEqual([...covered].sort((a, b) => a - b));
		expect(covered[0]).toBeGreaterThan(0.02);
		expect(covered[2]).toBeGreaterThan(0.4);
		expect(covered[2]).toBeLessThan(0.6);
		expect(covered[4]).toBeLessThan(0.98);
	});

	it("leaves nothing with no ink, and everything with all of it", () => {
		expect(depthIn(1, 0)).toBeLessThan(0);
		expect(depthIn(-1, 1)).toBeGreaterThan(0);
		expect(depthIn(levelFor(0.4), 0.4)).toBeCloseTo(0);
	});
});

describe("Turing", () => {
	it.each(TURING_STYLES)("%s closes its loop, and moves on the way", (variant) => {
		const at = (flowShift: number) => looksOf(optionsOf({}, { variant, flowShift }));
		expect(at(1)).toEqual(at(0));
		expect(at(0.37)).not.toEqual(at(0));
	});

	it.each(TURING_DRAWN)("keeps the same shapes through its loop, drawn as %s", (drawnAs) => {
		const names = (flowShift: number) =>
			looksOf(optionsOf({ drawnAs, inkColoring: "islands", swell: 1 }, { flowShift })).map(
				({ name }) => name,
			);
		expect(names(0.4)).toEqual(names(0));
	});

	it("keeps a piece's color while it moves", () => {
		const most = (flowShift: number) =>
			looksOf(optionsOf({ inkColoring: "islands", sway: 0.1 }, { flowShift })).map(({ at }) =>
				Math.round(at.length / 200),
			);
		expect(most(0.01)).toEqual(most(0));
	});

	it("draws nothing outside its box", () => {
		for (const { at } of looksOf(optionsOf({ sway: 3, swell: 1 }))) {
			for (const [x, y] of at) {
				expect(x >= 0 && x <= 480 && y >= 0 && y <= 300).toBe(true);
			}
		}
	});

	it("folds the picture over", () => {
		const { shapes } = makePattern(optionsOf({ mirror: "sides", swell: 0 }));
		const xs = shapes[1].points.map(({ x }) => Math.round(x));
		const [left, right] = [xs.filter((x) => x < 238), xs.filter((x) => x > 242)];
		expect(Math.abs(left.length - right.length) / left.length).toBeLessThan(0.05);
	});
});
