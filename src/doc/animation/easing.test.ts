import { describe, expect, it } from "vitest";

import { curveOfEase, ease, easeAlongCurve } from "./easing";

describe("custom easing curves", () => {
	it("start at nothing, end at everything, and a straight one is linear", () => {
		expect(easeAlongCurve([0.3, 0.8, 0.6, 0.1], 0)).toBe(0);
		expect(easeAlongCurve([0.3, 0.8, 0.6, 0.1], 1)).toBe(1);

		for (const t of [0.1, 0.37, 0.5, 0.9]) {
			expect(easeAlongCurve([0, 0, 1, 1], t)).toBeCloseTo(t, 4);
			expect(easeAlongCurve([0.25, 0.25, 0.75, 0.75], t)).toBeCloseTo(t, 4);
		}
	});

	it("go past the ends when a handle does", () => {
		expect(easeAlongCurve([0.34, 1.56, 0.64, 1], 0.5)).toBeGreaterThan(1);
		expect(easeAlongCurve([0.8, -0.5, 0.35, 1], 0.3)).toBeLessThan(0);
	});

	it("start close to the named ease they're made from", () => {
		for (const kind of ["easeIn", "easeOut", "easeInOut"] as const) {
			const curve = curveOfEase(kind);

			for (const t of [0.2, 0.5, 0.8]) {
				expect(Math.abs(ease("custom", t, curve) - ease(kind, t))).toBeLessThan(0.03);
			}
		}
	});
});
