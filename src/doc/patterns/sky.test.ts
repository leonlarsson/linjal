import { describe, expect, it } from "vitest";

import type { ISize } from "#/lib/size";

import { NOTHING_HELD, shuffled, thrownFrom } from "./holds";
import { withMood } from "./moods";
import { PatternMotionSchema } from "./motion/patternMotion";
import { motionAfterThrow, withMovingSkyKept } from "./motion/usingPresets";
import type { TPatternSettings } from "./patternSchema";
import { randomPattern } from "./random";
import { skylineOf } from "./ridgelines/land";
import { ORB_SETTINGS, type TOrb } from "./ridgelines/ridgelineSettings";
import { placedListsOf } from "./settings/itemLists";
import { startingSettingsOf } from "./settings/simple";
import { withSkyKeptInSight, withSkyPlacedAnew } from "./sky";
import { variationAt } from "./variations";

const PICTURES = [
	{ width: 1920, height: 1080 },
	{ width: 1170, height: 2532 },
];
const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);

const skylines = new WeakMap<TPatternSettings, (x: number) => number>();

/** How much of an orb is over the land and in the picture, counted square by square. */
const seenOf = (
	settings: TPatternSettings,
	orb: TOrb,
	{ width, height }: (typeof PICTURES)[number],
) => {
	const box = { minX: 0, minY: 0, maxX: width, maxY: height };
	// Each settings are asked about in one picture only.
	const skyline = skylines.get(settings) ?? skylineOf({ ...settings, box });
	skylines.set(settings, skyline);
	const radius = (orb.size * Math.min(width, height)) / 2;
	let [seen, all] = [0, 0];

	for (let i = -15; i <= 15; i++) {
		for (let k = -15; k <= 15; k++) {
			const [x, y] = [orb.x * width + (i / 15) * radius, orb.y * height + (k / 15) * radius];

			if (i * i + k * k <= 225) {
				all++;
				seen += x >= 0 && x <= width && y >= 0 && y < skyline(x) ? 1 : 0;
			}
		}
	}

	return seen / all;
};
/** The least there is to see of any in a sky. */
const leastSeen = (settings: TPatternSettings, picture: (typeof PICTURES)[number]) =>
	Math.min(...settings.ridgelines.orbs.map((orb) => seenOf(settings, orb, picture)));

const start = startingSettingsOf("ridgelines");
const [first] = start.ridgelines.orbs;
/** A land with a planet and a moon someone placed. */
const placed: TPatternSettings = {
	...start,
	ridgelines: {
		...start.ridgelines,
		orbs: [
			{ ...first, id: "o1", size: 0.4, x: 0.3, y: 0.24, tone: 0.5, isPlaced: true },
			{ ...first, id: "o2", size: 0.1, x: 0.7, y: 0.16, style: "lines", isPlaced: true },
		],
	},
};
/** The land another seed gives, under the sky of these settings. */
const underNewLand = (settings: TPatternSettings, seed: number, size?: ISize): TPatternSettings => {
	const { ridgelines, ...land } = randomPattern(seed, "ridgelines");
	const { orbs } = settings.ridgelines;

	return withSkyPlacedAnew({ ...land, ridgelines: { ...ridgelines, orbs } }, size);
};
const withoutPlaces = ({ ridgelines }: TPatternSettings) =>
	ridgelines.orbs.map(({ x: _x, y: _y, ...rest }) => rest);
const placesOf = ({ ridgelines }: TPatternSettings) => ridgelines.orbs.map(({ x, y }) => [x, y]);

describe("a sky someone placed, over a new land", () => {
	it.each(PICTURES)(
		"keeps what's in it, in new places, all to be seen: $width × $height",
		(size) => {
			const places = new Set<string>();

			for (const seed of SEEDS) {
				const thrown = underNewLand(placed, seed, size);
				expect(withoutPlaces(thrown)).toEqual(withoutPlaces(placed));
				expect(leastSeen(thrown, size), `seed ${seed}`).toBeGreaterThan(0.33);
				const [one, other] = thrown.ridgelines.orbs;
				const apart = Math.hypot((one.x - other.x) * size.width, (one.y - other.y) * size.height);
				expect(apart / Math.min(size.width, size.height), `seed ${seed}`).toBeGreaterThan(0.25);
				places.add(JSON.stringify(placesOf(thrown)));
			}

			expect(places.size).toBe(SEEDS.length);
		},
	);

	it("finds room for as many as a sky can hold", () => {
		const { orbs } = placed.ridgelines;
		const many = {
			...placed,
			ridgelines: {
				...placed.ridgelines,
				orbs: Array.from({ length: 12 }, (_, i) => ({ ...orbs[1], id: `o${i + 1}` })),
			},
		};

		for (const seed of SEEDS.slice(0, 4)) {
			const thrown = underNewLand(many, seed);
			expect(leastSeen(thrown, PICTURES[0]), `seed ${seed}`).toBeGreaterThan(0.33);
		}
	});

	// A test each: a land's skyline takes a while on a slow computer.
	it.each<[string, (seed: number, size: (typeof PICTURES)[number]) => TPatternSettings]>([
		["on Shuffle", (seed, size) => shuffled(placed, seed + 1, size)],
		[
			"with the layout held",
			(seed, size) => thrownFrom(placed, seed, { ...NOTHING_HELD, layout: true }, true, size),
		],
		[
			"on a mood",
			(seed, size) => withSkyKeptInSight(placed, withMood(placed, "wild", seed / 10), size),
		],
	])("stays where it is %s, unless it would be hidden", (_, nextOf) => {
		const [size] = PICTURES;

		for (const seed of SEEDS.slice(0, 10)) {
			const next = nextOf(seed, size);
			expect(withoutPlaces(next)).toEqual(withoutPlaces(placed));

			for (const [i, orb] of next.ridgelines.orbs.entries()) {
				const was = placed.ridgelines.orbs[i];

				if (orb.y !== was.y || orb.x !== was.x) {
					expect(seenOf(next, was, size)).toBeLessThan(0.36);
				}

				expect(seenOf(next, orb, size)).toBeGreaterThan(0.24);
			}
		}
	});

	it("is raised on Shuffle where a peak would stand in front of it", () => {
		const low = {
			...placed,
			ridgelines: {
				...placed.ridgelines,
				orbs: placed.ridgelines.orbs.map((orb) => ({ ...orb, y: 0.3 })),
			},
		};
		const raised = SEEDS.slice(0, 10).flatMap((seed) =>
			placesOf(shuffled(low, seed + 1, PICTURES[0])).filter(([, y]) => y !== 0.3),
		);
		expect(raised.length).toBeGreaterThan(0);
	});

	it("is left alone where the land is the same, hidden or not", () => {
		const [orb] = placed.ridgelines.orbs;
		const hidden = { ...placed, ridgelines: { ...placed.ridgelines, orbs: [{ ...orb, y: 0.9 }] } };
		expect(withSkyKeptInSight(hidden, { ...hidden, colors: ["#000000", "#ffffff"] })).toEqual({
			...hidden,
			colors: ["#000000", "#ffffff"],
		});
		// A place that's typed or dragged to is that place.
		expect(placedListsOf(placed)[1].withMoved("o1", 0.5, 0.95).ridgelines?.orbs[0].y).toBe(0.95);
	});

	it("gets new places in the variations that change the land, and keeps them in the rest", () => {
		for (let place = 0; place < 6; place++) {
			for (let attempt = 0; attempt < 3; attempt++) {
				const { settings, change } = variationAt(placed, { seed: 3 }, place, attempt);

				if (settings.kind !== "ridgelines") {
					continue;
				}

				expect(leastSeen(settings, PICTURES[0]), change).toBeGreaterThan(0.24);

				if (/colors|hues/i.test(change)) {
					expect(placesOf(settings), change).toEqual(placesOf(placed));
				}

				if (/layout|Remixed/.test(change)) {
					expect(placesOf(settings), change).not.toEqual(placesOf(placed));
				}
			}
		}
	});

	it("has only places a setting can hold", () => {
		const orbs = SEEDS.flatMap((seed) => underNewLand(placed, seed).ridgelines.orbs);

		for (const setting of ORB_SETTINGS) {
			if (setting.type === "number") {
				const values = orbs.map((orb) => (orb[setting.path as "x"] ?? 0) * (setting.by ?? 1));
				expect(Math.min(...values)).toBeGreaterThanOrEqual(setting.min);
				expect(Math.max(...values)).toBeLessThanOrEqual(setting.max);
			}
		}
	});

	it("leaves one that moves by keyframes of its place on its way", () => {
		const keys = [0, 2].map((time) => ({ id: `k${time}`, time, value: 0.2 + time / 10 }));
		const motion = PatternMotionSchema.parse({
			duration: 4,
			tracks: [{ property: "ridgelines.orbs.o2.y", keys }],
		});
		const thrown = underNewLand(placed, 5);
		const kept = withMovingSkyKept(motion, placed, thrown);
		expect(placesOf(kept)).toEqual([placesOf(thrown)[0], placesOf(placed)[1]]);
		expect(motionAfterThrow(motion, placed, kept, true).tracks).toHaveLength(1);
		expect(withMovingSkyKept({ ...motion, tracks: [] }, placed, thrown)).toBe(thrown);
	});
});
