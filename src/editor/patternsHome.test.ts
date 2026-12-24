import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { PATTERN_COLOR_SETS, PATTERN_KINDS } from "#/doc/patterns";

import { patternToLink } from "./patternLink";
import {
	homeColorSets,
	KINDS_IN_ORDER,
	offeredPicture,
	randomized,
	SHOWN_EXAMPLES,
	withColorSet,
} from "./patternsHome";

const picturesOf = (shelf: string) =>
	readdirSync(`src/ui/patternsHome/pictures/${shelf}`)
		.map((file) => file.replace(".webp", ""))
		.sort();

describe("the patterns' start page", () => {
	it("has a ready-made picture of everything it shows: `node scripts/bake-start-page.mjs` makes those missing", () => {
		const { settings } = offeredPicture();
		expect(picturesOf("kinds")).toEqual(PATTERN_KINDS.map(({ id }) => id as string).sort());
		expect(picturesOf("examples")).toEqual(SHOWN_EXAMPLES.map(({ id }) => id).sort());
		expect(picturesOf("colors")).toEqual(
			homeColorSets(settings, settings.colors)
				.map((_, index) => String(index))
				.sort(),
		);
	});

	it("shows every kind once, and examples there are", () => {
		expect([...KINDS_IN_ORDER].sort()).toEqual(PATTERN_KINDS.map(({ id }) => id).sort());
		for (const { id, name } of SHOWN_EXAMPLES) {
			const file = JSON.parse(readFileSync(`examples/patterns/${id}.json`, "utf8"));
			expect(name).toBe(file.name ?? name);
		}
	});

	it("offers a pattern's own colors first, and each set once", () => {
		const { settings } = offeredPicture();
		const own = ["#101010", "#ff0000", "#00ff00"];
		const sets = homeColorSets({ ...settings, colors: own }, own);
		expect(sets[0].colors).toEqual(own);
		expect(new Set(sets.map(({ colors }) => colors.join())).size).toBe(sets.length);
		// Colors that are a set's are called by its name.
		const [, set] = PATTERN_COLOR_SETS;
		expect(homeColorSets(settings, set.colors)[0].name).toBe(set.name);
	});

	it("changes the pattern in hand, and only what's asked for", () => {
		const offered = offeredPicture();
		const before = patternToLink(offered);
		const [, set] = PATTERN_COLOR_SETS;
		const colored = withColorSet(offered, set);
		expect(colored.settings).toMatchObject({ colors: set.colors, seed: offered.settings.seed });
		expect(randomized(offered)).toMatchObject({ width: offered.width, height: offered.height });
		expect(patternToLink(randomized(offered))).not.toBe(before);
		expect(patternToLink(offered)).toBe(before);
	});
});
