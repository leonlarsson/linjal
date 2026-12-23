import { describe, expect, it } from "vitest";

import { FIRST_PATTERNS, firstPattern, firstPatternOf } from "./firstPatterns";

describe("the patterns a first visit can open with", () => {
	it("are each of the kind they were picked as, and no two the same", () => {
		const thrown = FIRST_PATTERNS.map(firstPatternOf);
		expect(thrown.map((settings) => settings.kind)).toEqual(FIRST_PATTERNS.map(({ kind }) => kind));
		expect(new Set(thrown.map((settings) => JSON.stringify(settings))).size).toBe(thrown.length);
	});

	it("are all it opens with", () => {
		const picked = FIRST_PATTERNS.map((one) => JSON.stringify(firstPatternOf(one)));
		for (let visit = 0; visit < 50; visit++) {
			expect(picked).toContain(JSON.stringify(firstPattern()));
		}
	});
});
