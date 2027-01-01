import { describe, expect, it } from "vitest";

import type { TVec } from "#/lib/math";

import { bundlesOf, spotsOf } from "./metroBundles";
import { finestMetro, metroGridOf } from "./metroGrid";
import { hubsOf } from "./metroHubs";
import { metroLayoutFor } from "./metroLayout";
import { linePlansOf } from "./metroLines";
import { type IMetroRoute, MOST_WORK, metroRoutesOf } from "./metroRoutes";
import {
	type IMetroOptions,
	METRO_STYLES,
	MetroLineSchema,
	MetroSchema,
	type TMetro,
} from "./metroSchema";
import { stationsOf } from "./metroStations";

const BOXES = {
	wide: { minX: 0, minY: 0, maxX: 1920, maxY: 1080 },
	tall: { minX: 0, minY: 0, maxX: 1080, maxY: 1920 },
	square: { minX: 40, minY: -30, maxX: 1240, maxY: 1170 },
};

const optionsOf = (metro: Partial<TMetro> = {}, more: Partial<IMetroOptions> = {}) => ({
	box: BOXES.wide,
	colors: ["#ffffff", "#c8102e", "#0057b8", "#00843d"],
	size: 60,
	count: 7,
	angle: 0,
	seed: 1,
	flowShift: 0,
	variant: "interchange",
	metro: MetroSchema.parse(metro),
	...more,
});

const seedsTo = (most: number) => Array.from({ length: most }, (_, i) => i + 1);

const hubAt = (id: string, x: number, y: number) => ({ id, x, y, size: 1, isLabelled: true });

/** Three hubs put down by hand. */
const PLACED = {
	dealsHubs: false,
	hubs: [hubAt("h1", 0.3, 0.4), hubAt("h2", 0.55, 0.6), hubAt("h3", 0.75, 0.3)],
};

const along = ([ax, ay]: TVec, [bx, by]: TVec) => ax * bx + ay * by;

const fromTo = ([ax, ay]: TVec, [bx, by]: TVec): TVec => [bx - ax, by - ay];

describe("the grid of a Metro", () => {
	it.each([
		[1920, 1080],
		[1080, 1920],
		[8000, 16],
		[16, 8000],
		[3, 3],
	])("covers a picture of %i by %i with no more places than it may", (maxX, maxY) => {
		const box = { minX: 0, minY: 0, maxX, maxY };

		for (const variant of ["interchange", "sixty"]) {
			for (const angle of [0, 30, 45]) {
				const grid = metroGridOf(optionsOf({}, { box, size: 1, angle, variant }));
				expect(grid.columns * grid.rows).toBeLessThanOrEqual(6000);

				for (const corner of [
					[0, 0],
					[maxX, 0],
					[0, maxY],
					[maxX, maxY],
				] as TVec[]) {
					const [x, y] = grid.placeAt(...grid.nearest(corner));
					expect(Math.hypot(x - corner[0], y - corner[1])).toBeLessThan(grid.step * 1.5);
				}
			}
		}
	});

	it("takes the size it's given down to its finest", () => {
		expect(metroGridOf(optionsOf()).step).toBe(60);
		expect(metroGridOf(optionsOf({}, { size: 1 })).step).toBeCloseTo(
			finestMetro(optionsOf({}, { size: 1 })),
			6,
		);
	});
});

describe("the hubs of a Metro", () => {
	it.each(METRO_STYLES)("lie apart and inside in %s", (variant) => {
		for (const box of Object.values(BOXES)) {
			for (const seed of seedsTo(20)) {
				const options = optionsOf({}, { variant, seed, box });
				const grid = metroGridOf(options);
				const hubs = hubsOf(options, grid);
				expect(hubs.length).toBeGreaterThan(0);
				hubs.forEach(({ place }, i) => {
					expect(grid.isInside(...place)).toBe(true);

					for (const other of hubs.slice(i + 1)) {
						expect(grid.stepsBetween(place, other.place)).toBeGreaterThanOrEqual(3);
					}
				});
			}
		}
	});

	it("are the same each time, and others for another seed", () => {
		const dealt = (seed: number) => {
			const options = optionsOf({}, { seed });

			return hubsOf(options, metroGridOf(options));
		};
		expect(dealt(4)).toEqual(dealt(4));
		expect(dealt(4)).not.toEqual(dealt(5));
	});

	it("are those someone placed instead, once there are any", () => {
		const options = optionsOf(PLACED);
		const grid = metroGridOf(options);
		expect(hubsOf(options, grid).map(({ place }) => place)).toEqual([
			grid.nearest([576, 432]),
			grid.nearest([1056, 648]),
			grid.nearest([1440, 324]),
		]);
	});

	it("are one interchange where two lie on one spot", () => {
		const options = optionsOf({
			dealsHubs: false,
			hubs: [hubAt("a", 0.5, 0.5), hubAt("b", 0.5, 0.5)],
		});
		const hubs = hubsOf(options, metroGridOf(options));
		expect(hubs.map(({ ids }) => ids)).toEqual([["a", "b"]]);
	});
});

const plansOf = (options: IMetroOptions) => {
	const grid = metroGridOf(options);
	const hubs = hubsOf(options, grid);

	return { grid, hubs, plans: linePlansOf(options, grid, hubs) };
};

describe("which way the lines of a Metro go", () => {
	it.each(METRO_STYLES)("gives every hub of %s a line, and two where there are two", (variant) => {
		for (const seed of seedsTo(12)) {
			for (const count of [1, 2, 7, 24]) {
				for (const metro of [
					{},
					PLACED,
					{ dealsHubs: false, hubs: [hubAt("a", -1, 2), hubAt("b", 0.4, 0.5), hubAt("c", 2, -1)] },
				]) {
					const { hubs, plans } = plansOf(optionsOf(metro, { variant, seed, count }));
					expect(plans.length).toBe(count);
					hubs.forEach((_, i) => {
						const served = plans.filter((plan) => plan.hubs.includes(i)).length;
						expect(served).toBeGreaterThanOrEqual(Math.min(count, 2));
					});
				}
			}
		}
	});

	it.each(METRO_STYLES)("never doubles back in %s", (variant) => {
		for (const seed of seedsTo(12)) {
			const { grid, plans } = plansOf(optionsOf({}, { variant, seed }));

			for (const { stops, isLoop } of plans) {
				if (isLoop) {
					continue;
				}

				const spots = stops.map((stop) => grid.unitsOf(...stop));
				const way = fromTo(spots[0], spots[spots.length - 1]);

				for (let i = 1; i < spots.length; i++) {
					expect(along(fromTo(spots[i - 1], spots[i]), way)).toBeGreaterThan(0);
				}
			}
		}
	});

	it("leaves the lines there are alone when there's one more, once every hub has two", () => {
		for (const seed of seedsTo(12)) {
			for (const count of [6, 11, 16]) {
				const [fewer, more] = [count, count + 1].map(
					(lines) => plansOf(optionsOf(PLACED, { seed, count: lines })).plans,
				);
				expect(more.slice(0, count)).toEqual(fewer);
			}
		}
	});

	it("follows the hubs a line of one's own names, in order", () => {
		const line = { id: "own", hubIds: ["h3", "h1"], isLoop: false };
		const { plans, hubs } = plansOf(
			optionsOf({ ...PLACED, lines: [line] } as Partial<TMetro>, { count: 2 }),
		);
		expect(plans[0].id).toBe("own");
		expect(plans[0].hubs).toEqual([2, 0]);
		expect(plans[0].stops).toContainEqual(hubs[2].place);
		expect(plans).toHaveLength(3);
	});

	it("runs a loop round its hubs", () => {
		const { plans } = plansOf(optionsOf({}, { variant: "orbital" }));
		expect(plans[0].isLoop).toBe(true);
		expect(plans[0].hubs.length).toBeGreaterThanOrEqual(3);
	});
});

const routed = new Map<string, ReturnType<typeof plansOf> & { routes: IMetroRoute[] }>();

/** The routes of a Metro, found once for all that's asked of them. */
const routesOf = (options: IMetroOptions, work = { steps: 0 }) => {
	const key = JSON.stringify(options);
	const known = routed.get(key);

	if (known) {
		return known;
	}

	const planned = plansOf(options);
	const { grid, hubs, plans } = planned;
	const found = { ...planned, routes: metroRoutesOf(options, grid, hubs, plans, work) };
	routed.set(key, found);

	return found;
};

/** The ways a route goes, by their place among its lattice's steps. */
const waysOf = (places: TVec[], steps: TVec[]) =>
	places
		.slice(1)
		.map(([c, r], i) =>
			steps.findIndex(([x, y]) => x === c - places[i][0] && y === r - places[i][1]),
		);

const trackOf = (a: TVec, b: TVec) => [a.join(), b.join()].sort().join(" ");

describe("the way each line of a Metro takes", () => {
	it.each(METRO_STYLES)("keeps to the rules of its lattice in %s", (variant) => {
		for (const box of Object.values(BOXES)) {
			for (const seed of seedsTo(12)) {
				const options = optionsOf({}, { variant, seed, box });
				const { grid, hubs, routes } = routesOf(options);
				const ways = grid.lattice.steps.length;
				const lines = new Map<string, number>();
				expect(routes.length).toBeGreaterThan(0);

				for (const { plan, places } of routes) {
					const gone = waysOf(places, grid.lattice.steps);
					expect(gone).not.toContain(-1);
					gone.forEach((way, i) => {
						const turned = i === 0 ? 0 : (way - gone[i - 1] + ways) % ways;
						expect([0, 1, ways - 1]).toContain(turned);
					});
					const once = plan.isLoop ? places.slice(1) : places;
					expect(new Set(once.map(String)).size).toBe(once.length);

					for (const hub of plan.hubs) {
						expect(places).toContainEqual(hubs[hub].place);
					}

					places.slice(1).forEach((place, i) => {
						const track = trackOf(places[i], place);
						lines.set(track, (lines.get(track) ?? 0) + 1);
					});
				}

				expect(Math.max(...lines.values())).toBeLessThanOrEqual(options.metro.mostTogether);
			}
		}
	});

	it.each(METRO_STYLES)("never goes far out of its way in %s", (variant) => {
		for (const seed of seedsTo(12)) {
			const { grid, routes } = routesOf(optionsOf({}, { variant, seed }));

			for (const { plan, places } of routes) {
				if (plan.isLoop) {
					continue;
				}

				const at = plan.stops.map((stop) =>
					places.findIndex((place) => String(place) === String(stop)),
				);

				for (let i = 1; i < at.length; i++) {
					const least = grid.stepsBetween(plan.stops[i - 1], plan.stops[i]);
					expect(at[i] - at[i - 1]).toBeLessThanOrEqual(least * 1.35 + 3);
				}
			}
		}
	});

	it.each(METRO_STYLES)("goes on for a while before it turns again in %s", (variant) => {
		const runs = seedsTo(12).flatMap((seed) => {
			const { grid, routes } = routesOf(optionsOf({}, { variant, seed }));

			return routes.flatMap(({ places }) => {
				const ways = waysOf(places, grid.lattice.steps);
				const turns = ways.flatMap((way, i) => (i > 0 && way !== ways[i - 1] ? [i] : []));

				return turns.slice(1).map((at, i) => at - turns[i]);
			});
		});
		expect(Math.min(...runs)).toBeGreaterThanOrEqual(3);
		expect(runs.filter((run) => run < 4).length / runs.length).toBeLessThan(0.35);
	});

	it.each(METRO_STYLES)("hardly ever leaves a line to join it again in %s", (variant) => {
		let [pairs, apart] = [0, 0];

		for (const seed of seedsTo(12)) {
			const { routes } = routesOf(optionsOf({}, { variant, seed }));
			const straight = routes.filter(({ plan }) => !plan.isLoop);

			straight.forEach(({ places }, i) => {
				for (const other of straight.slice(i + 1)) {
					const tracks = new Set(
						other.places.slice(1).map((place, k) => trackOf(other.places[k], place)),
					);
					const isShared = places.slice(1).map((place, k) => tracks.has(trackOf(places[k], place)));
					const stretches = isShared.filter((is, k) => is && !isShared[k - 1]).length;
					pairs += Number(stretches > 0);
					apart += Number(stretches > 1);
				}
			});
		}

		expect(apart).toBeLessThanOrEqual(pairs * 0.05);
	});

	it.each(METRO_STYLES)("never ends just after a bend in %s", (variant) => {
		for (const seed of seedsTo(12)) {
			const { grid, routes } = routesOf(optionsOf({}, { variant, seed }));

			for (const { plan, places } of routes) {
				const ways = waysOf(places, grid.lattice.steps);

				for (const [i, gone] of [ways, [...ways].reverse()].entries()) {
					const last = gone.findIndex((way) => way !== gone[0]);

					if (plan.endsInside[i] && last !== -1) {
						expect(last).toBeGreaterThanOrEqual(3);
					}
				}
			}
		}
	});

	it("keeps a ring inside a tall, narrow picture, with room on both sides", () => {
		const box = { minX: 0, minY: 0, maxX: 1080, maxY: 2340 };

		for (const seed of seedsTo(12)) {
			const { grid, routes } = routesOf(optionsOf({}, { variant: "orbital", seed, box, size: 84 }));
			const loop = routes.find(({ plan }) => plan.isLoop);
			const xs = (loop?.places ?? []).map((place) => grid.placeAt(...place)[0]);
			expect(Math.min(...xs)).toBeGreaterThan(84);
			expect(Math.max(...xs)).toBeLessThan(1080 - 84);
		}
	});

	it("has a loop round every orbital map", () => {
		for (const box of Object.values(BOXES)) {
			for (const seed of seedsTo(20)) {
				const { routes } = routesOf(optionsOf({}, { variant: "orbital", seed, box }));
				const loop = routes.find(({ plan }) => plan.isLoop);
				const ways = waysOf(loop?.places ?? [], metroGridOf(optionsOf({}, { box })).lattice.steps);
				// A clean ring has eight sides, and never bends the other way.
				const sides = ways.filter((way, i) => i === 0 || way !== ways[i - 1]);
				expect(new Set(sides).size).toBe(8);
				expect(sides.length).toBeLessThanOrEqual(9);
			}
		}
	});

	it("is found for nearly every line", () => {
		const found = METRO_STYLES.flatMap((variant) =>
			seedsTo(12).map((seed) => {
				const { plans, routes } = routesOf(optionsOf({}, { variant, seed }));

				return routes.length / plans.length;
			}),
		);
		expect(found.reduce((sum, share) => sum + share, 0) / found.length).toBeGreaterThan(0.95);
	});

	it("stays as it is when there's one more line", () => {
		for (const seed of seedsTo(8)) {
			const [fewer, more] = [7, 8].map(
				(count) => routesOf(optionsOf(PLACED, { seed, count })).routes,
			);
			expect(more.slice(0, fewer.length)).toEqual(fewer);
		}
	});

	it("leaves out the lines there's no room for", () => {
		const one = { dealsHubs: false, hubs: [hubAt("a", 0.5, 0.5)], mostTogether: 1 };
		const { plans, routes } = routesOf(optionsOf(one, { count: 24 }));
		expect(routes.length).toBeGreaterThan(0);
		expect(routes.length).toBeLessThan(plans.length);
		const tracks = routes.flatMap(({ places }) =>
			places.slice(1).map((place, i) => trackOf(places[i], place)),
		);
		expect(new Set(tracks).size).toBe(tracks.length);
	});

	it.each(METRO_STYLES.filter((one) => one !== "calm"))(
		"leaves room for the other lines when several are rings in %s",
		(variant) => {
			for (const seed of seedsTo(3)) {
				const options = optionsOf({ loopCount: 4 }, { size: 30, count: 12, variant, seed });
				const { routes } = routesOf(options);
				const others = routes.filter(({ plan }) => !plan.isLoop);
				expect(others.length, `${seed}`).toBeGreaterThanOrEqual(7);
			}
		},
	);

	it("never takes more work than it may", () => {
		const box = { minX: 0, minY: 0, maxX: 3000, maxY: 2000 };
		const work = { steps: 0 };
		const hubs = Array.from({ length: 16 }, (_, i) =>
			hubAt(`h${i}`, ((i * 7) % 16) / 16, ((i * 5) % 11) / 11),
		);
		routesOf(optionsOf({ dealsHubs: false, hubs }, { box, size: 1, count: 24 }), work);
		expect(work.steps).toBeGreaterThan(0);
		expect(work.steps).toBeLessThanOrEqual(MOST_WORK);
	});
});

/** A route drawn by hand: from a place, so many steps each way in turn (0 is right, 2 is down). */
const drawn = (from: TVec, runs: [way: number, steps: number][], steps: TVec[]): IMetroRoute => {
	const places = [from];

	for (const [way, many] of runs) {
		for (let i = 0; i < many; i++) {
			const [c, r] = places[places.length - 1];
			places.push([c + steps[way][0], r + steps[way][1]]);
		}
	}

	return {
		places,
		plan: { id: "", stops: [], hubs: [], isLoop: false, isOwn: false, endsInside: [false, false] },
	};
};

const near = (a: TVec, b: TVec) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe("lines of a Metro side by side", () => {
	const grid = metroGridOf(optionsOf());
	const { steps } = grid.lattice;
	/** Three that come in from above, straight and below, go on together and part the same way. */
	const fan = [
		drawn(
			[8, 6],
			[
				[1, 4],
				[0, 8],
				[7, 4],
			],
			steps,
		),
		drawn([8, 10], [[0, 16]], steps),
		drawn(
			[8, 14],
			[
				[7, 4],
				[0, 8],
				[1, 4],
			],
			steps,
		),
	];

	it("lie in the order they come and go in", () => {
		const { lines, made } = bundlesOf(fan, [], grid);
		expect(lines.map(({ slots }) => slots[6])).toEqual([-1, 0, 1]);
		expect(made).toEqual([]);
		expect(new Set(lines[0].slots).size).toBe(1);
	});

	it("lie in the same order whichever way one of them goes", () => {
		const back = { ...fan[0], places: [...fan[0].places].reverse() };
		const { lines } = bundlesOf([back, fan[1], fan[2]], [], grid);
		expect(lines.map(({ slots }) => slots[6])).toEqual([1, 0, 1]);
	});

	it("change sides once, at an interchange made for it", () => {
		const crossing = [
			drawn(
				[8, 6],
				[
					[1, 4],
					[0, 8],
					[1, 4],
				],
				steps,
			),
			drawn(
				[8, 14],
				[
					[7, 4],
					[0, 8],
					[7, 4],
				],
				steps,
			),
		];
		const { lines, made } = bundlesOf(crossing, [], grid);
		expect(made).toHaveLength(1);
		expect(made[0].lines).toEqual([0, 1]);
		expect(lines[0].slots[4]).toBe(-0.5);
		expect(lines[0].slots[11]).toBe(0.5);
	});

	it.each(METRO_STYLES)(
		"have a slot each, and change it only at a marker or near one, in %s",
		(variant) => {
			for (const box of Object.values(BOXES)) {
				for (const seed of seedsTo(12)) {
					const { grid: on, hubs, routes } = routesOf(optionsOf({}, { variant, seed, box }));
					const { lines, made } = bundlesOf(routes, hubs, on);
					const isNearMarker = (at: TVec) =>
						[...hubs, ...made].some(({ place }) => on.stepsBetween(place, at) < 3);
					const taken = new Map<string, number[]>();

					for (const { route, slots } of lines) {
						slots.forEach((slot, i) => {
							const [a, b] = [route.places[i], route.places[i + 1]];

							if (i > 0 && !isNearMarker(a)) {
								expect(slot).toBe(slots[i - 1]);
							}

							const isForward = on.indexOf(a) < on.indexOf(b);
							const key = trackOf(a, b);
							taken.set(key, [...(taken.get(key) ?? []), isForward ? slot : -slot]);
						});
					}

					for (const slots of taken.values()) {
						const inOrder = [...slots].sort((a, b) => a - b);
						inOrder.forEach((slot, i) => {
							expect(Math.abs(slot)).toBeLessThanOrEqual(2);

							if (i > 0) {
								expect(slot - inOrder[i - 1]).toBe(1);
							}
						});
					}
				}
			}
		},
	);

	it("change slots on the marker's own line, and nowhere off it", () => {
		const [route] = [drawn([8, 6], [[1, 10]], steps)];
		const slots = [...Array(5).fill(-1), ...Array(5).fill(2)];
		const pitch = 18;
		// The marker stands upright, across a track that runs level.
		const marker = new Map([[String(route.places[5]), 0]]);
		const spots = spotsOf(
			{ route, slots, together: slots.map(() => 1) },
			grid,
			{ pitch, rounding: 0.6 },
			marker,
		);
		const [x] = grid.placeAt(...route.places[5]);

		for (const [i, [a]] of spots.entries()) {
			const [b] = spots[i + 1] ?? [a];
			const isSteep =
				i < spots.length - 1 && Math.abs(spots[i + 1][1] - spots[i][1] - (b - a)) > 1e-6;

			if (isSteep) {
				expect(Math.abs(a - x)).toBeLessThan(pitch * 0.35);
				expect(Math.abs(b - x)).toBeLessThan(pitch * 0.35);
			}
		}
	});

	it("keep as far apart round a bend as beside each other", () => {
		const bend = [0, 1, 2].map(() =>
			drawn(
				[8, 6],
				[
					[0, 8],
					[1, 8],
					[2, 4],
				],
				steps,
			),
		);
		const { lines } = bundlesOf(bend, [], grid);
		const pitch = 18;
		const spots = lines.map((line) => spotsOf(line, grid, { pitch, rounding: 0.6 }));

		for (const [one, other] of [
			[0, 1],
			[1, 2],
		]) {
			const ends = [spots[other][0], spots[other][spots[other].length - 1]];

			for (const at of spots[one]) {
				if (ends.some((end) => near(at, end) < pitch * 2)) {
					continue;
				}

				const gaps = spots[other].slice(1).map((b, i) => {
					const a = spots[other][i];
					const [dx, dy] = fromTo(a, b);
					const share = Math.min(
						Math.max(along(fromTo(a, at), [dx, dy]) / (dx * dx + dy * dy || 1), 0),
						1,
					);

					return near(at, [a[0] + dx * share, a[1] + dy * share]);
				});
				expect(Math.min(...gaps)).toBeGreaterThan(pitch * 0.98);
				expect(Math.min(...gaps)).toBeLessThan(pitch * 1.02);
			}
		}
	});
});

describe("the stations of a Metro", () => {
	it.each(METRO_STYLES)("are at every hub and every end inside in %s", (variant) => {
		for (const box of Object.values(BOXES)) {
			for (const seed of seedsTo(6)) {
				const options = optionsOf({}, { variant, seed, box });
				const { grid, hubs, routes } = routesOf(options);
				const bundles = bundlesOf(routes, hubs, grid);
				const stations = stationsOf(grid, hubs, bundles);
				const marked = stations.map(({ place }) => place);

				for (const { place } of [...hubs, ...bundles.made]) {
					const isUsed =
						routes.filter(({ places }) => places.some((one) => String(one) === String(place)))
							.length > 1;
					expect(marked.some((one) => String(one) === String(place))).toBe(isUsed);
				}

				for (const { plan, places } of routes) {
					[places[0], places[places.length - 1]].forEach((place, i) => {
						if (plan.endsInside[i]) {
							expect(marked).toContainEqual(place);
						}
					});
				}
			}
		}
	});
});

describe("a Metro's layout", () => {
	it.each(["trunk", "corridor"])("keeps its lines however it's turned, in %s", (variant) => {
		for (const angle of [30, 45, 90, 200]) {
			for (const seed of [19, 45, 79, 141]) {
				const { lines } = metroLayoutFor(optionsOf({}, { variant, seed, angle, count: 8 }));
				expect(lines.length, `${angle} ${seed}`).toBeGreaterThanOrEqual(6);
			}
		}
	});

	it.each(METRO_STYLES)("has no two interchanges right beside each other in %s", (variant) => {
		for (const seed of seedsTo(12)) {
			const { grid, stations } = metroLayoutFor(optionsOf({}, { variant, seed }));
			const met = stations.filter(({ kind }) => kind === "interchange");

			met.forEach(({ place }, i) => {
				for (const other of met.slice(i + 1)) {
					expect(grid.stepsBetween(place, other.place)).toBeGreaterThanOrEqual(3);
				}
			});
		}
	});

	it.each(METRO_STYLES)("has no interchange of one line in %s", (variant) => {
		for (const seed of seedsTo(12)) {
			for (const { kind, lines } of metroLayoutFor(optionsOf({}, { variant, seed })).stations) {
				expect(lines.length).toBeGreaterThanOrEqual(kind === "interchange" ? 2 : 1);
			}
		}
	});

	it("is kept until something changes that lays it out", () => {
		const options = optionsOf();
		const first = metroLayoutFor(options);
		const same: Partial<IMetroOptions>[] = [
			{ colors: ["#000000", "#ffffff"] },
			{ flowShift: 0.4 },
			{ metro: { ...options.metro, lineWidth: 0.4, stationShare: 1, cornerRounding: 0 } },
		];

		for (const more of same) {
			expect(metroLayoutFor({ ...options, ...more })).toBe(first);
		}

		const other: Partial<IMetroOptions>[] = [
			{ seed: 2 },
			{ angle: 30 },
			{ metro: { ...options.metro, straightness: 0 } },
		];

		for (const more of other) {
			expect(metroLayoutFor({ ...options, ...more })).not.toBe(first);
		}
	});
});

describe("a Metro laid out once", () => {
	const hubs = [hubAt("a", 0.2, 0.3), hubAt("b", 0.5, 0.5), hubAt("c", 0.8, 0.6)];
	const line = MetroLineSchema.parse({ id: "own", hubIds: ["a", "b", "c"] });
	const laid = (metro: Partial<TMetro>) =>
		metroLayoutFor(optionsOf({ dealsHubs: false, hubs, lines: [line], ...metro }));

	it.each([
		["a hub's size", { hubs: [{ ...hubs[0], size: 2 }, hubs[1], hubs[2]] }],
		["a hub's name", { hubs: [{ ...hubs[0], isLabelled: false }, hubs[1], hubs[2]] }],
		["a hub still at its place", { hubs: [{ ...hubs[0], x: 0.2001 }, hubs[1], hubs[2]] }],
		["a line's look", { lines: [{ ...line, color: "#ff0000", style: "dashed", width: 0.5 }] }],
	] as [string, Partial<TMetro>][])("isn't laid out again for %s", (_name, metro) => {
		expect(laid(metro)).toBe(laid({}));
	});

	it.each([
		["a hub elsewhere", { hubs: [{ ...hubs[0], x: 0.4 }, hubs[1], hubs[2]] }],
		["a line through fewer", { lines: [{ ...line, hubIds: ["a", "b"] }] }],
		["a line that's a loop", { lines: [{ ...line, isLoop: true }] }],
	] as [string, Partial<TMetro>][])("is laid out again for %s", (_name, metro) => {
		expect(laid(metro)).not.toBe(laid({}));
	});
});
