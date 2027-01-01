import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { contrastOf } from "#/lib/color";

import { PATTERN_EXAMPLES } from "../examples/patternExamples";

import { ALWAYS_SHOWN, examplesToShow, POOL, SHOWN_AT_ONCE, START_COLORS } from "./startPatterns";

const named = (ids: string[]) => PATTERN_EXAMPLES.filter(({ id }) => ids.includes(id));

describe("the start page's patterns", () => {
	it("are examples there are, each once and with its picture", () => {
		const ids = [...ALWAYS_SHOWN, ...POOL];
		expect(new Set(ids).size).toBe(ids.length);
		expect(named(ids).map(({ id }) => id)).toHaveLength(ids.length);

		for (const id of ids) {
			const file = new URL(`../../ui/home/pictures/patterns/${id}.webp`, import.meta.url).pathname;
			expect(existsSync(file), file).toBe(true);
		}
	});

	it("are four of four kinds, with those always there among them", () => {
		for (let i = 0; i < 200; i++) {
			const shown = examplesToShow(named(ALWAYS_SHOWN), named(POOL));
			expect(new Set(shown.map(({ settings }) => settings.kind)).size).toBe(SHOWN_AT_ONCE);
			expect(shown).toHaveLength(SHOWN_AT_ONCE);

			for (const example of named(ALWAYS_SHOWN)) {
				expect(shown).toContain(example);
			}
		}
	});

	it("aren't those of the visit before while there are others", () => {
		const last = PATTERN_EXAMPLES.slice(0, 5).map(({ id }) => id);

		for (let i = 0; i < 50; i++) {
			const shown = examplesToShow([], PATTERN_EXAMPLES, last);
			expect(shown.filter(({ id }) => last.includes(id))).toEqual([]);
		}
	});

	it.each(START_COLORS)("$id has words that can be read", (colors) => {
		const { ground, ink, middle, middleInk, paper, paperInk } = colors;
		expect(contrastOf(ground, ink)).toBeGreaterThan(7);
		expect(contrastOf(middle, middleInk)).toBeGreaterThan(7);
		expect(contrastOf(paper, paperInk)).toBeGreaterThan(7);
	});
});
