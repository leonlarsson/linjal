import { describe, expect, it } from "vitest";

import type { TPatternSettings } from "../patternSchema";
import { placedListsOf } from "../settings/itemLists";
import { startingSettingsOf } from "../settings/simple";
import { dealtAnew } from "../shared/dealt";

import { metroGridOf } from "./metroGrid";
import { metroLayoutFor } from "./metroLayout";
import { metroHubsAt, withMetroLine } from "./metroPlaced";
import { METRO_STYLES, MetroSchema, type TMetro } from "./metroSchema";
import { metroLooks } from "./metroTesting";

const PICTURE = { width: 1600, height: 1000 };
const BOX = { minX: 0, minY: 0, maxX: 1600, maxY: 1000 };

const settingsOf = (metro: Partial<TMetro> = {}, more: Partial<TPatternSettings> = {}) => ({
	...startingSettingsOf("metro"),
	size: 60,
	count: 7,
	seed: 3,
	...more,
	metro: MetroSchema.parse(metro),
});

const hubList = (settings: TPatternSettings) => placedListsOf(settings, PICTURE)[0];

const looks = (settings: TPatternSettings) => metroLooks({ ...settings, box: BOX });

const placesOf = (settings: TPatternSettings) => {
	const options = { ...settings, box: BOX };

	return metroLayoutFor(options).stations.map(({ place }) =>
		metroGridOf(options).placeAt(...place),
	);
};

describe("what's put on a Metro by hand", () => {
	it.each(METRO_STYLES)("makes what was dealt one's own, as it was, in %s", (variant) => {
		for (let seed = 1; seed <= 12; seed++) {
			const settings = settingsOf({}, { variant, seed });
			const list = hubList(settings);
			const [{ id, x, y }] = list.items;
			const own = { ...settings, ...list.withMoved(id, x, y) };

			expect(own.metro.dealsHubs).toBe(false);
			expect(own.metro.hubs).toHaveLength(list.items.length);
			expect(MetroSchema.parse(own.metro)).toEqual(own.metro);
			expect(looks(own), `seed ${seed}`).toEqual(looks(settings));
		}
	});

	it("stays under the pointer, with the hub at the nearest place for one", () => {
		const settings = settingsOf();
		const list = hubList(settings);
		const moved = { ...settings, ...list.withMoved(list.items[0].id, 0.41, 0.23) };

		expect(hubList(moved).items[0]).toMatchObject({ x: 0.41, y: 0.23 });
		expect(
			placesOf(moved).some(([x, y]) => Math.hypot(x - 0.41 * 1600, y - 0.23 * 1000) < 60),
		).toBe(true);
	});

	it.each([
		[0, 0],
		[1, 0],
		[0, 1],
		[1, 1],
	])("shows a hub dropped in the corner at %i, %i", (x, y) => {
		const settings = settingsOf();
		const { patch } = hubList(settings).withAdded({ x, y });
		const places = placesOf({ ...settings, ...patch });

		expect(
			places.some(([px, py]) => Math.hypot(px - x * 1600, py - y * 1000) < 90),
			JSON.stringify(places),
		).toBe(true);
	});

	it("keeps both of two hubs in one spot", () => {
		const settings = settingsOf();
		const list = hubList(settings);
		const [first, second] = list.items;
		const moved = { ...settings, ...list.withMoved(first.id, second.x, second.y) };

		expect(hubList(moved).items).toHaveLength(list.items.length);
		expect(looks(moved).length).toBeGreaterThan(10);
	});

	it("puts a new hub away from the others, and never takes the last", () => {
		const settings = settingsOf();
		const { patch, id } = hubList(settings).withAdded();
		const { hubs } = { ...settings, ...patch }.metro;
		const added = hubs.find((hub) => hub.id === id);

		for (const hub of hubs.filter((one) => one !== added)) {
			expect(Math.hypot(hub.x - (added?.x ?? 0), hub.y - (added?.y ?? 0))).toBeGreaterThan(0.1);
		}

		expect(hubList(settings).least).toBe(1);
	});

	it("adding a line makes the hubs one's own, and it goes through those it names", () => {
		const settings = settingsOf();
		const { metro, id } = withMetroLine(settings.metro, metroHubsAt(settings, PICTURE));
		const options = { ...settings, metro, box: BOX };
		const { lines, hubs } = metroLayoutFor(options);
		const line = lines.find(({ route }) => route.plan.id === id);
		const named = metro.lines[0].hubIds;

		expect(metro.dealsHubs).toBe(false);
		expect(named).toHaveLength(2);

		for (const hub of named) {
			const place = hubs.find(({ ids }) => ids.includes(hub))?.place;
			expect(line?.route.places).toContainEqual(place);
		}

		const again = withMetroLine(metro, metro.hubs).metro.lines;
		expect(new Set(again.map(({ hubIds }) => [...hubIds].sort().join())).size).toBe(2);
	});

	it("lets go of lines without hubs, and of all of it with another style", () => {
		const settings = settingsOf();
		const own = withMetroLine(settings.metro, metroHubsAt(settings, PICTURE)).metro;
		const changed = { ...settings, metro: own };
		const without = { ...changed, ...hubList(changed).without(own.lines[0].hubIds[0]) };

		expect(without.metro.lines).toEqual([]);
		expect(dealtAnew(changed, "goesByStyle").metro).toMatchObject({
			dealsHubs: true,
			hubs: [],
			lines: [],
		});
	});

	it("turns a second river across the first", () => {
		const settings = settingsOf();
		const first = placedListsOf(settings, PICTURE)[1].withAdded().patch;
		const one = { ...settings, ...first };
		const { patch } = placedListsOf(one, PICTURE)[1].withAdded(undefined, undefined, "r1");

		expect({ ...one, ...patch }.metro.rivers.map(({ angle }) => angle)).toEqual([0, 90]);
	});
});
