import { describe, expect, it } from "vitest";

import { makePattern } from "#/doc/patterns/makePattern";
import { randomPattern } from "#/doc/patterns/random";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import type { TShape } from "#/doc/schema/shape";

import type { TPattern } from "../patternSchema";
import { placedListsOf } from "../settings/itemLists";

import { lightRowsIn, newLightRow } from "./lightLook";

const BOX = { minX: 0, minY: 0, maxX: 1200, maxY: 800 };

const drawn = (own: Partial<TPattern["lightBars"]>, rest: Partial<TPattern> = {}) => {
	const start = startingSettingsOf("lightBars");
	const { shapes } = makePattern({
		...start,
		box: BOX,
		...rest,
		lightBars: { ...start.lightBars, ...own },
	});

	return shapes.filter(({ name }) => /^\d+: \d+$/.test(name));
};

const placesOf = (shapes: TShape[]) => shapes.map(({ points }) => points.map(({ x, y }) => [x, y]));
const stopsOf = ({ fill }: TShape) => (fill?.kind === "linear" ? fill.stops : []);

describe("light bars", () => {
	it("is each row's shape as many times as Copies says", () => {
		expect(drawn({}, { count: 14 })).toHaveLength(14);
		expect(drawn({ rowCount: 3 }, { count: 14 })).toHaveLength(42);
	});

	it("is as it was after a whole turn of its flow, in every style", () => {
		for (const variant of ["side", "fan", "bloom", "nested", "wave", "spiral"]) {
			const warped = { waveDepth: 0.5, cutShare: 0.4, rowCount: 2 };
			const still = drawn(warped, { variant });
			const around = drawn(warped, { variant, flowShift: 1 });
			expect(placesOf(around)).toEqual(placesOf(still));
			expect(around.map(stopsOf)).toEqual(still.map(stopsOf));
			expect(drawn(warped, { variant, flowShift: 0.4 }).map(stopsOf)).not.toEqual(
				still.map(stopsOf),
			);
		}
	});

	it("goes round smoothly: a bloom all but closed is all but the closed one", () => {
		const [closed, nearly] = [1, 0.999].map((spread) =>
			placesOf(drawn({ spread }, { variant: "bloom" })).flat(),
		);
		const most = Math.max(
			...closed.map(([x, y], i) => Math.hypot(x - nearly[i][0], y - nearly[i][1])),
		);
		expect(most).toBeLessThan(3);
	});

	it("turns all of it round the picture's middle", () => {
		const middleOf = (angle: number) => {
			const all = placesOf(drawn({ sideFade: 0 }, { variant: "fan", angle })).flat();
			const [x, y] = [0, 1].map((k) => all.reduce((sum, at) => sum + at[k], 0) / all.length);

			return Math.hypot(x - 600, y - 400);
		};
		expect(middleOf(130)).toBeCloseTo(middleOf(0), 1);
	});

	it("keeps its own rows whatever the seed, and those of a seed otherwise", () => {
		const start = startingSettingsOf("lightBars");
		const rows = lightRowsIn({ ...start, lightBars: { ...start.lightBars, rowCount: 2 } });
		const own = { dealsRows: false, rows };
		expect(placesOf(drawn(own, { seed: 9 }))).toEqual(placesOf(drawn(own, { seed: 1 })));
		expect(placesOf(drawn({ rowCount: 2 }, { seed: 1 }))).toEqual(placesOf(drawn(own)));
	});

	it("has each row's handle in the middle of its bloom, however the pattern is turned", () => {
		const start = startingSettingsOf("lightBars");
		const rows = [newLightRow("a", "bloom", "petal")].map((row) => ({ ...row, x: 0.7, y: 0.35 }));
		const own = { dealsRows: false, rows };
		const settings = { ...start, angle: 40, lightBars: { ...start.lightBars, ...own } };
		const size = { width: 1200, height: 800 };
		const listOf = (one: typeof settings) =>
			placedListsOf(one, size).find(({ id }) => id === "lightRows");
		const all = placesOf(drawn(own, { angle: 40 })).flat();
		const [x, y] = [0, 1].map((k) => all.reduce((sum, at) => sum + at[k], 0) / all.length);
		expect(Math.abs((listOf(settings)?.items[0].x ?? 0) * size.width - x)).toBeLessThan(8);
		expect(Math.abs((listOf(settings)?.items[0].y ?? 0) * size.height - y)).toBeLessThan(8);
		const moved = { ...settings, ...listOf(settings)?.withMoved("a", 0.2, 0.8) };
		expect(listOf(moved)?.items[0].x).toBeCloseTo(0.2, 2);
		expect(listOf(moved)?.items[0].y).toBeCloseTo(0.8, 2);
	});

	it("is never thrown with more than a little grain", () => {
		for (let seed = 1; seed <= 60; seed++) {
			expect(randomPattern(seed, "lightBars").lightBars.grainStrength).toBeLessThanOrEqual(0.1);
		}
	});
});
