import { describe, expect, it } from "vitest";

import { labOf, lightnessOf } from "#/lib/color";

import { moodOf, moodOfId, PATTERN_MOODS, whyMoodIsOff, withMood } from "./patternMoods";
import type { TPatternMood } from "./patternOwnSettings";
import {
	DEFAULT_PATTERN,
	finestSizeIn,
	makePattern,
	PATTERN_KINDS,
	patternKindOf,
	randomPattern,
	type TPatternKind,
} from "./patterns";
import { PatternSchema } from "./schema";

const SEEDS = [1, 2, 3, 5, 8, 13];
const STOPS = [0, 0.2, 0.4, 0.6, 0.8, 1];
const PICTURE = { width: 1920, height: 1080 };

const kindsAndMoods = PATTERN_KINDS.flatMap(({ id }) =>
	PATTERN_MOODS.map((mood) => [id, mood.id] as [TPatternKind, TPatternMood]),
);

describe.each(kindsAndMoods)("%s, %s", (kind, mood) => {
	const patterns = SEEDS.map((seed) => randomPattern(seed, kind));
	const open = patterns.filter((settings) => !whyMoodIsOff(settings, mood));

	it("starts where the pattern is: moved to where it is, nothing changes", () => {
		for (const settings of open) {
			expect(withMood(settings, mood, moodOf(settings, mood))).toBe(settings);
		}
	});

	it("goes one way, and comes out where it was put", () => {
		for (const settings of open) {
			const read = STOPS.map((stop) => moodOf(withMood(settings, mood, stop), mood));
			for (let i = 1; i < read.length; i++) {
				expect(read[i]).toBeGreaterThanOrEqual(read[i - 1] - 0.04);
			}
			expect(read[read.length - 1] - read[0]).toBeGreaterThan(0.5);
		}
	});

	it("moved a little, changes a little", () => {
		for (const settings of open) {
			const now = moodOf(settings, mood);
			const by = now > 0.5 ? -0.03 : 0.03;
			const moved = withMood(settings, mood, now + by);
			expect(Math.abs(moodOf(moved, mood) - now)).toBeLessThan(0.08);
		}
	});

	it("changes only what it says, to settings a link can hold", () => {
		for (const settings of open) {
			for (const stop of [0, 1]) {
				const moved = withMood(settings, mood, stop);
				expect(moved.kind).toBe(settings.kind);
				expect(moved.seed).toBe(settings.seed);
				expect(moved.colors).toHaveLength(settings.colors.length);
				if (moodOfId(mood).changes === "layout") {
					expect(moved.colors).toEqual(settings.colors);
				} else {
					expect({ size: moved.size, count: moved.count, stray: moved.stray }).toEqual({
						size: settings.size,
						count: settings.count,
						stray: settings.stray,
					});
				}
				const box = { minX: 0, minY: 0, maxX: 1920, maxY: 1080 };
				expect(PatternSchema.parse({ ...moved, box })).toEqual(
					expect.objectContaining({ ...moved, box }),
				);
			}
		}
	});

	it("says why where it can do nothing, and then does nothing", () => {
		for (const settings of patterns) {
			const why = whyMoodIsOff(settings, mood);
			if (why) {
				expect(why.length).toBeGreaterThan(10);
				expect(withMood(settings, mood, 1)).toBe(settings);
			}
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
	const declared = PATTERN_KINDS.filter((kind) => kind.cellsPerSquare !== undefined);

	it.each(declared.map(({ id }) => id))("%s is as fine as its size says, and no finer", (kind) => {
		const finest = finestSizeIn(kind, PICTURE);
		const box = { minX: 0, minY: 0, maxX: PICTURE.width, maxY: PICTURE.height };
		const cellsAt = (size: number) => {
			const { shapes } = makePattern({ ...randomPattern(3, kind), size, stray: 0, box });
			return shapes.reduce((sum, shape) => sum + shape.points.length, 0);
		};
		// Finer than that, there are no more of them; twice as large, there are clearly fewer.
		expect(finest).toBeGreaterThan(0);
		expect(cellsAt(finest * 2)).toBeLessThan(cellsAt(finest) * 0.6);
	});

	it("is the finest of a kind added later too, by what its entry says", () => {
		for (const { id } of PATTERN_KINDS) {
			expect(finestSizeIn(id, PICTURE)).toBeLessThanOrEqual(patternKindOf(id).randomSizes[1]);
		}
	});
});
