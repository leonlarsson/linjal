import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";

import { hold } from "./patternChoices";
import { lookOfColors, PRESSES_APART, thrownApart } from "./randomize";

describe("Randomize", () => {
	it("gives no kind and no set of colors again within a few presses", () => {
		let settings = DEFAULT_PATTERN;
		const kinds: string[] = [settings.kind];
		const sets = [lookOfColors(settings.colors)];

		for (let press = 0; press < 60; press++) {
			settings = thrownApart(settings);
			expect(kinds.slice(-PRESSES_APART)).not.toContain(settings.kind);
			expect(sets.slice(-PRESSES_APART)).not.toContain(lookOfColors(settings.colors));
			kinds.push(settings.kind);
			sets.push(lookOfColors(settings.colors));
		}
	});

	it("keeps a kind that's held", () => {
		hold("kind", true);
		expect(thrownApart(DEFAULT_PATTERN).kind).toBe(DEFAULT_PATTERN.kind);
		hold("kind", false);
	});
});
