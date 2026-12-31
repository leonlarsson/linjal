import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { variationAt } from "#/doc/patterns/variations";

import { PATTERN_EXAMPLES, pictureOfExample } from "../examples/patternExamples";
import { heldOfLink } from "../patterns/heldLink";
import { patternToLink, pictureOfHeld } from "../patterns/patternLink";

import {
	type ITrail,
	idAt,
	stepOf,
	stepOfVariation,
	stillOf,
	trailAt,
	trailTo,
	wallKeyOf,
} from "./explore";
import relatives from "./exploreRelatives.json";
import wall from "./exploreWall.json";

const pictureOf = (id: string) => {
	const example = PATTERN_EXAMPLES.find((one) => one.id === id);

	if (!example) {
		throw new Error(`${id} isn't an example: run scripts/bake-explore.mjs`);
	}

	return pictureOfExample(example);
};

const [a, b, c] = ["foothills", "swell", "dune"].map((id) => stepOf(id, pictureOf(id)));

describe("the trail through Explore", () => {
	it("goes on from where it is, and lets go of what it had gone back from", () => {
		const start: ITrail = { steps: [a], at: 0 };
		const there = trailTo(trailTo(start, b), c);
		expect(there).toEqual({ steps: [a, b, c], at: 2 });
		const back = trailAt(there, 0);
		expect(trailTo(back, b)).toEqual({ steps: [a, b, c], at: 1 });
		expect(trailTo(back, c)).toEqual({ steps: [a, c], at: 1 });
	});

	it("tells another six round the same pattern from the ones before", () => {
		const again = { ...a, turn: a.turn + 1 };
		expect(trailTo({ steps: [a], at: 0 }, again).steps).toHaveLength(2);
		expect(wallKeyOf(again)).not.toBe(wallKeyOf(a));
		expect(idAt(again, 0)).not.toBe(idAt(a, 0));
	});

	it("has others round the same wall in its place, and goes on in that way", () => {
		const start: ITrail = { steps: [a, b, c], at: 1 };
		const inColors = { ...b, differsIn: "colors" as const };
		const asked = trailTo(start, inColors);
		expect(asked).toEqual({ steps: [a, inColors], at: 1 });
		expect(idAt(inColors, 0)).not.toBe(idAt(b, 0));
		const next = stepOfVariation(inColors, { settings: b.picture.settings, change: "" }, 0);
		expect(next.differsIn).toBe("colors");
		expect(trailTo(asked, next).at).toBe(2);
	});

	it("shows a cropped pattern as it was cropped, in others of its colors too", () => {
		const crop = { zoom: 3, x: 0.2, y: 0.6, rotation: 15 };
		const cropped = { ...a.picture, settings: { ...a.picture.settings, crop } };
		const come = pictureOfHeld(heldOfLink(patternToLink(cropped)), b.picture);
		expect(come?.settings.crop).toEqual(crop);

		for (const place of [0, 1, 2]) {
			const options = { seed: 1, hasNoShuffle: true, differsIn: "colors" } as const;
			const variation = variationAt(cropped.settings, options, place, 0);
			const step = stepOfVariation(stepOf("cropped", cropped), variation, place);
			expect(stillOf(step.picture).settings.crop).toEqual(crop);
		}
	});

	it("goes to variations as large as what they're of, that still move where it does", () => {
		const [first] = [{ settings: { ...b.picture.settings, seed: 5 }, change: "Another layout" }];
		const { picture } = stepOfVariation(b, first, 3);
		expect(picture).toMatchObject({ width: b.picture.width, height: b.picture.height });
		expect(picture.motion?.tracks.length).toBe(b.picture.motion?.tracks.length);
		expect(stillOf(picture).motion).toBeUndefined();
	});
});

describe("the ready-made walls: `node scripts/bake-explore.mjs` makes them again", () => {
	const fileOf = (path: string) => `src/ui/explore/pictures/${path}.webp`;

	it.each(wall)("has $id as the example is now, with its pictures", ({ id, held }) => {
		const picture = pictureOf(id);
		const kept = pictureOfHeld(held, picture);
		// A grid that isn't shown says which kinds there were when it was made: nothing here goes by it.
		expect(kept && patternToLink({ ...kept, grid: picture.grid })).toBe(patternToLink(picture));
		const round = relatives[id as keyof typeof relatives];
		expect(round).toHaveLength(6);

		for (const [place, one] of round.entries()) {
			const near = pictureOfHeld(one.held, picture);
			expect(near).toMatchObject({ width: picture.width, height: picture.height });
			expect(existsSync(fileOf(`relatives/${id}-${place}`))).toBe(true);
		}

		expect(existsSync(fileOf(`wall/${id}-640`)) && existsSync(fileOf(`wall/${id}-2400`))).toBe(
			true,
		);
	});
});
