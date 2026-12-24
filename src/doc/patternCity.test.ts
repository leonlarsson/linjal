import { describe, expect, it } from "vitest";

import { parseColor } from "#/lib/color";

import { cityColorsOf } from "./patternCityColors";
import { cityLightAt } from "./patternCityLight";
import { cityTipOf, newCityPlace, withCityTip } from "./patternCityPlaces";
import { facePart, PART } from "./patternCitySheet";
import {
	CITY_PLACE_SETTINGS,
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
		const settings = { ...start(), variant };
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
		const settings = start();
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
		expect(withOwnListsOf(settings, thrown).city.places).toEqual(thrown.city.places);
		const [list] = placedListsOf(settings);
		const placed = { ...settings, ...list.withAdded({ x: 0.2, y: 0.8 }, "park").patch };
		expect(withOwnListsOf(placed, thrown).city.places).toEqual(placed.city.places);
	});

	it.each(STYLES)(
		"is as it was after a loop and a day, with the same shapes all along, as %s",
		(variant) => {
			const settings = { ...start(), variant };
			const at = (flowShift: number, hour: number) => ({
				...settings,
				flowShift,
				city: { ...settings.city, hour, clouds: 0.5 },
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
