import { describe, expect, it } from "vitest";

import { lookedBack, trailLength } from "./gradientTrails";

describe("a trail at rest", () => {
	it("weighs what's past as one that was drawn picture by picture does", () => {
		const length = trailLength(0.7);
		const backs = Array.from({ length: 1000 }, (_, look) => lookedBack(look, length));

		for (const by of [0.5, 1, 2]) {
			const near = backs.filter((back) => back < length * by).length / backs.length;
			expect(near).toBeCloseTo(1 - Math.exp(-by), 1);
		}

		expect(Math.min(...backs)).toBeGreaterThanOrEqual(0);
		expect(Math.max(...backs)).toBeLessThan(1);
	});
});
