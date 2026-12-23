import { describe, expect, it } from "vitest";

import { colorOfLab, labOf, mostChromaAt } from "./color";

describe("colors in OKLab", () => {
	it("come back as they went in", () => {
		for (const color of ["#000000", "#ffffff", "#3681f3", "#f9b721", "#2e2a26", "#e638d3"]) {
			expect(colorOfLab(labOf(color))).toBe(color);
		}
	});

	it("are as light as they look, and gray has no hue", () => {
		expect(labOf("#ffffff")[0]).toBeCloseTo(1, 3);
		expect(labOf("#000000")[0]).toBeCloseTo(0, 3);
		const [, A, B] = labOf("#808080");
		expect(Math.hypot(A, B)).toBeLessThan(0.001);
	});

	it("keep their hue and lightness when they're too strong to show, and only get weaker", () => {
		const hue = 2.5;
		const strong = colorOfLab([0.6, Math.cos(hue) * 0.4, Math.sin(hue) * 0.4]);
		const [L, A, B] = labOf(strong);
		expect(L).toBeCloseTo(0.6, 1);
		expect(Math.atan2(B, A)).toBeCloseTo(hue, 1);
		expect(Math.hypot(A, B)).toBeLessThanOrEqual(mostChromaAt(0.6, hue) + 0.005);
	});

	it("can be strong in the middle and not at all in black or white", () => {
		expect(mostChromaAt(0.6, 0.5)).toBeGreaterThan(0.15);
		expect(colorOfLab([0, 0.3, 0.1])).toBe("#000000");
		expect(colorOfLab([1, 0.3, 0.1])).toBe("#ffffff");
	});

	it("carry an alpha", () => {
		expect(colorOfLab(labOf("#ff0000"), 0.5)).toMatch(/^#ff0000(80|7f)$/);
	});
});
