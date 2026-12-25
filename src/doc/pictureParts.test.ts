import { describe, expect, it } from "vitest";

import { isOnlyNudged, readPicture } from "./pictureParts";

type TColor = [number, number, number];

const BLACK: TColor = [0, 0, 0];
const WHITE: TColor = [255, 255, 255];
const [WIDTH, HEIGHT] = [120, 60];

const pictureOf = (colorAt: (x: number, y: number) => TColor) => ({
	data: Uint8ClampedArray.from(
		Array.from({ length: WIDTH * HEIGHT }, (_, i) => [
			...colorAt(i % WIDTH, Math.floor(i / WIDTH)),
			255,
		]).flat(),
	),
	width: WIDTH,
	height: HEIGHT,
});

const checksOf = (size: number) =>
	pictureOf((x, y) => ((Math.floor(x / size) + Math.floor(y / size)) % 2 ? WHITE : BLACK));

describe("which part of a picture stands for it", () => {
	it("knows what is lost once it's made smaller", () => {
		const [fine, coarse] = [readPicture(checksOf(2)), readPicture(checksOf(20))];
		expect(fine.keptWhenSmaller(1)).toBe(1);
		expect(fine.keptWhenSmaller(4)).toBeLessThan(0.05);
		expect(coarse.keptWhenSmaller(4)).toBeGreaterThan(0.9);
		// One flat color has nothing to lose.
		expect(readPicture(pictureOf(() => WHITE)).keptWhenSmaller(4)).toBe(1);
	});

	it("finds the few marks on an all but bare picture", () => {
		const spot = readPicture(pictureOf((x, y) => (x >= 95 && y < 12 ? WHITE : BLACK)));
		const { part, covered } = spot.partLike({ width: 0.25, height: 0.25 }, true);
		expect(part.x).toBeGreaterThan(0.6);
		expect(part.y).toBeLessThan(0.2);
		// The whole has a twentieth of it.
		expect(covered).toBeGreaterThan(0.05);
	});

	it("takes a part as full as the whole, and no fuller, where it stands for how full it is", () => {
		// Checks on the left half, bare on the right: half as full as the checks, all in all.
		const half = readPicture(
			pictureOf((x, y) => (x < 60 && (Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? WHITE : BLACK)),
		);
		const { covered } = half.partLike({ width: 0.25, height: 0.5 }, false);
		expect(covered).toBeGreaterThan(0.15);
		expect(covered).toBeLessThan(0.35);
	});
});

describe("isOnlyNudged", () => {
	const settings = { kind: "bubbles", seed: 3, size: 40, suns: [{ id: "a", x: 0.5 }], angle: null };

	it("tells a dragged amount from another pattern", () => {
		expect(isOnlyNudged(settings, { ...settings, size: 80 })).toBe(true);
		expect(isOnlyNudged(settings, { ...settings, suns: [{ id: "a", x: 0.7 }] })).toBe(true);
		for (const other of [
			{ seed: 4 },
			{ kind: "dots" },
			{ suns: [] },
			{ suns: [{ id: "b", x: 0.5 }] },
			{ angle: 20 },
		]) {
			expect(isOnlyNudged(settings, { ...settings, ...other })).toBe(false);
		}
	});
});
