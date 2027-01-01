import { describe, expect, it } from "vitest";

import { contrastOf, lightnessOf } from "#/lib/color";

import { PatternSettingsSchema } from "../patternSchema";

import { metroDrawn } from "./metro";
import { metroInks, metroLineColors } from "./metroColors";
import { metroLayoutFor } from "./metroLayout";
import { metroPartsOf } from "./metroParts";
import { type IMetroOptions, METRO_STYLES, MetroSchema, type TMetro } from "./metroSchema";

const SEVEN = ["#c8102e", "#0057b8", "#00843d", "#ffb81c", "#6d2077", "#00a3ad", "#e87722"];

const optionsOf = (metro: Partial<TMetro> = {}, more: Partial<IMetroOptions> = {}) => ({
	box: { minX: 0, minY: 0, maxX: 1200, maxY: 800 },
	colors: ["#ffffff", ...SEVEN],
	size: 60,
	count: 7,
	angle: 0,
	seed: 3,
	flowShift: 0,
	variant: "interchange",
	metro: MetroSchema.parse(metro),
	...more,
});

/** Everything drawn, without the ids that are new each time. */
const looksOf = (options: IMetroOptions) =>
	metroDrawn(options).shapes.map(({ name, points }) => ({
		name,
		at: points.map(({ x, y }) => `${x} ${y}`),
	}));

describe("a Metro drawn", () => {
	it.each(METRO_STYLES)("is the same each time in %s, with a shape to a line", (variant) => {
		const options = optionsOf({}, { variant });
		const looks = looksOf(options);
		expect(looksOf(options)).toEqual(looks);
		const { lines } = metroLayoutFor(options);
		expect(looks.filter(({ name }) => /^Line \d+$/.test(name))).toHaveLength(lines.length);
	});

	it.each(METRO_STYLES)("is the same where a browser's math is a digit off in %s", (variant) => {
		for (const seed of [1, 2, 3, 4]) {
			for (const size of [44.5, 60.25]) {
				const box = { minX: 0, minY: 0, maxX: 481, maxY: 361 };
				const [less, as, more] = [1 - 1e-13, 1, 1 + 1e-13].map((by) =>
					looksOf(optionsOf({ stationMark: "ring" }, { variant, seed, box, size: size * by })),
				);
				expect(less).toEqual(as);
				expect(more).toEqual(as);
			}
		}
	});

	it.each(METRO_STYLES)("is the same a digit off when it's bent, with zones, in %s", (variant) => {
		const metro: Partial<TMetro> = {
			unravel: 0.3,
			slip: 0.2,
			melt: 0.2,
			relief: 0.3,
			zoneCount: 3,
		};

		for (const seed of [1, 2, 3, 4]) {
			for (const zoneVariety of [0, 0.7]) {
				const [less, as, more] = [1 - 1e-13, 1, 1 + 1e-13].map((by) =>
					looksOf(optionsOf({ ...metro, zoneVariety }, { variant, seed, size: 56 * by })),
				);
				expect(less).toEqual(as);
				expect(more).toEqual(as);
			}
		}
	});

	it.each(METRO_STYLES)("tells lines side by side apart by color in %s", (variant) => {
		for (const seed of [1, 2, 3, 4, 5, 6]) {
			const options = optionsOf({}, { variant, seed });
			const { lines } = metroLayoutFor(options);
			const colors = metroLineColors(options, lines);
			const at = new Map<string, number[]>();
			lines.forEach(({ route }, line) => {
				route.places.slice(1).forEach((place, i) => {
					const key = [String(route.places[i]), String(place)].sort().join(" ");
					at.set(key, [...(at.get(key) ?? []), line]);
				});
			});

			for (const side of at.values()) {
				expect(new Set(side.map((line) => colors[line])).size).toBe(side.length);
			}
		}
	});

	it.each(METRO_STYLES)("has its lines end at a station or well past the edge in %s", (variant) => {
		for (let seed = 1; seed <= 25; seed++) {
			const options = optionsOf({}, { variant, seed, count: 9 });
			const { maxX, maxY } = options.box;
			const { layout, spots, width } = metroPartsOf(options);
			layout.lines.forEach(({ route: { plan } }, line) => {
				const ends = [spots[line][0], spots[line][spots[line].length - 1]];

				for (const [i, [x, y]] of ends.entries()) {
					const inside = Math.min(x, maxX - x, y, maxY - y);
					expect(plan.isLoop || plan.endsInside[i] || inside < -width, `${seed}`).toBe(true);
				}
			});
		}
	});

	it.each(METRO_STYLES)(
		"has lines drift, never hop, to another side of a bundle in %s",
		(variant) => {
			for (let seed = 1; seed <= 40; seed++) {
				const { layout, spots } = metroPartsOf(optionsOf({}, { variant, seed, count: 9 }));
				const { grid, lines, stations } = layout;
				const marked = new Set(stations.map(({ place }) => String(place)));
				lines.forEach(({ route: { places }, slots }, line) => {
					for (let i = 2; i < slots.length - 1; i++) {
						// No bend may be near, since that turns too.
						const [before, , at, , after] = places
							.slice(i - 2, i + 3)
							.map((one) => grid.placeAt(...one));
						const [dx, dy] = [after[0] - before[0], after[1] - before[1]];
						const isStraight = [before, after].every(
							([x, y]) =>
								Math.abs(Math.hypot(x - at[0], y - at[1]) - Math.hypot(dx, dy) / 2) < 1e-6,
						);

						if (!isStraight || slots[i] === slots[i - 1] || marked.has(String(places[i]))) {
							continue;
						}

						const long = Math.hypot(dx, dy);
						const near = spots[line].filter(
							([x, y]) => Math.hypot(x - at[0], y - at[1]) < grid.step * 0.9,
						);
						const turned = near.slice(1).map(([x, y], k) => {
							const [px, py] = near[k];

							return Math.abs(dx * (y - py) - dy * (x - px)) / long / Math.hypot(x - px, y - py);
						});
						const isFar = Math.abs(slots[i] - slots[i - 1]) > 2;
						expect(Math.max(0, ...turned), `${seed} line ${line}`).toBeLessThan(isFar ? 0.8 : 0.6);
					}
				});
			}
		},
	);

	it("fills its interchanges light on a dark ground as on a light one", () => {
		for (const ground of ["#ffffff", "#000000", "#14213d"]) {
			const { fill, rim } = metroInks([ground, ...SEVEN]);
			expect(lightnessOf(fill)).toBeGreaterThan(0.85);
			expect(contrastOf(fill, rim)).toBeGreaterThan(4);
		}
	});

	it.each([
		[8000, 16],
		[16, 8000],
		[3, 3],
		[1, 1],
		[1200, 800],
	])("stands a picture of %i by %i with its settings at their ends", (maxX, maxY) => {
		const ends = [
			{ lineWidth: 1, mostTogether: 6, bundleGap: 2, cornerRounding: 1, stationShare: 1 },
			{ lineWidth: 0.02, mostTogether: 1, bundleGap: 0.02, cornerRounding: 0, stationShare: 0 },
			{ stationSize: 3, interchangeSize: 3, loopCount: 4, endsInside: 1, styledShare: 1 },
			{ trainShare: 1, nameShare: 1, zoneCount: 6, zoneStops: 1, rivers: [{ id: "r1" }] },
			{ bulge: 1, melt: 1, slip: 1, unravel: 1, relief: 1, zoneShape: "bands", zoneCount: 6 },
		];

		for (const metro of ends) {
			for (const size of [1, 60, 2000]) {
				const box = { minX: 0, minY: 0, maxX, maxY };
				const { shapes } = metroDrawn(
					optionsOf(MetroSchema.parse(metro), { box, size, count: 24 }),
				);
				expect(shapes.length).toBeGreaterThan(0);
				const points = shapes.reduce((sum, shape) => sum + shape.points.length, 0);
				expect(points, JSON.stringify({ metro, size })).toBeLessThan(200_000);
				expect(
					shapes.every(({ points }) =>
						points.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)),
					),
				).toBe(true);
			}
		}
	});

	it.each([[["#ffffff"]], [["#101014", "#ffcc00"]]])("makes do with the colors %j", (colors) => {
		for (const count of [1, 7]) {
			const looks = looksOf(optionsOf({}, { colors, count }));
			expect(looks.some(({ name }) => name === "Line 1")).toBe(true);
		}
	});

	it("draws the line above whole again where one goes over another", () => {
		const gaps = (crossings: "over" | "gap") =>
			looksOf(optionsOf({ crossings })).filter(({ name }) => name === "Gap");
		expect(gaps("over")).toHaveLength(0);
		expect(gaps("gap").length).toBeGreaterThan(0);
		const looks = looksOf(optionsOf({ crossings: "gap" }));
		const names = looks.map(({ name }) => name);
		const firstGap = names.indexOf("Gap");
		expect(names.slice(firstGap).some((name) => name.startsWith("Over"))).toBe(true);
		expect(names.slice(firstGap).some((name) => name.startsWith("Line"))).toBe(false);
	});
});

it.each(["red", "#f00", "no color", ""])(
	"draws a line of one's own in the color %j of a link",
	(color) => {
		const { metro } = PatternSettingsSchema.parse({
			kind: "metro",
			metro: {
				dealsHubs: false,
				hubs: [
					{ id: "a", x: 0.2, y: 0.5 },
					{ id: "b", x: 0.8, y: 0.5 },
				],
				lines: [{ id: "own", hubIds: ["a", "b"], color, style: "striped" }],
			},
		});
		expect(metro.lines[0].color).toMatch(/^#[0-9a-f]{6}$/);
		expect(() => metroDrawn(optionsOf(metro))).not.toThrow();
	},
);

it("takes no list with two of one id, or an id that no keyframe could name", () => {
	const isTaken = (own: object) => MetroSchema.safeParse(own).success;

	for (const list of ["hubs", "lines", "rivers"]) {
		expect(isTaken({ [list]: [{ id: "a" }, { id: "b" }] }), list).toBe(true);
		expect(isTaken({ [list]: [{ id: "a" }, { id: "a" }] }), list).toBe(false);
		expect(isTaken({ [list]: [{ id: "a.b" }] }), list).toBe(false);
	}
});
