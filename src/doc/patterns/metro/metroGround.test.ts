import { describe, expect, it, vi } from "vitest";

import { contrastOf, labOf, lightnessOf } from "#/lib/color";
import { mod, type TVec } from "#/lib/math";

import { metroDrawn } from "./metro";
import { bandCornersOf } from "./metroBands";
import { courseOf, groundInks, groundOf } from "./metroGround";
import { metroLayoutFor } from "./metroLayout";
import { type IMetroOptions, METRO_STYLES, MetroRiverSchema, MetroSchema } from "./metroSchema";
import { zoneCornersOf } from "./metroZones";

const optionsOf = (metro: object = {}, more: Partial<IMetroOptions> = {}): IMetroOptions => ({
	box: { minX: 0, minY: 0, maxX: 1200, maxY: 800 },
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
const riverOf = (more: object = {}) => MetroRiverSchema.parse({ id: "a", ...more });
const groundFor = (options: IMetroOptions) => groundOf(options, metroLayoutFor(options));
const namesOf = (options: IMetroOptions) => metroDrawn(options).shapes.map(({ name }) => name);

const isWithin = ([x, y]: TVec, outline: TVec[]) =>
	outline.reduce((isIn, [ax, ay], i) => {
		const [bx, by] = outline[(i + 1) % outline.length];
		const isPast = ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay);

		return isPast ? !isIn : isIn;
	}, false);

describe("the ground of a Metro", () => {
	it("is bare until something is put on it", () => {
		expect(groundFor(optionsOf())).toEqual({ zones: [], rivers: [] });
	});

	it.each(METRO_STYLES)("has rivers that run the lattice's ways in %s", (variant) => {
		for (const turn of [0, 20]) {
			const options = optionsOf({}, { variant, angle: turn });
			const { grid } = metroLayoutFor(options);
			const ways = grid.lattice.steps.map(([x, y]) => {
				const [[ax, ay], [bx, by]] = [grid.placeAt(5, 5), grid.placeAt(5 + x, 5 + y)];

				return Math.atan2(by - ay, bx - ax);
			});

			for (const angle of [0, 50, 130, 275]) {
				const course = courseOf(options, grid, riverOf({ angle, bend: 1 }), 0);
				expect(course.length).toBeGreaterThan(2);

				for (const [i, [x, y]] of course.slice(1).entries()) {
					const way = Math.atan2(y - course[i][1], x - course[i][0]);
					const off = ways.map((one) => Math.abs(Math.sin((way - one) / 2)));
					expect(Math.min(...off)).toBeLessThan(1e-6);
				}

				for (const [x, y] of [course[0], course[course.length - 1]]) {
					expect(x < 0 || y < 0 || x > 1200 || y > 800).toBe(true);
				}
			}
		}
	});

	it("has rivers between the rows of places, so none lies along under a line", () => {
		for (const y of [0.3, 0.41, 0.5, 0.66]) {
			const options = optionsOf();
			const { grid } = metroLayoutFor(options);
			const course = courseOf(options, grid, riverOf({ y, bend: 1 }), 0);

			for (const [i, [x, at]] of course.slice(1).entries()) {
				if (Math.abs(at - course[i][1]) < 1e-6 && Math.abs(x - course[i][0]) > 1) {
					const rows = (at - grid.placeAt(0, 0)[1]) / grid.step;
					expect(Math.abs(rows - Math.round(rows))).toBeCloseTo(0.5, 6);
				}
			}
		}
	});

	it.each(METRO_STYLES)("has bands that step along the lattice's ways in %s", (variant) => {
		for (const seed of [1, 2, 3, 4, 5, 6]) {
			for (const zoneVariety of [0, 1]) {
				const options = optionsOf(
					{ zoneCount: 3, zoneShape: "bands", zoneVariety },
					{ variant, seed, angle: 20 },
				);
				const layout = metroLayoutFor(options);
				const { grid, hubs } = layout;
				const zones = bandCornersOf(options, layout);
				const ways = grid.lattice.steps.map(([x, y]) => {
					const [[ax, ay], [bx, by]] = [grid.placeAt(5, 5), grid.placeAt(5 + x, 5 + y)];

					return Math.atan2(by - ay, bx - ax);
				});
				expect(zones).toHaveLength(3);
				expect(hubs.every(({ place }) => isWithin(grid.placeAt(...place), zones[0]))).toBe(true);

				zones.forEach((zone, k) => {
					for (const [i, [x, y]] of zone.entries()) {
						const [fromX, fromY] = zone[mod(i - 1, zone.length)];
						const way = Math.atan2(y - fromY, x - fromX);
						const off = ways.map((one) => Math.abs(Math.sin((way - one) / 2)));
						expect(Math.min(...off)).toBeLessThan(1e-6);
					}

					expect(k === 0 || zones[k - 1].every((at) => isWithin(at, zone))).toBe(true);
				});
			}
		}
	});

	it("keeps a river as wide as it's set to where it runs straight", () => {
		const [river] = groundFor(optionsOf({ rivers: [riverOf({ width: 0.1, bend: 0 })] })).rivers;
		const ys = river.map(([, y]) => y);
		expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(80, 6);
	});

	it.each(METRO_STYLES)("has each zone wholly inside the next in %s", (variant) => {
		for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
			for (const zoneVariety of [0, 0.5, 1]) {
				const options = optionsOf({ zoneCount: 6, zoneVariety }, { variant, seed });
				const { zones } = groundFor(options);
				expect(zones).toHaveLength(7);

				for (const [i, zone] of zones.slice(2).entries()) {
					expect(zone.every((at) => isWithin(at, zones[i + 1]))).toBe(true);
				}
			}
		}
	});

	it.each(METRO_STYLES)("has zones whose sides run the lattice's ways in %s", (variant) => {
		const options = optionsOf({ zoneCount: 4, zoneVariety: 1 }, { variant, angle: 20 });
		const layout = metroLayoutFor(options);
		const { grid } = layout;
		const ways = grid.lattice.steps.map(([x, y]) => {
			const [[ax, ay], [bx, by]] = [grid.placeAt(5, 5), grid.placeAt(5 + x, 5 + y)];

			return Math.atan2(by - ay, bx - ax);
		});

		for (const zone of zoneCornersOf(options, layout)) {
			for (const [i, [x, y]] of zone.entries()) {
				const [fromX, fromY] = zone[mod(i - 1, zone.length)];
				const way = Math.atan2(y - fromY, x - fromX);
				const off = ways.map((one) => Math.abs(Math.sin((way - one) / 2)));
				expect(Math.min(...off)).toBeLessThan(1e-6);
			}
		}
	});

	it("leaves zones in place as more are put round them", () => {
		const [few, many] = [3, 6].map(
			(zoneCount) => groundFor(optionsOf({ zoneCount, zoneVariety: 1 })).zones,
		);
		expect(many.slice(-3)).toEqual(few.slice(-3));
	});

	it.each(METRO_STYLES)(
		"has zones of a few long sides, every hub in the middle one, in %s",
		(variant) => {
			for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
				const options = optionsOf({ zoneCount: 3, zoneVariety: 1 }, { variant, seed });
				const layout = metroLayoutFor(options);
				const { grid, hubs } = layout;
				const zones = zoneCornersOf(options, layout);

				for (const zone of zones) {
					expect(zone.length).toBeLessThanOrEqual(8);

					for (const [i, [x, y]] of zone.entries()) {
						const [fromX, fromY] = zone[mod(i - 1, zone.length)];
						expect(Math.hypot(x - fromX, y - fromY)).toBeGreaterThan(grid.step * 2);
					}
				}

				expect(hubs.every(({ place }) => isWithin(grid.placeAt(...place), zones[0]))).toBe(true);
			}
		},
	);

	it("leaves the middle zone as clear as the page, and tints those round it", () => {
		const ground = "#ffffff";
		const { zone } = groundInks([ground, "#c8102e"], MetroSchema.parse({}));
		expect(zone(0)).toBe(ground);
		expect(lightnessOf(zone(1))).toBeLessThan(lightnessOf(zone(0)));
		expect(lightnessOf(zone(2))).toBeLessThan(lightnessOf(zone(1)));
	});

	it("lies under the lines and moves none of them", () => {
		const isLine = (name: string) => /^Line \d+$/.test(name);
		const rivers = [riverOf(), riverOf({ id: "b", angle: 90 })];
		const names = namesOf(optionsOf({ rivers, zoneCount: 4 }));
		const last = ["Zone", "River"].map((name) => names.lastIndexOf(name));
		expect(last[0]).toBeGreaterThan(0);
		expect(last[1]).toBeGreaterThan(last[0]);
		expect(names.findIndex(isLine)).toBeGreaterThan(last[1]);
		const linesOf = (options: IMetroOptions) =>
			metroDrawn(options)
				.shapes.filter(({ name }) => isLine(name))
				.map(({ points }) => points.map(({ x, y }) => [x, y]));
		expect(linesOf(optionsOf({ rivers, zoneCount: 4 }))).toEqual(linesOf(optionsOf()));
	});

	it("stays so near the picture's ground that lines are read on it", () => {
		for (const colors of [
			["#ffffff", "#c8102e", "#0057b8"],
			["#000000", "#ff453a", "#0a84ff"],
			["#f5f0e4", "#1a1b20"],
			["#ffffff"],
		]) {
			const { zone, river } = groundInks(colors, MetroSchema.parse({}));

			for (const ink of [zone(1), river]) {
				expect(contrastOf(ink, colors[0])).toBeGreaterThan(1.02);
				expect(contrastOf(ink, colors[0])).toBeLessThan(2.2);
			}
		}
	});

	it("shows as well on a black ground as on a white one", () => {
		for (const ground of ["#000000", "#ffffff", "#2a1638"]) {
			const inks = groundInks([ground, "#ff453a", "#0a84ff", "#30d158"], MetroSchema.parse({}));

			for (const ink of [inks.zone(1), inks.river]) {
				expect(Math.abs(lightnessOf(ink) - lightnessOf(ground))).toBeGreaterThan(0.035);
			}
		}
	});

	it("has rivers of a blue or a teal before a purple", () => {
		const { river } = groundInks(
			["#dff3ea", "#0f6b55", "#8a5a9e", "#4aa3a2", "#f0a93b"],
			MetroSchema.parse({ riverStrength: 1 }),
		);
		expect(labOf(river)[1]).toBeLessThan(0);
	});

	it.each([
		[8000, 16],
		[16, 8000],
		[1, 1],
	])("stands a picture of %i by %i with its settings at their ends", (maxX, maxY) => {
		for (const width of [0.01, 1]) {
			for (const angle of [33, 250]) {
				const metro = {
					rivers: [riverOf({ width, bend: 1, x: -1, y: 2, angle })],
					...{ zoneCount: 8, zoneStops: 8, zoneVariety: 1 },
				};
				const options = optionsOf(metro, { box: { minX: 0, minY: 0, maxX, maxY } });
				const spots = metroDrawn(options).shapes.flatMap(({ points }) =>
					points.map(({ x, y }): TVec => [x, y]),
				);
				expect(spots.flat().every(Number.isFinite)).toBe(true);
				expect(spots.length).toBeLessThan(60_000);
			}
		}
	});
});

it("looks through few places for the most bands on the finest map, however long the picture", () => {
	for (const [maxX, maxY] of [
		[8000, 16],
		[16, 8000],
		[1920, 1080],
	]) {
		const box = { minX: 0, minY: 0, maxX, maxY };
		const options = optionsOf(
			{ zoneShape: "bands", zoneCount: 8, zoneStops: 8 },
			{ box, size: 1, count: 24 },
		);
		const layout = metroLayoutFor(options);
		const asked = vi.spyOn(Math, "atan2");
		expect(bandCornersOf(options, layout)).toHaveLength(8);
		expect(asked.mock.calls.length, `${maxX} x ${maxY}`).toBeLessThan(450_000);
		asked.mockRestore();
	}
});
