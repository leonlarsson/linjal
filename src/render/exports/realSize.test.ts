import { describe, expect, it } from "vitest";

import { fitsInCanvas } from "./canvasLimits";
import { inchesOf, lengthOf, mostDotsPerInchOf, startingSizeOf } from "./realSize";

describe("a real size", () => {
	it("is the same length in every unit", () => {
		const size = { ...startingSizeOf({ width: 960 }), inches: 10 };
		expect(lengthOf({ ...size, unit: "in" })).toBe(10);
		expect(lengthOf({ ...size, unit: "cm" })).toBe(25.4);
		expect(lengthOf({ ...size, unit: "mm" })).toBe(254);
		expect(inchesOf(254, "mm")).toBeCloseTo(10);
		expect(inchesOf(25.4, "cm")).toBeCloseTo(10);
	});

	it("starts as wide as the drawing is on a screen", () => {
		expect(startingSizeOf({ width: 960 }).inches).toBe(10);
	});

	it.each([
		[1600, 900, 40],
		[900, 1600, 40],
		[1000, 1000, 80],
		[4000, 100, 30],
	])("takes as many dots as a browser can draw: %i × %i, %i in wide", (width, height, inches) => {
		const most = mostDotsPerInchOf({ width, height }, inches);
		const fits = (dots: number) =>
			fitsInCanvas(Math.round(inches * dots), Math.round((inches * dots * height) / width));
		expect(fits(most)).toBe(true);
		expect(fits(most + 2)).toBe(false);
	});
});
