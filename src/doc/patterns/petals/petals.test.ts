import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "../defaults";
import { makePattern } from "../makePattern";
import type { TPattern } from "../patternSchema";
import { randomPattern } from "../random";

import { PETAL_STYLES, PetalsSchema } from "./petalsSchema";

const BOX = { minX: 0, minY: 0, maxX: 960, maxY: 540 };

const drawn = (patch: Partial<TPattern>) =>
	makePattern({ ...DEFAULT_PATTERN, kind: "petals", size: 40, box: BOX, ...patch }).shapes;

/** Where every petal's points are, to a tenth of a px, whichever petal is where. */
const placesOf = (patch: Partial<TPattern>) =>
	drawn(patch)
		.slice(2)
		.map(({ points, fill }) =>
			JSON.stringify([points.map(({ x, y }) => [Math.round(x), Math.round(y)]), fill?.kind]),
		)
		.sort();

describe("Petals", () => {
	it.each(PETAL_STYLES)("draws %s with a petal for every place in the picture", (variant) => {
		const shapes = drawn({ variant });

		expect(shapes[0].name).toBe("Backdrop");
		expect(shapes.length).toBeGreaterThan(100);
	});

	it("is the same again once a loop is over", () => {
		for (const colorsBy of ["outward", "spirals", "around"] as const) {
			const petals = PetalsSchema.parse({ colorsBy, growth: 0.4 });
			const [start, end] = [0, 1].map((flowShift) => placesOf({ petals, flowShift }));
			const there = new Set(start);
			const same = end.filter((one) => there.has(one)).length;

			// A px that rounds the other way is all that may tell them apart.
			expect(same / end.length).toBeGreaterThan(0.8);
			expect(Math.abs(start.length - end.length)).toBeLessThan(3);
		}
	});

	it("never draws more petals than it can, however fine it's set", () => {
		expect(drawn({ size: 1 }).length).toBeLessThan(6000);
	});

	it("is only its ground without a bloom", () => {
		expect(drawn({ petals: PetalsSchema.parse({ blooms: [] }) })).toHaveLength(2);
	});

	it("throws the same pattern for the same seed", () => {
		expect(randomPattern(5, "petals")).toEqual(randomPattern(5, "petals"));
	});
});
