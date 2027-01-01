import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";

import { film } from "../../../docs/films/finish";
import { film as gradients } from "../../../docs/films/gradients";
import { DEFAULT_GRID, pictureOfHeld } from "../patterns/patternLink";

describe("the film of finishes", () => {
	it.each(film.shots.filter((shot) => "finishes" in shot))(
		"$names can be read all through its change",
		({ picture, finishes }) => {
			for (const share of [0.001, 0.2, 0.5, 0.8, 1]) {
				const given = finishes(share, 1.4 + share);
				const read = pictureOfHeld(
					{ ...picture, pattern: { ...picture.pattern, finishes: given } },
					{ settings: DEFAULT_PATTERN, grid: DEFAULT_GRID, width: 1080, height: 1230 },
				);
				expect(read?.settings.finishes).toMatchObject(given);
			}
		},
	);
});

describe("the film of gradients", () => {
	it("has every hand done before its gradient becomes the next", () => {
		for (const shot of gradients.shots) {
			if ("seconds" in shot && shot.hand) {
				const ends = Math.max(...shot.hand.moves.map(({ until }) => until));
				expect(ends).toBeLessThanOrEqual(shot.seconds - (gradients.morphSeconds ?? 0));
			}
		}
	});
});
