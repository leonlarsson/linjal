import { describe, expect, it } from "vitest";

import { metroLayoutFor } from "./metroLayout";
import { metroPartsOf } from "./metroParts";
import { METRO_STYLES, type TMetro } from "./metroSchema";
import { metroLooks, metroOptions } from "./metroTesting";

const ENDS: Partial<TMetro>[] = [
	{ bulge: 1 },
	{ bulge: -1 },
	{ melt: 1 },
	{ slip: 1 },
	{ unravel: 1 },
	{ relief: 1 },
];

describe("the odd settings of a Metro", () => {
	it.each(METRO_STYLES)("each change the picture in %s, and keep it whole", (variant) => {
		const options = metroOptions({}, { variant, seed: 5 });
		const plain = JSON.stringify(metroLooks(options));
		const layout = metroLayoutFor(options);

		for (const metro of ENDS) {
			const now = { ...options, metro: { ...options.metro, ...metro } };
			const looks = metroLooks(now);
			expect(JSON.stringify(looks)).not.toBe(plain);
			expect(looks.flatMap(({ at }) => at.flat()).every(Number.isFinite)).toBe(true);
			expect(metroLayoutFor(now)).toBe(layout);
		}
	});

	it("show on a black map too", () => {
		const colors = ["#000000", "#ff453a", "#0a84ff"];
		const plain = metroLooks(metroOptions({}, { colors })).length;
		expect(metroLooks(metroOptions({ relief: 1 }, { colors })).length).toBeGreaterThan(plain);
	});

	it.each(METRO_STYLES)("fan bundles open but hold them at interchanges in %s", (variant) => {
		const options = metroOptions({}, { variant });
		const fanned = metroOptions({ unravel: 1 }, { variant });
		const [rest, open] = [metroPartsOf(options), metroPartsOf(fanned)];
		const { grid, stations, lines } = rest.layout;

		for (const { place, lines: met, kind } of stations) {
			const at = grid.placeAt(...place);

			for (const line of kind === "interchange" ? met : []) {
				const near = (spots: [number, number][]) =>
					Math.min(
						...spots.slice(1).map(([bx, by], i) => {
							const [ax, ay] = spots[i];
							const [dx, dy] = [bx - ax, by - ay];
							const t = Math.min(
								Math.max(((at[0] - ax) * dx + (at[1] - ay) * dy) / (dx * dx + dy * dy || 1), 0),
								1,
							);

							return Math.hypot(ax + dx * t - at[0], ay + dy * t - at[1]);
						}),
					);
				expect(Math.abs(near(open.spots[line]) - near(rest.spots[line]))).toBeLessThan(
					rest.pitch * 0.6,
				);
			}
		}

		// Where no two lines share a track there's nothing to fan open.
		const shares = lines.some(({ slots }) => slots.some((slot) => slot !== 0));
		expect(shares || variant === "calm").toBe(true);

		if (shares) {
			expect(open.spots).not.toEqual(rest.spots);
		}
	});
});
