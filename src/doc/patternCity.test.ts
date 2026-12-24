import { describe, expect, it } from "vitest";

import { parseColor } from "#/lib/color";

import { builtCityOf } from "./patternCityBuilt";
import { cityColorsOf } from "./patternCityColors";
import { cityLightAt } from "./patternCityLight";
import { cityTipOf, newCityPlace, withCityTip } from "./patternCityPlaces";
import { facePart, LEVEL, PART } from "./patternCitySheet";
import { CITY_LISTS, type TCityList } from "./patternCityThings";
import {
	CITY_PLACE_SETTINGS,
	CITY_THING_SETTINGS,
	cityListOf,
	ownPatch,
	ownSettingsOf,
	placedListsOf,
	type TOwnSetting,
} from "./patternOwnSettings";
import {
	makePattern,
	patternKindOf,
	randomPattern,
	startingSettingsOf,
	type TPatternOptions,
	withOwnListsOf,
} from "./patterns";
import { CityCloudsSchema, CityColorSetSchema } from "./schema";

type TSettings = Omit<TPatternOptions, "box">;

const SIZE = { width: 640, height: 400 };
const BOX = { minX: 0, minY: 0, maxX: SIZE.width, maxY: SIZE.height };
const start = (): TSettings => ({ ...startingSettingsOf("isometricCity"), size: 50, seed: 7 });

/** Every outline of a picture with its color, as words to compare. */
const outlinesOf = (settings: TSettings) =>
	makePattern({ ...settings, box: BOX }).shapes.flatMap(({ points, edges, fill }) => {
		const byId = new Map(points.map((point) => [point.id, point]));
		const loops: { words: string; xs: number[]; ys: number[] }[] = [];
		let first = "";
		let loop: { x: number; y: number }[] = [];
		for (const { a, b } of edges) {
			first ||= a;
			const point = byId.get(a);
			if (point) {
				loop.push(point);
			}
			if (b === first) {
				const color = fill?.kind === "solid" ? fill.color : "";
				loops.push({
					words: `${color} ${loop.map(({ x, y }) => `${x},${y}`).join(" ")}`,
					xs: loop.map(({ x }) => x),
					ys: loop.map(({ y }) => y),
				});
				first = "";
				loop = [];
			}
		}
		return loops;
	});

const wordsOf = (settings: TSettings) => outlinesOf(settings).map(({ words }) => words);
const pictureOf = (settings: TSettings) => wordsOf(settings).join("|");

/** Its least, middle and largest value, or all its choices. */
const valuesOf = <T>(one: TOwnSetting<T>): unknown[] =>
	one.type === "number"
		? [one.min, (one.min + one.max) / 2, one.max].map((value) => value / (one.by ?? 1))
		: one.type === "choice"
			? one.options.map(({ value }) => value)
			: [true, false];

const STYLES = (patternKindOf("isometricCity").variants ?? []).map(({ value }) => value);

describe("an isometric city", () => {
	it.each(STYLES)("changes by every setting along all of its way, as %s", (variant) => {
		const settings = { ...start(), size: 64, variant };
		for (const one of ownSettingsOf("isometricCity")) {
			if (one.whyOff?.(settings)) {
				continue;
			}
			const pictures = valuesOf(one).map((value) =>
				pictureOf({ ...settings, ...ownPatch(settings, one.path, value) }),
			);
			expect(new Set(pictures).size, one.path).toBe(pictures.length);
		}
	});

	it("changes by every setting of what's put in it", () => {
		const settings = { ...start(), size: 64 };
		for (const kind of ["center", "tower", "park", "lake"]) {
			const place = newCityPlace(settings.city, "n1", kind, { x: 0.5, y: 0.7 });
			for (const one of CITY_PLACE_SETTINGS) {
				if (one.isLeftOut?.(place)) {
					continue;
				}
				const pictures = valuesOf(one).map((value) =>
					pictureOf({
						...settings,
						city: { ...settings.city, places: [{ ...place, [one.path]: value }] },
					}),
				);
				expect(new Set(pictures).size, `${kind} ${one.path}`).toBeGreaterThan(1);
			}
		}
	});

	it.each(Object.keys(CITY_LISTS) as TCityList[])(
		"has several sorts of its %s, each of which can go and does something",
		(list) => {
			const settings = start();
			// After dark, when all there is to it can be seen, with blocks enough to deal to.
			const night = {
				...settings,
				size: 40,
				city: { ...settings.city, hour: 21, blockSize: 2.5 },
			};
			const { items, without } = cityListOf(list, night);
			for (const { id } of items) {
				expect(pictureOf({ ...night, ...without(id) }), id).not.toBe(pictureOf(night));
			}
			const bare = { ...night, city: { ...night.city, [list]: [] } };
			const sorts = CITY_LISTS[list].sorts.map(({ value }) => value);
			const settingsOfIt = CITY_THING_SETTINGS[list] as unknown as TOwnSetting<object>[];
			for (const sort of sorts.length > 0 ? sorts : [undefined]) {
				const added = { ...bare, ...cityListOf(list, bare).withAdded(undefined, sort).patch };
				expect(pictureOf(added), sort).not.toBe(pictureOf(bare));
				// Beside another sort of tree, since shares say nothing of one alone.
				const other = list === "trees" ? sorts.find((one) => one !== sort) : null;
				const all = other
					? { ...added, ...cityListOf(list, added).withAdded(undefined, other).patch }
					: added;
				const [first, ...rest] = all.city[list] as object[];
				for (const one of sort === sorts[0] ? settingsOfIt : []) {
					const pictures = valuesOf(one).map((value) =>
						pictureOf({
							...all,
							city: { ...all.city, [list]: [{ ...first, [one.path]: value }, ...rest] },
						}),
					);
					expect(new Set(pictures).size, `${sort} ${one.path}`).toBe(pictures.length);
				}
			}
		},
	);

	it("gives one center's buildings a style and colors of their own, and no others", () => {
		const settings = start();
		const [center, ...rest] = settings.city.places;
		const own = { id: "s1", placeId: center.id, covers: "all" as const, colors: ["#00ff00"] };
		const colorSets = [CityColorSetSchema.parse(own)];
		const isGreen = ({ words }: { words: string }) => {
			const { r, g, b } = parseColor(words.split(" ")[0]);
			return g > 150 && r < 90 && b < 90;
		};
		const greenIn = (places: TSettings["city"]["places"]) =>
			outlinesOf({ ...settings, city: { ...settings.city, hour: 12, places, colorSets } }).filter(
				isGreen,
			);
		const near = greenIn([{ ...center, reach: 0.3 }, ...rest]).length;
		expect(near).toBeGreaterThan(10);
		expect(greenIn([{ ...center, reach: 1.2 }, ...rest]).length).toBeGreaterThan(near * 1.5);
		expect(greenIn(rest)).toEqual([]);
	});

	it("stays as it was away from a tower that's put in it", () => {
		const settings = start();
		const before = outlinesOf(settings);
		const [list] = placedListsOf(settings);
		const { patch } = list.withAdded({ x: 0.85, y: 0.8 }, "tower");
		const after = new Set(wordsOf({ ...settings, ...patch }));
		const beside = before.filter(({ xs }) => Math.max(...xs) < SIZE.width * 0.5);
		expect(beside.length).toBeGreaterThan(200);
		expect(beside.filter(({ words }) => !after.has(words))).toEqual([]);
	});

	it("still is one with any of its places gone, and with all of them", () => {
		const settings = start();
		const whole = pictureOf(settings);
		const [list] = placedListsOf(settings);
		for (const { id } of list.items) {
			expect(pictureOf({ ...settings, ...list.without(id) }), id).not.toBe(whole);
		}
		const bare = { ...settings, city: { ...settings.city, places: [] } };
		expect(outlinesOf(bare).length).toBeGreaterThan(300);
	});

	it("shows the windows behind a lake in it, and none without one", () => {
		const settings = start();
		const [first] = settings.city.places;
		const center = { ...first, id: "center", kind: "center", x: 0.5, y: 0.4, height: 1 } as const;
		const lake = { ...first, id: "lake", kind: "lake", x: 0.5, y: 0.75, reach: 0.3 } as const;
		const builtOf = (places: TSettings["city"]["places"]) =>
			builtCityOf({ ...settings, city: { ...settings.city, places }, box: BOX });
		const inWater = ({ windows }: ReturnType<typeof builtOf>) =>
			windows.flatMap((window) => window.inWater.flat());
		const built = builtOf([center, lake]);
		const shores = built.layers
			.filter(({ level }) => level === LEVEL.water)
			.flatMap(({ shape }) => shape.points.map(({ y }) => y));
		const mirrored = inWater(built);
		expect(mirrored.length).toBeGreaterThan(0);
		expect(Math.min(...mirrored.map(([, y]) => y))).toBeGreaterThan(Math.min(...shores));
		expect(inWater(builtOf([center]))).toEqual([]);
	});

	it("stays inside its box, close up and from afar", () => {
		for (const size of [6, 50, 300]) {
			const outlines = outlinesOf({ ...start(), size });
			expect(outlines.length).toBeLessThan(16000);
			for (const { xs, ys } of outlines) {
				expect(Math.min(...xs)).toBeGreaterThanOrEqual(-0.01);
				expect(Math.max(...xs)).toBeLessThanOrEqual(SIZE.width + 0.01);
				expect(Math.min(...ys)).toBeGreaterThanOrEqual(-0.01);
				expect(Math.max(...ys)).toBeLessThanOrEqual(SIZE.height + 0.01);
			}
		}
	});

	it("has the second handle of each place follow the pointer", () => {
		const settings = start();
		for (const place of settings.city.places) {
			const tip = place.y - 0.2;
			const next = withCityTip(settings, place, SIZE, tip);
			const places = settings.city.places.map((one) => (one.id === next.id ? next : one));
			const now = cityTipOf({ ...settings, city: { ...settings.city, places } }, next, SIZE);
			expect(Math.abs(now - tip), place.kind).toBeLessThan(0.03);
			expect(next.isPlaced).toBe(true);
		}
	});

	it("keeps what someone placed through a throw, and only that", () => {
		const settings = start();
		const thrown = randomPattern(12, "isometricCity");
		expect(withOwnListsOf(settings, thrown).city).toEqual(thrown.city);
		const [list] = placedListsOf(settings);
		const placed = { ...settings, ...list.withAdded({ x: 0.2, y: 0.8 }, "park").patch };
		expect(withOwnListsOf(placed, thrown).city.places).toEqual(placed.city.places);
		const added = { ...settings, ...cityListOf("trees", settings).withAdded().patch };
		const kept = withOwnListsOf(added, thrown).city;
		expect([kept.trees, kept.places]).toEqual([added.city.trees, thrown.city.places]);
	});

	it.each(STYLES)(
		"is as it was after a loop and a day, with the same shapes all along, as %s",
		(variant) => {
			const settings = { ...start(), variant };
			const at = (flowShift: number, hour: number) => ({
				...settings,
				flowShift,
				city: {
					...settings.city,
					hour,
					clouds: [CityCloudsSchema.parse({ id: "c1", amount: 0.5 })],
				},
			});
			const rest = pictureOf(at(0, 9));
			expect(pictureOf(at(1, 33)) === rest).toBe(true);
			const namesAt = (flowShift: number, hour: number) =>
				makePattern({ ...at(flowShift, hour), box: BOX }).shapes.map(({ name }) => name);
			for (const [flowShift, hour] of [
				[0.13, 9],
				[0.4, 18],
				[0.77, 23.5],
			]) {
				expect(pictureOf(at(flowShift, 9)) === rest).toBe(false);
				expect(namesAt(flowShift, hour)).toEqual(namesAt(0, 9));
			}
		},
	);

	it("goes from day to night and back with no color jumping", () => {
		const settings = start();
		let before: number[][] = [];
		for (let hour = 0; hour <= 24; hour += 0.1) {
			const colors = cityColorsOf(settings, cityLightAt(hour));
			const now = Object.values(PART)
				.concat(
					[0, 0.5, 1].flatMap((share) =>
						(["light", "shade", "up"] as const).map((facing) => facePart(share, facing)),
					),
				)
				.map((part) => {
					const { r, g, b, a } = parseColor(part.colorIn(colors));
					return [r * a, g * a, b * a];
				});
			before.forEach((color, k) => {
				const step = Math.max(...color.map((channel, c) => Math.abs(channel - now[k][c])));
				expect(step, `${k} at ${hour}`).toBeLessThan(24);
			});
			before = now;
		}
	});
});
