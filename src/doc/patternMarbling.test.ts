import { describe, expect, it } from "vitest";

import {
	dropAt,
	loopsInBox,
	marbled,
	NODE,
	type TInkStep,
	type TLoop,
} from "./patternMarblingBath";
import { DEFAULT_PATTERN, makePattern, type TPatternOptions } from "./patterns";
import { INK_TOUCHES, MARBLING_STYLES, MarblingSchema } from "./schema";

const BOX = { minX: 0, minY: 0, maxX: 640, maxY: 400 };

const optionsOf = (
	marbling: object = {},
	more: Partial<TPatternOptions> = {},
): TPatternOptions => ({
	...DEFAULT_PATTERN,
	kind: "marbling",
	variant: "stones",
	count: 60,
	size: 40,
	colors: ["#f4efe4", "#17181c", "#b8352a", "#2f6b5e"],
	box: BOX,
	marbling: MarblingSchema.parse(marbling),
	...more,
});

/** Everything drawn, without the ids that are new each time. */
const looksOf = (options: TPatternOptions) =>
	makePattern(options).shapes.map(({ name, fill, points }) => ({
		name,
		fill,
		at: points.map(({ x, y }) => [Math.round(x * 100) / 100 + 0, Math.round(y * 100) / 100 + 0]),
	}));

const circle = (x: number, y: number, r: number): TLoop => {
	const k = r * 0.5523;
	return [
		x + r,
		y,
		0,
		-k,
		0,
		k,
		x,
		y + r,
		k,
		0,
		-k,
		0,
		x - r,
		y,
		0,
		k,
		0,
		-k,
		x,
		y - r,
		-k,
		0,
		k,
		0,
	];
};

/** How much is inside an outline, by the places on it. */
const areaOf = (loops: TLoop[]) =>
	loops.reduce((sum, loop) => {
		let area = 0;
		for (let i = 0; i < loop.length; i += NODE) {
			const b = (i + NODE) % loop.length;
			area += (loop[i] * loop[b + 1] - loop[b] * loop[i + 1]) / 2;
		}
		return sum + Math.abs(area);
	}, 0);

describe("the ink", () => {
	it("keeps what a drop holds, however much falls beside it", () => {
		const drop = (x: number, y: number, radius: number) =>
			({ kind: "drop", x, y, radius, ink: 1 }) as TInkStep;
		const steps = [drop(200, 200, 60), drop(260, 220, 50), drop(320, 180, 70)];
		const [first] = marbled(steps, BOX, 0.02);
		const inside = first.loop.length / NODE;
		expect(inside).toBeGreaterThan(8);
		expect(areaOf([first.loop]) / (Math.PI * 60 ** 2)).toBeGreaterThan(0.9);
		expect(areaOf([first.loop]) / (Math.PI * 60 ** 2)).toBeLessThan(1.05);
		expect(dropAt([320, 180], steps)).toBe(2);
	});

	it("is cut by the box's edge, whichever way round it runs", () => {
		const half = areaOf(loopsInBox(circle(0, 200, 80), BOX));
		expect(half).toBeGreaterThan(80 * 80 * 0.9);
		expect(half).toBeLessThan((Math.PI * 80 * 80) / 2);
		const covers = loopsInBox(circle(320, 200, 900), BOX);
		expect(areaOf(covers)).toBeCloseTo(640 * 400);
		expect(loopsInBox(circle(-200, 200, 80), BOX)).toEqual([]);
	});

	it("never floods the sheet from an edge it only touches", () => {
		// A hair of ink across the top edge, whose two sides lie in either order.
		for (const wide of [0.02, -0.02]) {
			const hair: TLoop = [
				...[300, -20, 0, 0, 0, 0],
				...[300 + wide, 30, 0, 0, 0, 0],
				...[300 - wide, 30, 0, 0, 0, 0],
			];
			expect(areaOf(loopsInBox(hair, BOX))).toBeLessThan(5);
		}
	});
});

describe("Marbling", () => {
	it.each(MARBLING_STYLES)("%s closes its loop, and moves on the way", (variant) => {
		const at = (flowShift: number) => looksOf(optionsOf({}, { variant, flowShift }));
		expect(at(1)).toEqual(at(0));
		expect(at(0.37)).not.toEqual(at(0));
	});

	it.each(MARBLING_STYLES)("%s has several inks on show, and stays in its box", (variant) => {
		for (const seed of [2, 9]) {
			const { shapes } = makePattern(optionsOf({}, { variant, seed }));
			expect(shapes.length).toBeGreaterThan(2);
			for (const { x, y } of shapes.flatMap(({ points }) => points)) {
				expect(x > -0.6 && x < 640.6 && y > -0.6 && y < 400.6).toBe(true);
			}
		}
	});

	it("is the same on both sides of a fold", () => {
		const { shapes } = makePattern(optionsOf({ mirror: "sides" }));
		const sums = [0, 0];
		for (const { points } of shapes.slice(1)) {
			for (const { x } of points) {
				sums[x < 320 ? 0 : 1] += Math.abs(x - 320);
			}
		}
		expect(sums[0] / sums[1]).toBeCloseTo(1, 1);
	});

	it.each(INK_TOUCHES)("a %s by hand changes the ink", (kind) => {
		const touched = optionsOf({ touches: [{ id: "t1", kind, x: 0.4, y: 0.5, size: 0.4 }] });
		expect(looksOf(touched)).not.toEqual(looksOf(optionsOf()));
	});
});
