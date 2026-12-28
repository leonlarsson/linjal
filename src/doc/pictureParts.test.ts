import { describe, expect, it } from "vitest";

import {
	areAllFilled,
	changeBetween,
	changedShareOf,
	isLaidAlike,
	isOnlyNudged,
	isTold,
	looksLikeMore,
	readPicture,
} from "./pictureParts";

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

describe("whether two pictures are laid out alike", () => {
	const discAt = (middle: number, ink: TColor) =>
		pictureOf((x, y) => (Math.hypot(x - middle, y - 30) < 20 ? ink : BLACK));

	it("goes by where their large things lie, not by how they're drawn", () => {
		expect(isLaidAlike(discAt(40, WHITE), discAt(40, [200, 200, 200]))).toBe(true);
		expect(isLaidAlike(discAt(40, WHITE), discAt(40, [90, 20, 10]))).toBe(true);
		expect(isLaidAlike(discAt(40, WHITE), discAt(90, WHITE))).toBe(false);
	});

	it("knows a pattern with a gap in it", () => {
		expect(areAllFilled([checksOf(4), checksOf(20), checksOf(10)])).toBe(true);
		expect(areAllFilled([checksOf(4), pictureOf(() => WHITE), checksOf(10)])).toBe(false);
	});

	it("finds nothing to go by in one that's even all over", () => {
		expect(
			isLaidAlike(
				pictureOf(() => WHITE),
				pictureOf(() => WHITE),
			),
		).toBe(false);
	});
});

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

	it("keeps near a place it's given, unless somewhere else is plainly more like the whole", () => {
		const window = { width: 0.25, height: 0.25 };
		const even = readPicture(checksOf(4));
		expect(even.partLike(window, false, [0, 1]).at).toEqual([0, 1]);
		const spot = readPicture(pictureOf((x, y) => (x >= 90 && y < 15 ? WHITE : BLACK)));
		const { part } = spot.partLike(window, true, [0, 1]);
		// The spot is in it, three quarters of the way across and at the very top.
		expect(part.x + part.width).toBeGreaterThan(0.75);
		expect(part.y).toBeLessThan(0.25);
	});
});

describe("changedShareOf", () => {
	it("says how much of a picture became another color, and lets a shade pass", () => {
		const half = pictureOf((x) => (x < WIDTH / 2 ? WHITE : BLACK));
		const shaded = pictureOf(() => [20, 20, 20]);
		const black = pictureOf(() => BLACK);
		expect(changedShareOf(black, half)).toBe(0.5);
		expect(changedShareOf(black, shaded)).toBe(0);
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

describe("whether a slider's values can be told by pictures of them", () => {
	const linesOf = (apart: number, from: number, color: TColor) =>
		pictureOf((x) => (x % apart === from ? color : BLACK));

	it("goes by how much of what's there has changed, however faint it is", () => {
		const faint: TColor = [24, 24, 24];
		expect(changeBetween(linesOf(10, 0, WHITE), linesOf(10, 0, WHITE))).toBe(0);
		expect(changeBetween(linesOf(10, 0, faint), linesOf(10, 5, faint))).toBeCloseTo(
			changeBetween(linesOf(10, 0, WHITE), linesOf(10, 5, WHITE)),
			1,
		);
		expect(isTold([checksOf(4), checksOf(4), checksOf(4)])).toBe(false);
		expect(isTold([checksOf(4), checksOf(4), checksOf(12)])).toBe(true);
		// Two flat colors have nothing in them to tell anything by.
		expect(isTold([pictureOf(() => BLACK), pictureOf(() => BLACK)])).toBe(false);
	});

	/** Squares `side` large, one in every `apart` pixels each way. */
	const squaresOf = (side: number, apart: number) =>
		pictureOf((x, y) => (x % apart < side && y % apart < side ? WHITE : BLACK));

	it("refuses a size that seems to shrink, and a count that seems to drop", () => {
		const growing = [2, 4, 6, 8].map((side) => squaresOf(side, 20));
		const more = [40, 30, 20, 12].map((apart) => squaresOf(4, apart));
		expect(looksLikeMore(growing, "size")).toBe(true);
		expect(looksLikeMore([...growing, squaresOf(3, 20)], "size")).toBe(false);
		expect(looksLikeMore(more, "count")).toBe(true);
		expect(looksLikeMore([...more, squaresOf(4, 40)], "count")).toBe(false);
	});

	it("takes larger marks for larger, though there are fewer of them", () => {
		expect(looksLikeMore([squaresOf(4, 12), squaresOf(8, 40)], "size")).toBe(true);
	});
});
