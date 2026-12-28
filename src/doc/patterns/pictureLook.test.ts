import { describe, expect, it } from "vitest";

import { lookDistance, lookOfPixels, richnessOf } from "./pictureLook";

const [WIDTH, HEIGHT] = [96, 54];

type TColor = [number, number, number];

/** A render with `colorAt` in each pixel. */
const look = (colorAt: (x: number, y: number) => TColor) => {
	const pixels = new Uint8ClampedArray(WIDTH * HEIGHT * 4);

	for (let y = 0; y < HEIGHT; y++) {
		for (let x = 0; x < WIDTH; x++) {
			pixels.set([...colorAt(x, y), 255], (y * WIDTH + x) * 4);
		}
	}

	return lookOfPixels(pixels, WIDTH, HEIGHT);
};

const DARK: TColor = [20, 20, 40];
const CREAM: TColor = [245, 235, 210];
const RED: TColor = [210, 50, 40];

const checks = (size: number, one: TColor, other: TColor, by = 0) =>
	look((x, y) => ((Math.floor((x + by) / size) + Math.floor(y / size)) % 2 === 0 ? one : other));

describe("how alike two pictures look", () => {
	it("is nothing for the same picture, and the same both ways", () => {
		const [one, other] = [checks(8, DARK, CREAM), checks(8, DARK, RED)];
		expect(lookDistance(one, one)).toBe(0);
		expect(lookDistance(one, other)).toBeCloseTo(lookDistance(other, one), 6);
	});

	it("goes by color, by where things lie and by how fine they are", () => {
		const one = checks(12, DARK, CREAM);
		expect(lookDistance(one, checks(12, DARK, RED))).toBeGreaterThan(0.3);
		expect(lookDistance(one, checks(3, DARK, CREAM))).toBeGreaterThan(0.3);
		expect(
			lookDistance(
				look((x) => (x < WIDTH / 2 ? DARK : CREAM)),
				look((x) => (x < WIDTH / 2 ? CREAM : DARK)),
			),
		).toBeGreaterThan(0.6);
	});

	it("takes a fine texture moved along for the same texture", () => {
		const one = checks(2, DARK, CREAM);
		expect(lookDistance(one, checks(2, DARK, CREAM, 1))).toBeLessThan(0.1);
	});

	it("grows with the change", () => {
		const one = checks(12, DARK, CREAM);
		const near = lookDistance(one, checks(12, DARK, [235, 220, 190]));
		const far = lookDistance(one, checks(12, DARK, [150, 60, 200]));
		expect(near).toBeGreaterThan(0);
		expect(far).toBeGreaterThan(near * 2);
	});
});

describe("how much there is to see", () => {
	it("is nothing in one flat color, and little in a speck on it", () => {
		expect(richnessOf(look(() => DARK))).toBeLessThan(0.01);
		expect(richnessOf(look((x, y) => (x < 3 && y < 3 ? CREAM : DARK)))).toBeLessThan(0.2);
	});

	it("is all of it in a picture full of strong colors", () => {
		expect(richnessOf(checks(8, DARK, CREAM))).toBeGreaterThan(0.95);
	});

	it("reads how light it is", () => {
		expect(look(() => CREAM).light).toBeGreaterThan(look(() => DARK).light + 0.5);
	});
});
