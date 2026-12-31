import { describe, expect, it } from "vitest";

import type { TVec } from "#/lib/math";

import { LETTERS } from "./gradientLetters";
import { MOST_PLACES, ribbonPlaces } from "./gradientRibbons";
import { GradientSchema, MOST_LETTERS, MOST_RIBBONS, type TGradientRibbon } from "./gradientSchema";
import { wovenOrder } from "./gradientWeave";
import { letterSizeOf, strokesOf } from "./gradientWords";

const writing = (text: string, more: Partial<TGradientRibbon> = {}, count = 1) =>
	GradientSchema.parse({
		colors: [
			{ id: "c1", color: "#000000", at: 0 },
			{ id: "c2", color: "#ffffff", at: 1 },
		],
		ribbons: Array.from({ length: count }, (_, i) => ({
			id: `r${i}`,
			text,
			path: [
				[-1, i / 9],
				[1, i / 9],
			],
			...more,
		})),
	}).ribbons;

const extentOf = (places: TVec[], axis: 0 | 1) => {
	const all = places.map((place) => place[axis]);

	return [Math.min(...all), Math.max(...all)];
};

describe("a ribbon that writes", () => {
	it("writes a word in one go, and its dots after it", () => {
		expect(strokesOf(writing("hello"))).toHaveLength(1);
		expect(strokesOf(writing("i i"))).toHaveLength(4);
		const [word, dot] = strokesOf(writing("hi"));
		expect(extentOf(dot.path, 1)[0]).toBeGreaterThan(0.4);
		expect(word.path.length).toBeGreaterThan(dot.path.length);
	});

	it("is a plain one with nothing to write", () => {
		const [ribbon] = writing(" ");
		expect(strokesOf([ribbon])).toEqual([
			{ path: ribbon.path, isClosed: false, width: ribbon.width, isFine: false, of: 0 },
		]);
		expect(letterSizeOf(ribbon)).toBe(0);
	});

	it("is a plain one with only letters there are none of", () => {
		for (const text of ["😀", "привет", "~"]) {
			const [ribbon] = writing(text);
			expect(strokesOf([ribbon]), text).toMatchObject([{ path: ribbon.path }]);
		}

		expect(strokesOf(writing("hi 😀"))).toHaveLength(2);
	});

	it("has letters as much larger as its way is longer", () => {
		const [ribbon] = writing("hi");
		const longer = { ...ribbon, path: ribbon.path.map(([x, y]): TVec => [x * 2, y * 2]) };
		expect(letterSizeOf(longer)).toBeCloseTo(letterSizeOf(ribbon) * 2, 4);
	});

	it("knows every letter, large or small, with what stands over it", () => {
		for (const sign of Object.keys(LETTERS)) {
			const strokes = strokesOf(writing(sign));
			expect(strokes.length, sign).toBeGreaterThan(0);
			expect(
				strokes.every(({ path }) => path.length > 3 && path.flat().every(Number.isFinite)),
				sign,
			).toBe(true);
		}

		expect(strokesOf(writing("ABC"))).toEqual(strokesOf(writing("abc")));
		expect(strokesOf(writing("ö"))).toHaveLength(3);
		// An accent takes the place of the dot.
		expect(strokesOf(writing("í"))).toHaveLength(2);
		expect(strokesOf(writing("a€b"))).toEqual(strokesOf(writing("a b")));
	});

	it("stays on its way, however long the word is", () => {
		for (const text of ["o", "minimum", "m".repeat(MOST_LETTERS)]) {
			const [from, to] = extentOf(
				strokesOf(writing(text)).flatMap(({ path }) => path),
				0,
			);
			expect(from).toBeGreaterThan(-1.05);
			expect(to).toBeLessThan(1.05);
			expect(from + to).toBeCloseTo(0, 0);
		}
	});

	it("goes round with one that's closed", () => {
		const path = Array.from({ length: 24 }, (_, i): TVec => {
			const angle = (-i / 12) * Math.PI;

			return [Math.cos(angle), Math.sin(angle)];
		});
		const places = strokesOf(
			writing("round and round and round", { path, isClosed: true }),
		).flatMap((stroke) => stroke.path);
		expect(extentOf(places, 0)[0]).toBeLessThan(-0.9);
		expect(places.every(([x, y]) => Math.hypot(x, y) > 0.7)).toBe(true);
	});

	it("leaves room for all there can be", () => {
		// The last is made of the most strokes there can be, with two dots over each letter.
		for (const text of ["quizzing & jumping ".repeat(3), "ä".repeat(MOST_LETTERS)]) {
			const strokes = strokesOf(writing(text.slice(0, MOST_LETTERS), {}, MOST_RIBBONS));
			const { rows, count, lengths } = ribbonPlaces(strokes, MOST_PLACES, wovenOrder);
			expect(count + strokes.length).toBeLessThanOrEqual(MOST_PLACES);
			expect(rows.every(Number.isFinite)).toBe(true);
			expect(lengths).toHaveLength(MOST_RIBBONS);
		}
	});
});
