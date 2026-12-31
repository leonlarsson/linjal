import { describe, expect, it } from "vitest";

import { labOf } from "#/lib/color";

import { GRADIENT_PALETTES, spreadOut } from "./gradientColors";
import { rampOf, rampPixels, rampStops } from "./gradientRamp";

const chromaOf = (color: string) => {
	const [, a, b] = labOf(color);

	return Math.hypot(a, b);
};

describe("a rich blend", () => {
	it.each([
		["#1f6bff", "#ff8a00"],
		["#0a9396", "#ff5a36"],
		["#7b2cbf", "#ffe14d"],
		["#e4002b", "#00a651"],
	])("never goes gray from %s to %s, where an even one does", (one, other) => {
		const colors = spreadOut([one, other]);
		const least = (blend: "even" | "rich") =>
			Math.min(...rampStops({ colors, blend }, 33).map(chromaOf));
		expect(least("rich")).toBeGreaterThan(0.09);
		expect(least("rich")).toBeGreaterThan(least("even") * 1.5);
	});

	it("goes through every color as it is", () => {
		const colors = [
			{ id: "c1", color: "#12224f", at: 0 },
			{ id: "c2", color: "#0a9396", at: 0.4 },
			{ id: "c3", color: "#ff5a36", at: 1 },
		];
		const pixels = rampPixels({ colors, blend: "rich" });

		for (const { color, at } of colors) {
			const from = Math.round(at * 255) * 4;
			const channels = [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16));

			for (const [i, channel] of channels.entries()) {
				expect(Math.abs(pixels[from + i] - channel)).toBeLessThanOrEqual(4);
			}
		}
	});

	it("turns nothing on the way to and from gray", () => {
		const colors = spreadOut(["#ffffff", "#1f6bff", "#000000"]);

		for (const color of rampStops({ colors, blend: "rich" }, 21)) {
			const [, a, b] = labOf(color);
			expect(Math.hypot(a, b) < 0.03 || b < 0).toBe(true);
		}
	});

	it("is a ramp of real numbers whatever it's made of", () => {
		for (const { colors } of GRADIENT_PALETTES) {
			const ramp = rampOf({ colors: spreadOut(colors), blend: "rich" });
			expect(Math.min(...ramp)).toBeGreaterThanOrEqual(0);
			expect(Math.max(...ramp)).toBeLessThan(1.03);
		}
	});
});
