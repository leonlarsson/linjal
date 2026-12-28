import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { withKind } from "#/doc/patterns/kinds/changeKind";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { makePattern } from "#/doc/patterns/makePattern";
import { randomPattern } from "#/doc/patterns/random";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";

import type { TPattern } from "../patternSchema";
import { placedListsOf } from "../settings/itemLists";
import { type TOwnSetting } from "../settings/kinds";
import { ownPatch, ownSettingsOf } from "../settings/ownSettings";

import { thingsIn } from "./pixelDealt";
import { paintPixelLand, standsOf } from "./pixelLand";
import { PIXEL_THING_SETTINGS } from "./pixelLandSettings";
import { screenPlaceOf } from "./pixelScreen";
import type { TPixelThing } from "./pixelThings";

const boxOf = (width: number, height: number) => ({ minX: 0, minY: 0, maxX: width, maxY: height });
const land: TPattern = {
	...DEFAULT_PATTERN,
	...startingSettingsOf("pixelLand"),
	size: 6,
	box: boxOf(960, 540),
};
const picture = (options: TPattern) => {
	const { pixels, palette } = paintPixelLand(options);

	return Array.from(pixels, (color) => palette.colors[color]).join("");
};
const placed = (options: TPattern) => {
	const [list] = placedListsOf(options);

	return list;
};

/**
 * Each style once, in the looks that between them reach every reason to leave a setting out: by day
 * and by night, under no cloud, some and nothing but, with colors of its own and without, bare and
 * grown over, and with something falling.
 */
const LOOKS: [string, Partial<TPattern["pixelLand"]>][] = [
	["lake", {}],
	["islands", { hour: 12, falls: [{ id: "f1", sort: "rain", amount: 0.4 }] }],
	["desert", { hour: 23, rockColor: "#8a5a44" }],
	["forest", { hour: 12, growth: 0, dealsThings: false }],
	["city", { hour: 22, cloudDecks: [{ id: "d1", cover: 0.5, layering: 0.5 }] }],
	["alpine", { waterColor: "#1f8871", cloudDecks: [{ id: "d1", cover: 1, layering: 0.5 }] }],
	["shore", { hour: 10, waterColor: "#2f7a86", treeColor: "#5f7536" }],
];

/** The values furthest apart a setting takes; two hours that aren't both midnight, for a day. */
const endsOf = <T>(one: TOwnSetting<T>): unknown[] => {
	if (one.type === "number") {
		const isRound = /(hour|dayShift)$/.test(one.path);

		return [one.min, isRound ? (one.min + one.max) / 2 : one.max].map((it) => it / (one.by ?? 1));
	}

	if (one.type === "choice") {
		return one.options.map(({ value }) => value);
	}

	return one.type === "color" ? ["#2255aa", "#d0a040"] : [false, true];
};

describe("a Pixel land", () => {
	it("is the same every time, and another for another seed", () => {
		expect(picture(land)).toBe(picture(land));
		expect(picture({ ...land, seed: 2 })).not.toBe(picture(land));
	});

	it("is drawn in its own colors alone, a shape or fewer to each, on whole px", () => {
		for (const box of [land.box, boxOf(1001, 617), boxOf(389, 843)]) {
			const { shapes } = makePattern({ ...land, box });
			expect(shapes.length).toBeLessThanOrEqual(land.colors.length + 1);

			for (const { points, stroke } of shapes.slice(1)) {
				expect(land.colors).toContain((stroke.paint as { color: string }).color);
				expect(points.every(({ x, y }) => Number.isInteger(x * 2) && Number.isInteger(y * 2))).toBe(
					true,
				);
				expect(points.every(({ x }) => x >= box.minX && x <= box.maxX)).toBe(true);
			}
		}
	});

	it("shows on the page what's in its pixels, whatever lies under what", () => {
		const options = { ...land, box: boxOf(240, 135), size: 3 };
		const { pixels, place } = paintPixelLand(options);
		const { cell, columns, rows, left, top } = place;
		const shown = new Uint16Array(columns * rows).fill(999);

		for (const { points, stroke } of makePattern(options).shapes.slice(1)) {
			const color = options.colors.indexOf((stroke.paint as { color: string }).color);

			for (let i = 0; i < points.length; i += 2) {
				const row = Math.floor((points[i].y - top) / cell);
				const to = Math.ceil((points[i + 1].x - left) / cell);

				for (let x = Math.floor((points[i].x - left) / cell); x < to; x++) {
					shown[row * columns + x] = color;
				}
			}
		}

		expect(shown).toEqual(pixels);
	});

	it("never has more pixels than it can be drawn in quickly", () => {
		for (const [width, height] of [
			[7680, 4320],
			[3440, 1440],
			[390, 844],
			[40, 20],
			[10, 4000],
		]) {
			const { columns, rows, cell } = screenPlaceOf(boxOf(width, height), 1);
			expect(columns * rows).toBeLessThan(180_000);
			expect(Number.isInteger(cell)).toBe(true);
			expect(columns * cell).toBeGreaterThanOrEqual(width);
		}
	});

	it.each(LOOKS)(
		"goes by every setting it shows in %s, and leaves out what does nothing",
		(variant, patch) => {
			const start = { ...land, variant, pixelLand: { ...land.pixelLand, ...patch } };

			for (const one of ownSettingsOf("pixelLand")) {
				const drawn = endsOf(one).map((value) =>
					picture({ ...start, ...ownPatch(start, one.path, value) }),
				);
				const isShown = !one.isLeftOut?.(start);
				expect(new Set(drawn).size > 1, `${one.name} in ${variant}`).toBe(isShown);
			}

			for (const [one, other] of [
				[{ count: 1 }, { count: 8 }],
				[{ height: 0 }, { height: 1 }],
				[{ stray: 0 }, { stray: 1 }],
				[{ size: 3 }, { size: 40 }],
			]) {
				const what = `${Object.keys(one)[0]} in ${variant}`;
				expect(picture({ ...start, ...one }), what).not.toBe(picture({ ...start, ...other }));
			}
		},
	);

	it("looks the same picked after any other kind as it does by itself", () => {
		for (const { id } of PATTERN_KINDS.filter((one) => one.id !== "pixelLand")) {
			const before = randomPattern(5, id);
			const { shapes } = makePattern({ ...withKind(before, "pixelLand"), box: land.box });

			for (const { stroke, glow } of shapes.slice(1)) {
				expect([stroke.cap, stroke.dashLength, glow.enabled], id).toEqual(["butt", 0, false]);
			}
		}
	});
});

describe("a Pixel land that moves", () => {
	const at = (variant: string, flowShift: number, dayShift: number) => {
		const pixelLand = { ...land.pixelLand, dayShift };

		return paintPixelLand({ ...land, size: 12, variant, flowShift, pixelLand }).pixels;
	};

	it.each(["lake", "desert", "city"])("goes round without a jump: %s", (variant) => {
		const still = at(variant, 0, 0);
		expect(at(variant, 1, -2)).toEqual(still);
		// Both together, at the pace of twelve seconds a turn and a day of twenty-four.
		const FRAMES = 360;
		let before = still;

		for (let i = 1; i <= FRAMES; i++) {
			const now = at(variant, (2 * i) / FRAMES, i / FRAMES);
			const changed = now.reduce((sum, color, k) => sum + (color === before[k] ? 0 : 1), 0);
			expect(changed / now.length, `frame ${i}`).toBeLessThan(0.15);
			before = now;
		}

		expect(before).toEqual(still);
	});

	it("keeps the same shapes all day, whatever colors are in sight", () => {
		const shapesAt = (dayShift: number) =>
			makePattern({ ...land, pixelLand: { ...land.pixelLand, dayShift } }).shapes.length;
		expect(new Set([0, 0.2, 0.5, 0.8].map(shapesAt)).size).toBe(1);
	});
});

/** A thing with one of its settings changed, or of the first flowers in it. */
const withThingSet = (thing: TPixelThing, path: string, value: unknown): TPixelThing => {
	const [name, , part] = path.split(".");
	const [first, ...rest] = thing.flowers;

	return { ...thing, [name]: part ? [{ ...first, [part]: value }, ...rest] : value };
};

describe("the things in a Pixel land", () => {
	it("are the seed's until one is changed, and then all of them are kept", () => {
		const dealt = thingsIn(land);
		expect(dealt.length).toBeGreaterThan(2);
		const moved = { ...land, ...placed(land).withMoved(dealt[0].id, 0.2, 0.3) };
		expect(moved.pixelLand.dealsThings).toBe(false);
		expect(moved.pixelLand.things).toHaveLength(dealt.length);
		expect(moved.pixelLand.things[0]).toMatchObject({ x: 0.2, y: 0.3 });
	});

	it("can each be taken away, the first and the last too", () => {
		let options = land;

		for (const { id } of thingsIn(land)) {
			options = { ...options, ...placed(options).without(id) };
		}

		expect(thingsIn(options)).toEqual([]);
		expect(picture(options)).not.toBe(picture(land));
	});

	it.each((placed(land).adds ?? []).map((one) => one.value))(
		"change the picture where a %s is added, moved, made larger or taken away",
		(sort) => {
			const empty = { ...land, pixelLand: { ...land.pixelLand, dealsThings: false } };
			const y = ["sun", "moon", "cloud", "birds"].includes(sort) ? 0.25 : 0.8;
			const { patch, id } = placed(empty).withAdded({ x: 0.5, y }, sort);
			const added = { ...empty, ...patch };
			const size = { width: 960, height: 540 };
			const [item] = placed(added).items;
			const larger = {
				...added,
				...placed(added).withTip?.(id, size, (item.tipIn?.(size) ?? 0) - 0.1),
			};
			const moved = { ...added, ...placed(added).withMoved(id, 0.25, y) };
			const drawn = [empty, added, larger, moved].map(picture);
			expect(new Set(drawn).size).toBe(4);
			expect(placed(larger).items[0].tipIn?.(size)).toBeCloseTo((item.tipIn?.(size) ?? 0) - 0.1, 2);
			expect(picture({ ...added, ...placed(added).without(id) })).toBe(drawn[0]);
			// Each of its looks is one of its own, and each setting it shows does something.
			const [thing] = added.pixelLand.things;

			for (const one of PIXEL_THING_SETTINGS.filter((it) => !it.isLeftOut?.(thing))) {
				const shown = endsOf(one).map((value) => {
					const things = [withThingSet(thing, one.path, value)];

					return picture({ ...added, pixelLand: { ...added.pixelLand, things } });
				});
				// Auto is one of the others.
				const fewest = one.path === "look" ? shown.length - 1 : 2;
				expect(new Set(shown).size, `${one.name} of ${sort}`).toBeGreaterThanOrEqual(fewest);
			}
		},
	);

	it("stand on the ground, and boats on the water", () => {
		const empty = { ...land, pixelLand: { ...land.pixelLand, dealsThings: false } };
		const { patch } = placed(empty).withAdded({ x: 0.5, y: 0.1 }, "tree");
		const tree = { ...empty, ...patch };
		const boat = { ...tree, ...placed(tree).withAdded({ x: 0.4, y: 0.1 }, "boat").patch };
		const [stands, horizon] = [[...standsOf(boat).values()], land.pixelLand.horizon];
		expect(Math.min(...stands)).toBeGreaterThan(0.2);
		expect(stands[1]).toBeGreaterThanOrEqual(horizon);
	});
});
