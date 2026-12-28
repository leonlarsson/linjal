import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { PATTERN_COLOR_SETS } from "#/doc/patterns/colors";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";

import { patternToLink } from "./patternLink";
import {
	homeColorSets,
	KINDS_IN_ORDER,
	keyApartFromColors,
	ownColorsOf,
	randomized,
	withColorSet,
} from "./patternsHome";
import { PRINTS, pictureOfPrint } from "./prints";
import { lookOfColors } from "./randomize";

const picturesOf = (shelf: string) =>
	readdirSync(`src/ui/patternsHome/pictures/${shelf}`)
		.map((file) => file.replace(".webp", ""))
		.sort();

const offered = pictureOfPrint(PRINTS[0], "wide");

describe("the patterns' start page", () => {
	it("has a ready-made picture of everything it shows: `node scripts/bake-start-page.mjs` makes those missing", () => {
		expect(picturesOf("kinds")).toEqual(PATTERN_KINDS.map(({ id }) => id as string).sort());
		expect(picturesOf("prints")).toEqual(
			PRINTS.flatMap(({ id }) =>
				["1440", "900", "wide-1160", "wide-1840"].map((of) => `${id}-${of}`),
			).sort(),
		);
	});

	it("shows every kind once", () => {
		expect([...KINDS_IN_ORDER].sort()).toEqual(PATTERN_KINDS.map(({ id }) => id).sort());
	});

	it("offers a pattern's own colors first, and each set once", () => {
		const { settings } = offered;
		const own = ["#101010", "#ff0000", "#00ff00"];
		const sets = homeColorSets({ ...settings, colors: own }, own);
		expect(sets[0].colors).toEqual(own);
		expect(new Set(sets.map(({ colors }) => colors.join())).size).toBe(sets.length);
		// Colors that are a set's are called by its name.
		const [, set] = PATTERN_COLOR_SETS;
		expect(homeColorSets(settings, set.colors)[0].name).toBe(set.name);
	});

	it("knows a pattern's own colors whichever set it's in, by the steps to it", () => {
		const [ember, forest] = PATTERN_COLOR_SETS.slice(1, 3);
		const own = ["#101010", "#ff0000", "#00ff00"];
		const byHand = { ...offered, settings: { ...offered.settings, colors: own } };
		const inEmber = withColorSet(byHand, ember);
		const inForest = withColorSet(inEmber, forest);
		// A set pressed says it's still, where nothing was said of motion: it's the same pattern.
		expect(keyApartFromColors(inForest)).toBe(keyApartFromColors(byHand));
		expect(ownColorsOf(inForest, [byHand, inEmber])).toEqual(own);
		// One that came in a set's colors goes back to those.
		expect(ownColorsOf(inForest, [inEmber])).toEqual(ember.colors);
		// What was in hand before it is another pattern, with colors of its own.
		const other = { ...inEmber, settings: { ...inEmber.settings, seed: 1 } };
		expect(ownColorsOf(other, [byHand])).toEqual(ember.colors);
	});

	it("tells a pattern's colors by the set they come from, turned round or with one left out", () => {
		const { colors } = PATTERN_COLOR_SETS[0];
		const [first, , ...rest] = [...colors].reverse();
		expect(lookOfColors([first, ...rest])).toBe(lookOfColors(colors));
		expect(lookOfColors(PATTERN_COLOR_SETS[1].colors)).not.toBe(lookOfColors(colors));
	});

	it("changes the pattern in hand, and only what's asked for", () => {
		const before = patternToLink(offered);
		const [, set] = PATTERN_COLOR_SETS;
		const colored = withColorSet(offered, set);
		expect(colored.settings).toMatchObject({ colors: set.colors, seed: offered.settings.seed });
		expect(randomized(offered)).toMatchObject({ width: offered.width, height: offered.height });
		expect(patternToLink(randomized(offered))).not.toBe(before);
		expect(patternToLink(offered)).toBe(before);
	});
});
