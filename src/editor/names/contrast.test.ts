import { beforeAll, describe, expect, it } from "vitest";

import { buildDisplayList, type IDrawGroup } from "#/doc/displayList";
import { contrastOf } from "#/lib/color";

import { docOfPlan } from "./doc";
import { readFontsFromDisk } from "./fontsFromDisk";
import { pictureOf } from "./make";
import { LEAST_CONTRAST, NAME_PALETTES, tonesOf } from "./palettes";
import { RECIPE_IDS } from "./recipes";

/** Every color a list's groups are drawn in. */
const colorsIn = (groups: IDrawGroup[]) => {
	const looks = groups.flatMap(({ items }) => items.map(({ fill, stroke }) => [fill, stroke]));
	return [...new Set(JSON.stringify(looks).match(/#[0-9a-f]{6}/g))];
};

const worstOf = (some: string[], others: string[]) =>
	Math.min(...some.flatMap((one) => others.map((other) => contrastOf(one, other))));

beforeAll(readFontsFromDisk);

describe("how letters stand out", () => {
	it("is enough in every palette", () => {
		for (const palette of NAME_PALETTES) {
			const { quiet, loud } = tonesOf(palette);
			expect(worstOf(quiet, loud), palette.name).toBeGreaterThanOrEqual(LEAST_CONTRAST);
			// And what's behind them still shows a pattern of its own.
			expect(quiet[2], palette.name).not.toBe(quiet[0]);
		}
	});

	// The pattern in the letters lies on the same one in quieter colors, so any two of its colors
	// may meet at a letter's edge.
	it("is enough in what's drawn, in every pattern and all through its loop", async () => {
		const least: Record<string, number> = {};
		const seen: Record<string, number> = {};
		for (let i = 0; i < 200; i++) {
			const { plan } = await pictureOf({
				word: `Ab${i}`,
				turn: 0,
				look: "filled",
				width: 1080,
				height: 1080,
			});
			const [pattern] = plan.layers;
			const kind = pattern.kind === "pattern" ? pattern.settings.kind : "";
			seen[kind] = (seen[kind] ?? 0) + 1;
			if (seen[kind] > 3) {
				continue;
			}
			const doc = docOfPlan(plan);
			for (const time of [0, 1.3, 4.1]) {
				const { groups } = buildDisplayList(doc, time);
				const inLetters = colorsIn(groups.filter((group) => group.clips));
				const behind = colorsIn(groups.filter((group) => !group.clips));
				least[kind] = Math.min(least[kind] ?? 21, worstOf(inLetters, behind));
			}
		}
		expect(Object.keys(seen).length).toBeGreaterThanOrEqual(RECIPE_IDS.length);
		expect(
			Object.entries(least).filter(([, contrast]) => contrast < LEAST_CONTRAST),
			"too little contrast between a pattern in letters and behind them",
		).toEqual([]);
	}, 240_000);
});
