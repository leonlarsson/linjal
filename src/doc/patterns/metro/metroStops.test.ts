import { describe, expect, it } from "vitest";

import type { TVec } from "#/lib/math";

import { metroLayoutFor } from "./metroLayout";
import { type IMetroOptions, METRO_STYLES, MetroSchema } from "./metroSchema";
import { type IStop, stopsOf } from "./metroStops";

const PITCH = 16;

const optionsOf = (metro: object = {}, more: Partial<IMetroOptions> = {}): IMetroOptions => ({
	box: { minX: 0, minY: 0, maxX: 1920, maxY: 1080 },
	colors: ["#ffffff", "#c8102e", "#0057b8", "#00843d", "#ffb81c"],
	size: 60,
	count: 7,
	angle: 0,
	seed: 3,
	flowShift: 0,
	variant: "interchange",
	metro: MetroSchema.parse(metro),
	...more,
});

const stopsFor = (options: IMetroOptions) => stopsOf(options, metroLayoutFor(options), PITCH);

const farApart = ([ax, ay]: TVec, [bx, by]: TVec) => Math.hypot(bx - ax, by - ay);

/** The stops of each stretch, in the order they lie along it. */
const stretchesOf = (stops: IStop[]) => {
	const stretches = new Map<number, IStop[]>();

	for (const stop of stops) {
		stretches.set(stop.stretch, [...(stretches.get(stop.stretch) ?? []), stop]);
	}

	return [...stretches.values()];
};

describe("the stops of a Metro", () => {
	it.each(METRO_STYLES)("lie evenly along every stretch in %s", (variant) => {
		for (const seed of [1, 2, 3, 4, 5, 6]) {
			const stretches = stretchesOf(stopsFor(optionsOf({}, { variant, seed })));
			expect(stretches.length).toBeGreaterThan(0);

			for (const stops of stretches) {
				const gaps = stops.slice(1).map(({ at }, i) => farApart(at, stops[i].at));
				expect(Math.max(0, ...gaps) - Math.min(...gaps, Number.POSITIVE_INFINITY)).toBeLessThan(
					gaps.length > 0 ? 1e-6 : Number.POSITIVE_INFINITY,
				);
			}
		}
	});

	it.each(METRO_STYLES)("mark every line that runs there in %s", (variant) => {
		for (const seed of [1, 2, 3]) {
			const options = optionsOf({}, { variant, seed });
			const { grid, lines } = metroLayoutFor(options);

			for (const { at, slots } of stopsFor(options)) {
				const through = lines.flatMap(({ route: { places } }, line) => {
					const isOn = places.slice(1).some((place, i) => {
						const [a, b] = [grid.placeAt(...places[i]), grid.placeAt(...place)];

						return farApart(a, at) + farApart(at, b) < farApart(a, b) + 1e-6;
					});

					return isOn ? [line] : [];
				});
				expect(slots.map(({ line }) => line).sort((a, b) => a - b)).toEqual(through);
			}
		}
	});

	it.each(METRO_STYLES)("keep clear of interchanges in %s", (variant) => {
		const options = optionsOf({ stationShare: 1 }, { variant });
		const { grid, stations } = metroLayoutFor(options);

		for (const { at } of stopsFor(options)) {
			for (const { place } of stations) {
				expect(farApart(grid.placeAt(...place), at)).toBeGreaterThan(grid.step * 0.45);
			}
		}
	});

	it.each(METRO_STYLES)("are the same where a browser's math is a digit off in %s", (variant) => {
		for (let seed = 1; seed <= 6; seed++) {
			for (const size of [40, 60, 72]) {
				const many = [1 - 1e-13, 1, 1 + 1e-13].map(
					(by) => stopsFor(optionsOf({}, { variant, seed, size: size * by, angle: 30 })).length,
				);
				expect(new Set(many).size, `${seed} ${size} ${many}`).toBe(1);
			}
		}
	});

	it("are more as the share of them is, and none at nothing", () => {
		const many = [0, 0.3, 0.6, 1].map(
			(stationShare) => stopsFor(optionsOf({ stationShare })).length,
		);
		expect(many[0]).toBe(0);
		expect(many[1]).toBeGreaterThan(0);
		expect(many[2]).toBeGreaterThan(many[1]);
		expect(many[3]).toBeGreaterThan(many[2]);
	});
});
