import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { contrastOf } from "#/lib/color";

import { TOP_WIDTHS, topOfKind } from "./pageFiles";
import { START_SETS } from "./startPatterns";

describe("the start page's sets of patterns", () => {
	it.each(START_SETS)("$id has its pictures, and words that can be read", (set) => {
		const { kinds, ground, ink, paper, paperInk } = set;
		expect(new Set(kinds).size).toBe(4);

		for (const kind of kinds) {
			for (const width of TOP_WIDTHS) {
				const file = new URL(`../../../public${topOfKind(kind, width)}`, import.meta.url).pathname;
				expect(existsSync(file), file).toBe(true);
			}
		}

		expect(contrastOf(ground, ink)).toBeGreaterThan(7);
		expect(contrastOf(paper, paperInk)).toBeGreaterThan(7);
	});
});
