import { describe, expect, it } from "vitest";

import {
	BotanicalPlantSchema,
	BotanicalSpeciesSchema,
} from "#/doc/patterns/botanical/botanicalSchema";
import { colorSetsFor, PATTERN_COLOR_SETS } from "#/doc/patterns/colors";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { withKind } from "#/doc/patterns/kinds/changeKind";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { makePattern } from "#/doc/patterns/makePattern";
import { randomPattern } from "#/doc/patterns/random";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import { lightnessOf } from "#/lib/color";

import { NOTHING_HELD, withHeld } from "../holds";
import { PATTERN_MOTIONS } from "../motion/presets";
import type { TPattern } from "../patternSchema";
import { placedListsOf } from "../settings/itemLists";
import { type TOwnSetting } from "../settings/kinds";

import { plantColorsOf } from "./botanicalLooks";
import { PLANT_SETTINGS, SPECIES_SETTINGS, speciesListOf } from "./botanicalSettings";
import { inksOf } from "./plantInks";
import { gardenOf } from "./plants";
import { grownBy } from "./plantsMoved";
import { plantNamed } from "./plantsNamed";

const start = startingSettingsOf("botanical");
const BOX = { minX: 0, minY: 0, maxX: 960, maxY: 540 };
const WIDE = { minX: 0, minY: 0, maxX: 1920, maxY: 1080 };
type TBotanical = TPattern["botanical"];

const optionsOf = (patch: Partial<TPattern> = {}, own: Partial<TBotanical> = {}) => ({
	...DEFAULT_PATTERN,
	...start,
	size: 90,
	box: BOX,
	...patch,
	botanical: { ...start.botanical, ...own },
});

/** What's drawn, without the ids of the shapes, to a thousandth of a px. */
const drawn = (options: TPattern) =>
	JSON.stringify(
		makePattern(options).shapes.map(({ fill, stroke, points }) => [
			fill,
			stroke.enabled && [stroke.width, stroke.paint],
			points.map(({ x, y }) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]),
		]),
	);

const STYLES = (patternKindOf("botanical").variants ?? []).map(({ value }) => value);

describe("a Botanical pattern", () => {
	it("draws the same for the same settings, whatever was drawn between", {
		timeout: 60_000,
	}, () => {
		const first = drawn(optionsOf());

		for (let seed = 50; seed < 58; seed++) {
			gardenOf(optionsOf({ seed }), undefined);
		}

		expect(drawn(optionsOf())).toBe(first);
	});

	it("takes a set with two colors alike", () => {
		for (const colors of [
			["#12352c", "#e6eed9", "#e6eed9"],
			["#f0e4d2", "#3f9088", "#3f9088"],
			["#f0e4d2", "#b3241d", "#b3241d", "#b3241d"],
		]) {
			expect(plantColorsOf(colors)).toHaveLength(6);
		}
	});

	it.each(STYLES)("sways and is back at a whole turn: %s", { timeout: 60_000 }, (variant) => {
		const at = (flowShift: number) => drawn(optionsOf({ variant, flowShift }));
		expect(at(0.3)).not.toBe(at(0));
		expect(at(1)).toBe(at(0));
	});

	it.each(STYLES)("grows from nothing to all of it: %s", { timeout: 60_000 }, (variant) => {
		const edgesAt = (growth: number) =>
			makePattern(optionsOf({ variant }, { growth })).shapes.reduce(
				(sum, { edges }) => sum + edges.length,
				0,
			);
		expect(edgesAt(0)).toBeLessThan(30);
		expect(edgesAt(0.5)).toBeLessThan(edgesAt(1));
	});

	it("stays within what can be drawn, however fine and full", { timeout: 60_000 }, () => {
		const box = { minX: 0, minY: 0, maxX: 3840, maxY: 2160 };
		const { shapes } = makePattern(optionsOf({ size: 4, box }, { fullness: 1 }));
		expect(shapes.length).toBeLessThan(600);
		expect(shapes.reduce((sum, { points }) => sum + points.length, 0)).toBeLessThan(200_000);
	});

	it("keeps the stems it had when it's fuller", () => {
		const stemsAt = (fullness: number) =>
			gardenOf(optionsOf({}, { fullness }), undefined).stems.map(({ spots }) => spots[0].join());
		const [few, many] = [stemsAt(0.2), new Set(stemsAt(0.8))];
		expect(few.filter((spot) => !many.has(spot)).length).toBeLessThan(few.length * 0.1);
	});

	it("keeps its leaves clear of the ground in every set of colors, their shaded halves too", () => {
		const own = patternKindOf("botanical").colorSets ?? [];

		for (const { name, colors } of [...own, ...colorSetsFor("botanical")]) {
			const inks = inksOf({ colors });
			const apart = [2, 3].flatMap((number) =>
				[inks.of(number), inks.shade(inks.of(number))].map((color) =>
					Math.abs(lightnessOf(color) - lightnessOf(colors[0])),
				),
			);
			expect(Math.min(...apart), name).toBeGreaterThan(0.14);
		}
	});

	it("takes a set any kind takes in an order of its own, and hands it on as it was", () => {
		const { colors } = PATTERN_COLOR_SETS[0];
		const taken = withKind({ ...DEFAULT_PATTERN, colors }, "botanical");
		expect(taken.colors).toEqual(colorSetsFor("botanical")[0].colors);
		expect(withKind(taken, "botanical").colors).toBe(taken.colors);
		expect(withKind(taken, "squares").colors).toEqual(colors);
	});

	it("leaves held colors as they are when it's thrown, though its throws have colors of their own", () => {
		const { colors } = PATTERN_COLOR_SETS[0];
		const thrown = randomPattern(1, "botanical");
		const held = { ...NOTHING_HELD, colors: true };
		expect(withHeld({ ...DEFAULT_PATTERN, colors }, thrown, held).colors).toEqual(colors);
		const taken = withKind({ ...DEFAULT_PATTERN, colors }, "botanical");
		const remixed = withHeld(taken, thrown, held);
		expect(remixed.colors).toEqual(taken.colors);
		expect(withKind(remixed, "squares").colors).toEqual(colors);
	});

	it("keeps a leaf's shaded half and a petal's edge as they are while the breeze turns them", () => {
		const night = { ...optionsOf({ size: 180, count: 6, angle: -30, cellGap: 0.08 }), box: WIDE };
		const drooping = { ...randomPattern(13, "botanical"), size: 110, box: BOX };

		// One leaf swings past upright between the first two, and a flower nods over its stem in the last.
		for (const [options, before, after] of [
			[night, 0.536, 0.54],
			[drooping, 0.5, 0.505],
		] as const) {
			const [from, to] = [before, after].map((flowShift) =>
				makePattern({ ...options, flowShift }).shapes.filter(({ fill }) => fill),
			);
			const jumps = from.flatMap(({ points }, i) =>
				points.length === to[i].points.length
					? points.map(({ x, y }, k) => Math.hypot(x - to[i].points[k].x, y - to[i].points[k].y))
					: [],
			);
			expect(Math.max(...jumps)).toBeLessThan(12);
		}
	});

	it("keeps a meadow's flowers in the picture", () => {
		for (const seed of [1, 2, 3]) {
			const { things } = gardenOf(optionsOf({ variant: "meadow", seed }), undefined);
			const heads = things.filter(({ kind }) => kind === "flower");
			const top = Math.min(...heads.flatMap(({ rounds }) => rounds.map(({ at, r }) => at[1] - r)));
			expect(top).toBeGreaterThan(BOX.minY - 4);
		}
	});

	it("keeps the middle of a wreath empty, right to its center", () => {
		// The barest place there is, which a flower on a long stalk once took.
		const { things } = gardenOf({ ...randomPattern(286), box: WIDE }, undefined);
		const nearest = Math.min(
			...things.flatMap(({ rounds }) =>
				rounds.map(({ at, r }) => Math.hypot(at[0] - 960, at[1] - 540) - r),
			),
		);
		expect(nearest).toBeGreaterThan(100);
	});

	it("grows plants that have no leaves of their own as bare stems", () => {
		const species = start.botanical.species.map((one) => ({ ...one, leaves: [] }));
		const { things, stems } = gardenOf(optionsOf({}, { species }), undefined);
		expect(stems.length).toBeGreaterThan(0);
		expect(things.filter(({ kind }) => kind === "leaf")).toEqual([]);
	});

	it("grows its stems before its leaves, and opens its flowers last", () => {
		const garden = gardenOf(optionsOf(), undefined);
		const sizesAt = (growth: number, kind: string) => {
			const grown = grownBy(garden, growth);
			const all = garden.things.filter((thing) => thing.kind === kind);

			return all.reduce((sum, thing) => sum + grown.thing(thing).size, 0) / all.length;
		};

		for (const growth of [0.3, 0.6, 0.8]) {
			expect(sizesAt(growth, "leaf")).toBeGreaterThan(sizesAt(growth, "flower"));
		}

		expect(sizesAt(1, "leaf")).toBe(1);
		expect(sizesAt(1, "flower")).toBe(1);
	});

	it("grows by a preset that starts and ends in full bloom, and is read back from its keyframes", () => {
		const grow = PATTERN_MOTIONS.find(({ id }) => id === "grow");

		for (const tune of [
			{ speed: 1, amount: 0 },
			{ speed: 3, amount: 40 },
		]) {
			const track = grow?.trackFor(start, 16, tune);
			const values = track?.keys.map(({ value }) => value) ?? [];
			expect([values[0], values.at(-1)]).toEqual([1, 1]);
			expect(Math.min(...values.map(Number))).toBe(tune.amount / 100);
			expect(track && grow?.tuneOf(track, start, 16)).toEqual(tune);
		}

		expect(grow?.whyOff(start)).toBeNull();
		expect(grow?.whyOff(DEFAULT_PATTERN)).toMatch(/Only Botanical/);
	});

	it("reads back whatever a species' or a plant's fields can be set to", () => {
		const species = { ...plantNamed("rose", "s1"), berries: [{ id: "b1" }] };
		const refused = <T>(
			settings: TOwnSetting<T>[],
			item: object,
			schema: { safeParse: (value: unknown) => { success: boolean } },
		) =>
			settings.flatMap((one) =>
				(one.type === "number" ? [one.min, one.max].map((end) => end / (one.by ?? 1)) : [])
					.filter((value) => {
						const [list, , part] = one.path.split(".");
						const all = Object.entries(item).find(([key]) => key === list)?.[1];
						const next = part ? all.map((each: object) => ({ ...each, [part]: value })) : value;

						return !schema.safeParse({ ...item, [list]: next }).success;
					})
					.map((value) => `${one.path} ${value}`),
			);
		expect(refused(SPECIES_SETTINGS, species, BotanicalSpeciesSchema)).toEqual([]);
		expect(refused(PLANT_SETTINGS, { id: "p1" }, BotanicalPlantSchema)).toEqual([]);
	});

	it("draws any plant or species that's left when the first is taken away", () => {
		const [one, two] = start.botanical.species;
		const { patch } = speciesListOf(start).withAdded(undefined, "fern");
		expect(patch.botanical?.species).toHaveLength(3);
		const plant = { x: 0.2, y: 1, tipX: 0.5, tipY: 0.2, arch: 0.5, sizeScale: 1, isPlaced: true };
		const plants = [
			{ ...plant, id: "a", speciesId: one.id },
			{ ...plant, id: "b", speciesId: two.id, x: 0.8 },
		];
		const both = drawn(optionsOf({}, { plants }));
		const last = drawn(optionsOf({}, { plants: plants.slice(1) }));
		expect(last).not.toBe(both);
		// A plant of a species that's gone is one of those that are left.
		expect(() => drawn(optionsOf({}, { plants, species: [two] }))).not.toThrow();
		expect(placedListsOf(optionsOf({}, { plants }))[0].items).toHaveLength(2);
	});
});
