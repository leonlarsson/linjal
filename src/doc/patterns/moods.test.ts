import { describe, expect, it } from "vitest";

import { labOf, lightnessOf } from "#/lib/color";

import { DEFAULT_PATTERN } from "./defaults";
import { PATTERN_KINDS } from "./kinds/kinds";
import { makePattern } from "./makePattern";
import { moodOf, PATTERN_MOODS, whyMoodIsOff, withMood } from "./moods";
import { PatternSchema } from "./patternSchema";
import { randomPattern } from "./random";
import { finestSizeIn } from "./sizes";

const SEEDS = [1, 2, 3, 5, 8, 13];
const STOPS = [0, 0.2, 0.4, 0.6, 0.8, 1];
const PICTURE = { width: 1920, height: 1080 };

// Every kind has settings of its own mix for a mood to move, so all of them are asked.
const THROWN = PATTERN_KINDS.flatMap(({ id }) => [1, 5, 13].map((seed) => randomPattern(seed, id)));
const nameOf = ({ kind, seed }: (typeof THROWN)[number]) => `${kind}, seed ${seed}`;

describe.each(PATTERN_MOODS)("$id, on every kind", ({ id: mood, changes }) => {
	const open = THROWN.filter((settings) => !whyMoodIsOff(settings, mood));

	it("goes one way, and comes out where it was put", () => {
		expect(open.length).toBeGreaterThan(THROWN.length / 2);

		for (const settings of open) {
			const read = STOPS.map((stop) => moodOf(withMood(settings, mood, stop), mood));

			for (let i = 1; i < read.length; i++) {
				expect(read[i], nameOf(settings)).toBeGreaterThanOrEqual(read[i - 1] - 0.04);
			}

			expect(read[read.length - 1] - read[0], nameOf(settings)).toBeGreaterThan(0.5);
		}
	});

	it("starts where the pattern is: moved a little, changes a little", () => {
		for (const settings of open) {
			const now = moodOf(settings, mood);
			expect(withMood(settings, mood, now), nameOf(settings)).toBe(settings);
			const by = now > 0.5 ? -0.03 : 0.03;
			const moved = withMood(settings, mood, now + by);
			expect(Math.abs(moodOf(moved, mood) - now), nameOf(settings)).toBeLessThan(0.08);
		}
	});

	it("changes only what it says, to settings a link can hold", () => {
		for (const settings of open) {
			for (const stop of [0, 1]) {
				const moved = withMood(settings, mood, stop);
				expect(moved.kind).toBe(settings.kind);
				expect(moved.seed).toBe(settings.seed);
				expect(moved.colors).toHaveLength(settings.colors.length);

				if (changes === "layout") {
					expect(moved.colors, nameOf(settings)).toEqual(settings.colors);
				} else {
					expect(
						{ size: moved.size, count: moved.count, stray: moved.stray },
						nameOf(settings),
					).toEqual({ size: settings.size, count: settings.count, stray: settings.stray });
				}

				const box = { minX: 0, minY: 0, maxX: 1920, maxY: 1080 };
				expect(PatternSchema.parse({ ...moved, box }), nameOf(settings)).toEqual(
					expect.objectContaining({ ...moved, box }),
				);
			}
		}
	});

	it("does nothing where it says it can't", () => {
		for (const settings of THROWN.filter((one) => whyMoodIsOff(one, mood))) {
			expect(withMood(settings, mood, 1), nameOf(settings)).toBe(settings);
		}
	});
});

describe("what the moods do", () => {
	it("Busy makes more and smaller of it, Calm fewer and larger", () => {
		const hexagons = { ...DEFAULT_PATTERN, kind: "hexagons" as const, size: 80 };
		expect(withMood(hexagons, "busy", 1).size).toBeLessThan(40);
		expect(withMood(hexagons, "busy", 0).size).toBeGreaterThan(120);
		const bands = randomPattern(4, "waves");
		expect(withMood(bands, "busy", 1).count).toBeGreaterThan(withMood(bands, "busy", 0).count);
	});

	it("Neat lies straight and even, whatever the pattern was", () => {
		const cells = { ...DEFAULT_PATTERN, kind: "cells" as const, stray: 0.7 };
		expect(withMood(cells, "wild", 0).stray).toBe(0);
		expect(withMood(cells, "wild", 1).stray).toBe(1);
		const stripes = { ...DEFAULT_PATTERN, kind: "stripes" as const, angle: 52 };
		expect(withMood(stripes, "wild", 0).angle).toBe(45);
	});

	it("Light puts a pattern on a light ground, Dark on a dark one, its marks clear of both", () => {
		for (const seed of SEEDS) {
			const lines = randomPattern(seed, "contours");

			for (const [stop, isLight] of [
				[0, false],
				[1, true],
			] as const) {
				const { colors } = withMood({ ...lines, variant: "" }, "light", stop);
				const [ground, ...marks] = colors.map((color) => labOf(color)[0]);
				expect(ground > 0.9).toBe(isLight);
				expect(ground < 0.25).toBe(!isLight);
				expect(Math.max(...marks.map((mark) => Math.abs(mark - ground)))).toBeGreaterThan(0.25);
			}
		}
	});

	it("keeps every mark off its ground at every stop between dark and light", () => {
		for (const seed of SEEDS) {
			const lines = { ...randomPattern(seed, "truchet"), variant: "" };

			for (const stop of STOPS) {
				const moved = withMood(lines, "light", stop);

				if (moved === lines) {
					continue;
				}

				const [ground, ...marks] = moved.colors.map(lightnessOf);
				expect(Math.max(...marks.map((mark) => Math.abs(mark - ground)))).toBeGreaterThan(0.1);
			}
		}
	});

	it("takes a line color picked by hand along with the rest", () => {
		const picked = { ...DEFAULT_PATTERN, kind: "contours" as const, lineColor: "#ff3355" };
		const moved = withMood(picked, "loud", 0);
		expect(moved.lineColor).not.toBe("#ff3355");
		expect(moved.colors).toHaveLength(picked.colors.length);
	});

	it("moves the one color that shows when a light shades the cells", () => {
		const lit = { ...randomPattern(5, "cubes"), coloring: "facets" as const };
		const dark = { ...lit, colors: ["#5a2a1a", "#ffffff", "#000000"] };
		expect(moodOf(dark, "light")).toBeLessThan(0.5);
		expect(lightnessOf(withMood(dark, "light", 1).colors[0])).toBeGreaterThan(0.75);
		expect(withMood(dark, "light", 1).colors).toHaveLength(3);
	});

	it("makes every color lighter where bands fill the picture, and there's no ground to keep clear of", () => {
		const colors = ["#0a0a14", "#e020c0", "#ff9ad0", "#ffff50"];
		const meanOf = (stop: number) => {
			const bands = { ...randomPattern(12, "contours"), variant: "bands", colors };
			const lights = withMood(bands, "light", stop).colors.map(lightnessOf);

			return lights.reduce((sum, light) => sum + light, 0) / lights.length;
		};
		expect(meanOf(0)).toBeLessThan(meanOf(0.4));
		expect(meanOf(0.8)).toBeGreaterThan(meanOf(0.4));
		expect(meanOf(1)).toBeGreaterThan(meanOf(0.8));
	});

	it("is greyed with a reason where a kind draws no ground, or has nothing to be wild with", () => {
		expect(whyMoodIsOff(randomPattern(1, "bubbles"), "light")).toMatch(/page behind/);
		expect(whyMoodIsOff({ ...DEFAULT_PATTERN, colors: ["#808080"] }, "loud")).toMatch(/color/);
		const lit = { ...randomPattern(5, "cubes"), coloring: "facets" as const };
		const nearBlack = { ...lit, colors: ["#101014", "#ff3d81"] };
		expect(whyMoodIsOff(nearBlack, "loud")).toMatch(/first color alone/);
	});
});

describe("how fine a kind gets", () => {
	// Those drawn with fewer points the larger their cells; `patternGrips.test.ts` looks at every kind.
	const declared = PATTERN_KINDS.filter(
		({ id, cellsPerSquare }) => cellsPerSquare !== undefined || id === "spectrogram",
	);

	it.each(declared.map(({ id }) => id))("%s is as fine as its size says from there up", (kind) => {
		const finest = finestSizeIn(randomPattern(3, kind), PICTURE);
		const box = { minX: 0, minY: 0, maxX: PICTURE.width, maxY: PICTURE.height };
		const cellsAt = (size: number) => {
			const { shapes } = makePattern({ ...randomPattern(3, kind), size, stray: 0, box });

			return shapes.reduce((sum, shape) => sum + shape.points.length, 0);
		};
		// Twice as large, there are clearly fewer of them: it isn't still held back at its finest.
		expect(cellsAt(finest * 2)).toBeLessThan(cellsAt(finest) * 0.6);
	});
});
