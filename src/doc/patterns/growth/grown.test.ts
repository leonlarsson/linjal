import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { makePattern } from "#/doc/patterns/makePattern";
import { type TPattern } from "#/doc/patterns/patternSchema";

const BOX = { minX: 0, minY: 0, maxX: 320, maxY: 200 };
const STYLES = (patternKindOf("growth").variants ?? []).map((one) => one.value);

/** What a growth draws over its backdrop: each shade's rows, and its color. */
const drawn = (growth: Partial<TPattern["growth"]> = {}, more: Partial<TPattern> = {}) =>
	makePattern({
		...DEFAULT_PATTERN,
		kind: "growth",
		variant: "mixed",
		size: 5,
		colors: ["#101020", "#c04060", "#ffe0a0"],
		...more,
		growth: { ...DEFAULT_PATTERN.growth, ...growth },
		box: BOX,
	})
		.shapes.slice(1)
		.map(({ points, stroke }) => JSON.stringify([points, stroke.paint]));

describe("growth", () => {
	it.each(STYLES)(
		"glints back to where they were after a whole turn, and between: %s",
		(variant) => {
			expect(drawn({}, { variant, flowShift: 1 })).toEqual(drawn({}, { variant }));
			expect(drawn({}, { variant, flowShift: 0.4 })).not.toEqual(drawn({}, { variant }));
		},
	);

	it("has the same shapes however far it has grown, so none drops out of a loop", () => {
		const counts = [0, 0.3, 1].map((grown) => drawn({ grown }).length);
		expect(new Set(counts).size).toBe(1);
	});

	it("only adds rods as there are more: a calm bed stays bare", () => {
		// With a shade for each of two tones, what isn't the gradient's is a rod's.
		const bare = { rodAmount: 1, calmShare: 1, fineBeds: 0 };
		expect(drawn({ ...bare, rodAmount: 0 })).not.toEqual(drawn(bare));
		expect(drawn({ rodAmount: 0, colorStray: 0.1 })).toEqual(
			drawn({ rodAmount: 0, colorStray: 1 }),
		);
	});

	it("is its own reflection when mirrored", () => {
		const [, ...shades] = makePattern({
			...DEFAULT_PATTERN,
			kind: "growth",
			variant: "mixed",
			size: 5,
			colors: ["#101020", "#c04060", "#ffe0a0"],
			growth: { ...DEFAULT_PATTERN.growth, isMirrored: true },
			box: BOX,
		}).shapes;
		const rowsOf = (flip: boolean) =>
			shades.map(({ points }) =>
				points
					.map(({ x, y }) => `${y}:${flip ? BOX.maxX - x : x}`)
					.sort()
					.join(),
			);
		expect(rowsOf(true)).toEqual(rowsOf(false));
	});
});
