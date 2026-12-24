import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";

import { buildDisplayList, type IDisplayList } from "#/doc/displayList";
import { FINISH_LOOKS } from "#/doc/finishLooks";
import {
	finishColorsOf,
	finishListOf,
	finishSettingsOf,
	LAMP_COLORS,
	LAMP_SETTINGS,
	newFinish,
} from "#/doc/finishSettings";
import { thrownFrom } from "#/doc/patternHolds";
import {
	motionAfterThrow,
	PATTERN_MOTIONS,
	presetsOn,
	type TPatternMotion,
	withPreset,
} from "#/doc/patternMotion";
import type { TOwnSetting } from "#/doc/patternOwnSettings";
import { DEFAULT_PATTERN, randomPattern } from "#/doc/patterns";
import {
	FinishesSchema,
	FinishSchema,
	MOST_FINISHES,
	type TFinish,
	type TFinishKind,
} from "#/doc/schema";
import { speckPixels } from "#/doc/specks";
import { displayListToSvg } from "#/doc/svg";
import type { IPatternPicture } from "#/editor/patternLink";
import { docOfPicture, GridSchema, patternFromLink, patternToLink } from "#/editor/patternLink";
import { lightnessOf } from "#/lib/color";

import { newListReceiver, newListSender, openedList } from "./patternWire";
import { listOfPicture } from "./pictureList";

const KINDS: TFinishKind[] = ["grain", "misprint", "glow", "light", "wear", "folds"];

const pictureOf = (finishes: TFinish[], more: Partial<IPatternPicture> = {}): IPatternPicture => ({
	width: 480,
	height: 270,
	settings: { ...randomPattern(21, "arches"), finishes },
	grid: GridSchema.parse({}),
	...more,
});

/** What's drawn, whatever its shapes and groups are called: ids are new each time. */
const drawnOf = (list: IDisplayList) =>
	JSON.stringify({
		...list,
		groups: list.groups.map(({ shapeId, drawnWithId, layers, ...rest }) => ({
			...rest,
			layers: layers?.map(({ id, ...layer }) => layer),
		})),
	});

const drawn = (finishes: TFinish[]) =>
	drawnOf(listOfPicture(pictureOf(finishes, { width: 1280, height: 720 })));

const finishOf = (kind: TFinishKind, more: object = {}) =>
	FinishSchema.parse({ ...newFinish([], kind), ...more });

/** A finish of each kind as a link may write it, and what it draws. */
const PINNED: [string, object, string][] = [
	["grain", { kind: "grain" }, "f20fce8330cb5c5f"],
	[
		"grain between two throws",
		{ kind: "grain", size: 4, balance: 0.2, shift: 0.3 },
		"a6bb1e0dda42ba32",
	],
	["misprint", { kind: "misprint" }, "345fd97a01102d6b"],
	[
		"misprint in three inks, placed by hand",
		{ kind: "misprint", inks: "three", plates: [{ id: "p1", x: 0.4, y: -0.7, turn: 1 }] },
		"f8b54a394631104d",
	],
	["glow", { kind: "glow" }, "c8ec01c30287b8ec"],
	["light", { kind: "light", lamps: [{ id: "l1" }] }, "5ac6f57abf6940ae"],
	[
		"light in dots, from a sheen and a window",
		{
			kind: "light",
			texture: "dots",
			lamps: [
				{ id: "l1", shape: "sheen", x: 0.2 },
				{ id: "l2", shape: "window", x: 0.7, turn: 20 },
			],
		},
		"3653668850311c2c",
	],
	[
		"light in specks",
		{ kind: "light", texture: "specks", lamps: [{ id: "l1" }] },
		"ab91fedc43ecde20",
	],
	["wear", { kind: "wear" }, "dd0727e4905f1099"],
	["folds", { kind: "folds" }, "3ab8912841fcc074"],
	[
		"folds placed by hand",
		{
			kind: "folds",
			creases: [
				{ id: "c1", x: 0.3 },
				{ id: "c2", y: 0.6, turn: 8 },
			],
		},
		"5048f360879b40ec",
	],
];

describe("finishes", () => {
	test("a pattern without any is drawn, and linked to, as it always was", () => {
		const picture = pictureOf([]);
		expect(docOfPicture(picture).shapes.some((shape) => shape.finish)).toBe(false);
		const held = JSON.parse(atob(patternToLink(picture).replace(/-/g, "+").replace(/_/g, "/")));
		expect(held.pattern).not.toHaveProperty("finishes");
	});

	test("a link carries them, and Randomize and Remix keep them but never throw any", () => {
		const finishes = FINISH_LOOKS.flatMap((look) => look.finishes).map((finish, at) => ({
			...finish,
			id: `f${at}`,
		}));
		const kept = finishes.slice(0, MOST_FINISHES);
		const picture = pictureOf(kept);
		expect(patternFromLink(patternToLink(picture), pictureOf([]))?.settings.finishes).toEqual(kept);
		for (const keepsKind of [true, false]) {
			const held = { kind: false, colors: false, layout: false };
			expect(thrownFrom(picture.settings, 5, held, keepsKind).finishes).toEqual(kept);
			expect(
				thrownFrom({ ...picture.settings, finishes: [] }, 5, held, keepsKind).finishes,
			).toEqual([]);
		}
	});

	test.each(KINDS)("every setting of %s changes the picture", (kind) => {
		// A light's own are worked in the texture that has them all.
		const start = finishOf(kind, kind === "light" ? { texture: "dots" } : {});
		const before = drawn([start]);
		const others = (settings: TOwnSetting<never>[], colors: { path: string }[], of: object) => [
			...settings.map((setting) => {
				const now = (of as Record<string, unknown>)[setting.path];
				const next =
					setting.type === "choice"
						? setting.options.find(({ value }) => value !== now)?.value
						: setting.type === "number"
							? // A third of its range on, which is no whole turn of what comes round again.
								(now as number) +
								((setting.max - setting.min) / 3 / (setting.by ?? 1)) * 0.31 +
								1e-3
							: !now;
				return [setting.path, setting.path === "columns" || setting.path === "rows" ? 3 : next];
			}),
			...colors.map(({ path }) => [path, "#3366cc"]),
		];
		for (const [path, value] of others(
			finishSettingsOf(start, true) as unknown as TOwnSetting<never>[],
			finishColorsOf(start),
			start,
		)) {
			expect(drawn([finishOf(kind, { ...start, [path as string]: value })]), `${path}`).not.toBe(
				before,
			);
		}
		if (start.kind === "light") {
			const [lamp] = start.lamps;
			const band = { ...start, texture: "smooth", lamps: [{ ...lamp, shape: "sheen" }] };
			const lit = drawn([finishOf(kind, band)]);
			for (const [path, value] of others(
				LAMP_SETTINGS as unknown as TOwnSetting<never>[],
				LAMP_COLORS,
				band.lamps[0],
			)) {
				const lamps = [{ ...band.lamps[0], [path as string]: value }];
				expect(drawn([finishOf(kind, { ...band, lamps })]), `lamp ${path}`).not.toBe(lit);
			}
		}
	});

	// Links hold finishes, so what one draws can't change under them: a change that fails this
	// needs a new link version, as one to a kind does (`editor/patternFingerprints.test.ts`).
	test.each(PINNED)("%s is drawn as it always was", (_, more, fingerprint) => {
		const finish = FinishSchema.parse({ id: "f1", ...more });
		const settings = { ...DEFAULT_PATTERN, kind: "arches" as const, finishes: [finish] };
		const list = listOfPicture(pictureOf([], { settings }));
		const hash = createHash("sha256").update(
			drawnOf(list).replace(
				/-?\d+\.\d+(e-?\d+)?/g,
				(number) => `${Math.round(Number(number) * 100) / 100 || 0}`,
			),
		);
		// The list only names a tile of specks, so its specks are looked at too.
		for (const fill of list.groups.flatMap(({ items }) => items.map((item) => item.fill))) {
			if (fill?.paint.kind === "specks") {
				hash.update(speckPixels(fill.paint, 1));
			}
		}
		expect(hash.digest("hex").slice(0, 16)).toBe(fingerprint);
	});

	test("a second of every kind shows, and a list takes no more than it holds", () => {
		for (const kind of KINDS) {
			const one = [newFinish([], kind)];
			expect(drawn([...one, newFinish(one, kind)]), kind).not.toBe(drawn(one));
		}
		let finishes: TFinish[] = [];
		for (let i = 0; i < MOST_FINISHES; i++) {
			finishes = finishListOf({ finishes }).withAdded(undefined, "grain").patch.finishes ?? [];
		}
		expect(FinishesSchema.safeParse(finishes).success).toBe(true);
		expect(FinishesSchema.safeParse([...finishes, { id: "one", kind: "grain" }]).success).toBe(
			false,
		);
		expect(FinishesSchema.safeParse([finishes[0], finishes[0]]).success).toBe(false);
	});

	test("what the page keeps between changes is what the document draws", () => {
		const [one, four] = [{}, { enabled: true, columns: 2, rows: 2 }].map((grid) =>
			GridSchema.parse(grid),
		);
		for (const [id, grid] of [
			["zine", one],
			["window", one],
			["night", one],
			["poster", four],
		] as const) {
			const finishes = FINISH_LOOKS.find((look) => look.id === id)?.finishes ?? [];
			const picture = pictureOf(finishes, { grid });
			expect(drawnOf(listOfPicture(picture)), id).toBe(
				drawnOf(buildDisplayList(docOfPicture(picture), 0)),
			);
		}
	});

	test("a misprint is never on paper darker than what's printed on it, which would be lost", () => {
		const finish = newFinish([], "misprint");
		// Clouds in a pale sky.
		const settings = { ...randomPattern(39, "pixelLand"), finishes: [finish] };
		const { groups } = listOfPicture(pictureOf([], { settings }));
		const paper = groups[0].items[0].fill?.paint;
		const under = listOfPicture(pictureOf([], { settings: { ...settings, finishes: [] } })).groups;
		const lightest = Math.max(
			...under.flatMap(({ items }) =>
				items.map(({ fill, stroke }) => {
					const paint = fill?.paint ?? stroke?.paint;
					return paint?.kind === "solid" ? lightnessOf(paint.color) : 0;
				}),
			),
		);
		expect(lightest).toBeGreaterThan(0.9);
		expect(paper?.kind === "solid" && lightnessOf(paper.color)).toBeGreaterThan(lightest - 0.1);
	});

	test("only what a changed finish made anew is handed over again", () => {
		const [light, grain] = [newFinish([], "light"), newFinish([], "grain")];
		const first = listOfPicture(pictureOf([light, grain]));
		const next = listOfPicture(pictureOf([light, finishOf("grain", { ...grain, shift: 0.5 })]));
		const [send, receive] = [newListSender(), newListReceiver()];
		const [before, packed] = [structuredClone(send(first)), structuredClone(send(next))];
		const sent = packed.list.groups.filter((group) => typeof group !== "number");
		expect(sent).toHaveLength(2);
		const [had, has] = [receive(before), receive(packed)].map(openedList);
		expect(had).toEqual(first);
		expect(has).toEqual(next);
		// And it's the very same group there, so it's known to be drawn alike.
		packed.list.groups.forEach((group, at) => {
			expect(typeof group === "number" && has.groups[at] === had.groups[group]).toBe(
				typeof group === "number",
			);
		});
	});

	test("grain that lives and light that moves are back where they began", () => {
		const settings = pictureOf([newFinish([], "light"), newFinish([], "grain")]).settings;
		let motion: TPatternMotion = { duration: 4, tracks: [] };
		for (const id of ["grain", "light"]) {
			const preset = PATTERN_MOTIONS.find((one) => one.id === id);
			expect(preset?.whyOff?.(settings) ?? null).toBeNull();
			if (preset) {
				motion = withPreset(motion, settings, preset, { speed: 1, amount: 30 });
				expect(presetsOn(settings, motion).get(preset.id)?.speed).toBe(1);
			}
		}
		expect(motion.tracks).toHaveLength(2);
		// Another look keeps what moves, on its own finishes, and drops what it has nothing to move by.
		const moving = (id: string) => {
			const finishes = FINISH_LOOKS.find((look) => look.id === id)?.finishes ?? [];
			const next = { ...settings, finishes };
			return [...presetsOn(next, motionAfterThrow(motion, settings, next, true)).keys()];
		};
		expect(moving("night")).toEqual(["grain", "light"]);
		expect(moving("poster")).toEqual(["grain"]);
		const doc = docOfPicture(pictureOf(settings.finishes, { motion }));
		const at = (time: number) => drawnOf(buildDisplayList(doc, time));
		expect(at(motion.duration)).toBe(at(0));
		expect(at(1)).not.toBe(at(0));
	});

	test("an SVG holds all a look is made of, and nothing that has to be fetched", () => {
		for (const look of FINISH_LOOKS) {
			const svg = displayListToSvg(listOfPicture(pictureOf(look.finishes)), { title: "" });
			expect(svg).not.toMatch(/NaN|undefined|href="(?!#|data:)/);
		}
	});
});
