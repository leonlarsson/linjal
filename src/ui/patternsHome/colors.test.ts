import { describe, expect, it } from "vitest";

import { PATTERN_COLOR_SETS, randomPattern } from "#/doc/patterns";
import { PRINTS, pictureOfPrint } from "#/editor/prints";
import { contrastOf, labOf, mixColors } from "#/lib/color";

import { signsPaint } from "./Signs";
import { bandsOf, distanceOf, TOLD_APART } from "./tones";
import { ACROSS, DOWN, wallFor, wordsOn } from "./walls";

/** The least for small words. */
const READABLE = 4.5;

/** The wall of a print that has as much of each of its colors, in turn. */
const wallOf = (colors: string[]) => {
	const labs = colors.map((color) => labOf(color.slice(0, 7)));
	const pixels = Array.from({ length: ACROSS * DOWN }, (_, at) => labs[at % labs.length]);
	return wallFor(pixels, colors) ?? "";
};

const pages = [
	...PRINTS.map((print) => ({
		wall: print.wall,
		colors: pictureOfPrint(print, "wide").settings.colors,
	})),
	...Array.from({ length: 300 }, (_, seed) => {
		const { colors } = randomPattern(seed);
		return { wall: wallOf(colors), colors };
	}),
	{ wall: wallOf(["#808080"]), colors: ["#808080"] },
	{ wall: wallOf(["#ff0000", "#ff0000"]), colors: ["#ff0000", "#ff0000"] },
	{ wall: wallOf(["#00000000", "#ffffff80"]), colors: ["#00000000", "#ffffff80"] },
];

describe("the colors of the patterns' start page", () => {
	it("has words that can be read on any pattern's wall, its buttons and its signs", () => {
		for (const { wall, colors } of pages) {
			const ink = wordsOn(wall, colors);
			expect(contrastOf(wall, ink)).toBeGreaterThanOrEqual(READABLE);
			expect(contrastOf(wall, mixColors(ink, wall, 0.16))).toBeGreaterThanOrEqual(READABLE);
			// Its tooltips, which are the other way round.
			expect(contrastOf(ink, mixColors(wall, ink, 0.16))).toBeGreaterThanOrEqual(READABLE);
			const paint = signsPaint(colors, wall);
			for (const sign of ["one", "two", "three"]) {
				const contrast = contrastOf(paint[`--sign-${sign}`], paint[`--on-sign-${sign}`]);
				expect(contrast).toBeGreaterThanOrEqual(READABLE);
			}
		}
	});

	it("has sets of colors that each show on any wall by one of their two at least", () => {
		for (const { colors } of PATTERN_COLOR_SETS) {
			const bands = bandsOf(colors);
			expect(distanceOf(...bands)).toBeGreaterThan(2 * TOLD_APART);
			for (const { wall } of pages) {
				expect(bands.some((color) => distanceOf(color, wall) >= TOLD_APART)).toBe(true);
			}
		}
	});

	it("has signs that are told from the wall and from the one beside them", () => {
		for (const { wall, colors } of pages) {
			const paint = signsPaint(colors, wall);
			const [one, two, three] = ["one", "two", "three"].map((sign) => paint[`--sign-${sign}`]);
			const beside = [
				...[one, two, three].map((sign) => [sign, wall]),
				...[one, three, paint["--sign-frame"]].map((other) => [other, two]),
				[paint["--sign-frame"], three],
			];
			for (const [color, other] of beside) {
				expect(distanceOf(color, other)).toBeGreaterThan(TOLD_APART);
			}
		}
	});
});
