import { describe, expect, it } from "vitest";

import type { TVec } from "#/lib/math";

import { metroLayoutFor } from "./metroLayout";
import { metroPartsOf } from "./metroParts";
import { METRO_STYLES } from "./metroSchema";
import { metroLooks, metroOptions } from "./metroTesting";

const offLine = ([x, y]: TVec, spots: TVec[]) =>
	Math.min(
		...spots.slice(1).map(([bx, by], i) => {
			const [ax, ay] = spots[i];
			const [dx, dy] = [bx - ax, by - ay];
			const by_ = Math.min(
				Math.max(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0),
				1,
			);

			return Math.hypot(ax + dx * by_ - x, ay + dy * by_ - y);
		}),
	);

const MOVING = { trainShare: 1, nameShare: 0.5, glow: 0.5 };

describe("the trains of a Metro", () => {
	it.each(METRO_STYLES)("end a loop where they began in %s", (variant) => {
		const at = (flowShift: number) =>
			metroLooks(metroOptions({ ...MOVING, trainRounds: 2 }, { variant, flowShift }));
		expect(at(1)).toEqual(at(0));
		expect(at(0.3)).not.toEqual(at(0));
	});

	it.each(METRO_STYLES)("have the same shapes in every frame in %s", (variant) => {
		const options = metroOptions(MOVING, { variant });
		const layout = metroLayoutFor(options);
		const first = metroLooks(options).map(({ name }) => name);

		for (let k = 1; k < 12; k++) {
			const now = { ...options, flowShift: k / 12 };
			expect(metroLooks(now).map(({ name }) => name)).toEqual(first);
			expect(metroLayoutFor(now)).toBe(layout);
		}
	});

	it("run on their own lines", () => {
		for (const variant of METRO_STYLES) {
			const options = metroOptions({ trainShare: 1 }, { variant, flowShift: 0.37 });
			const { spots, width } = metroPartsOf(options);
			const trains = metroLooks(options).filter(({ name }) => name.startsWith("Train"));
			expect(trains.length).toBe(spots.length);
			expect(trains.some(({ at }) => at.length > 0)).toBe(true);

			for (const { name, at } of trains) {
				const line = spots[Number(name.split(" ")[1]) - 1];
				expect(at.every((spot) => offLine(spot, line) < width * 0.1)).toBe(true);
			}
		}
	});
});

describe("a Metro that's being drawn", () => {
	it.each(METRO_STYLES)("grows out from its interchanges in %s", (variant) => {
		const options = metroOptions({ nameShare: 1 }, { variant });
		const layout = metroLayoutFor(options);
		const at = (drawn: number) => {
			const now = { ...options, metro: { ...options.metro, drawn } };
			expect(metroLayoutFor(now)).toBe(layout);

			return metroLooks(now);
		};
		const [none, little, more] = [0, 0.15, 0.6].map(at);
		const names = (looks: typeof none) => looks.map(({ name }) => name);
		expect(names(little)).toEqual(names(none));
		expect(names(more)).toEqual(names(none));
		const lines = (looks: typeof none) => looks.filter(({ name }) => /^Line \d+$/.test(name));
		expect(lines(none).every((line) => line.at.length === 0)).toBe(true);
		expect(at(1)).toEqual(metroLooks(options));
		const { spots } = metroPartsOf(options);
		const ends = layout.stations
			.filter(({ kind }) => kind === "interchange")
			.map(({ place }) => layout.grid.placeAt(...place));

		for (const { name, at: drawn } of lines(little)) {
			const whole = spots[Number(name.split(" ")[1]) - 1];
			expect(drawn.every((spot) => offLine(spot, whole) < 0.1)).toBe(true);
			expect(
				drawn.length === 0 ||
					ends.length === 0 ||
					drawn.some(([x, y]) =>
						ends.some(([ex, ey]) => Math.hypot(x - ex, y - ey) < layout.grid.step * 4),
					),
			).toBe(true);
		}
	});
});
