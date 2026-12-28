import { describe, expect, it, vi } from "vitest";

import { FIRST_PATTERNS, firstPattern, firstPatternOf } from "./firstPatterns";

describe("the patterns a first visit can open with", () => {
	it("are all it opens with, from the first to the last", () => {
		const random = vi.spyOn(Math, "random");

		for (const [drawn, one] of [
			[0, FIRST_PATTERNS[0]],
			[1 - Number.EPSILON, FIRST_PATTERNS[FIRST_PATTERNS.length - 1]],
		] as const) {
			random.mockReturnValue(drawn);
			expect(firstPattern()).toEqual(firstPatternOf(one));
		}

		random.mockRestore();
	});
});
