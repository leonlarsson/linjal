import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import type { IDisplayList, IDrawGroup } from "#/doc/display/drawList";
import { withFinishes } from "#/doc/finishes";
import { LAMP_COLORS, LAMP_SETTINGS } from "#/doc/finishes/finishLamps";
import { FINISH_LOOKS } from "#/doc/finishes/finishLooks";
import { filled, type IFinishSheet, laid } from "#/doc/finishes/finishParts";
import {
	FinishesSchema,
	FinishSchema,
	MOST_FINISHES,
	type TFinish,
	type TFinishKind,
} from "#/doc/finishes/finishSchema";
import { finestScreenSize } from "#/doc/finishes/finishScreen";
import {
	finishColorsOf,
	finishListOf,
	finishSettingsOf,
	newFinish,
} from "#/doc/finishes/finishSettings";
import { lightOfPicture } from "#/doc/finishes/pictureLight";
import { rectPath } from "#/doc/geometry/path";
import { speckPixels } from "#/doc/look/specks";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { thrownFrom } from "#/doc/patterns/holds";
import type { TPatternMotion } from "#/doc/patterns/motion/patternMotion";
import { PATTERN_MOTIONS } from "#/doc/patterns/motion/presets";
import { motionAfterThrow, presetsOn, withPreset } from "#/doc/patterns/motion/usingPresets";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { randomPattern } from "#/doc/patterns/random";
import type { TOwnSetting } from "#/doc/patterns/settings/kinds";
import { displayListToSvg } from "#/doc/svg/svg";
import {
	docOfPicture,
	GridSchema,
	type IPatternPicture,
	patternFromLink,
	patternToLink,
} from "#/editor/patterns/patternLink";
import { labOf, lightnessOf, parseColor, toHex } from "#/lib/color";
import { IDENTITY, type TMatrix } from "#/lib/math";

import { listOfPicture } from "../pictures/pictureList";
import { newListReceiver, newListSender, openedList } from "../playing/patternWire";

const KINDS: TFinishKind[] = [
	"ascii",
	"wireframe",
	"glass",
	"grain",
	"misprint",
	"glow",
	"light",
	"wear",
	"folds",
	"ink",
	"screen",
	"split",
	"pixels",
	"dither",
];

const pictureOf = (finishes: TFinish[], more: Partial<IPatternPicture> = {}): IPatternPicture => ({
	width: 480,
	height: 270,
	settings: { ...randomPattern(21, "arches"), finishes },
	grid: GridSchema.parse({}),
	...more,
});

const drawnOf = (list: IDisplayList) =>
	JSON.stringify({
		...list,
		groups: list.groups.map(({ shapeId, drawnWithId, layers, ...rest }) => ({
			...rest,
			layers: layers?.map(({ id, ...layer }) => layer),
		})),
	});

/** With pixels over soft light, since dots are only for colors that change little by little. */
const drawn = (finishes: TFinish[]) => {
	const { settings } = pictureOf(finishes);
	const isSoft = finishes.some(({ kind }) => kind === "pixels" || kind === "dither");

	return drawnOf(
		listOfPicture(
			pictureOf(finishes, {
				width: 1280,
				height: 720,
				settings: isSoft ? { ...settings, kind: "wash" } : settings,
			}),
		),
	);
};

const finishOf = (kind: TFinishKind, more: object = {}) =>
	FinishSchema.parse({ ...newFinish([], kind), ...more });

const PALE = ["#f4efe6", "#d9cbb3", "#e8a33d"];
const DARK = ["#101318", "#23262e", "#c9ff3b", "#5b1f4e"];

const PINNED: [string, object, string, Partial<TPatternSettings>?][] = [
	["grain", { kind: "grain" }, "f20fce8330cb5c5f"],
	[
		"grain between two throws",
		{ kind: "grain", size: 4, balance: 0.2, shift: 0.3 },
		"a6bb1e0dda42ba32",
	],
	["misprint", { kind: "misprint" }, "b17d5769af1bcdee"],
	[
		"misprint in three inks, placed by hand",
		{ kind: "misprint", inks: "three", plates: [{ id: "p1", x: 0.4, y: -0.7, turn: 1 }] },
		"7101ff04b1d7e3a2",
	],
	["split color", { kind: "split" }, "398d01bb8e921a33"],
	[
		"split color in seven that turn and grow round a place",
		{ kind: "split", copies: 7, turn: 4, zoom: 0.05, slant: 3, x: 0.2, y: 0.7, strength: 0.8 },
		"c65778030cc2a89c",
	],
	["glow", { kind: "glow" }, "64dd764327861a72"],
	["light", { kind: "light", lamps: [{ id: "l1" }] }, "bbced7e0ed23548b"],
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
		"b9d1a668eb9b1e54",
	],
	[
		"light in specks",
		{ kind: "light", texture: "specks", lamps: [{ id: "l1" }] },
		"88bd049981af3e93",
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
	["one ink", { kind: "ink" }, "b318c0023f51a5c5"],
	[
		"misprint of cells on dark paper",
		{ kind: "misprint" },
		"1e67402cbe16061d",
		{ kind: "squares", colors: DARK },
	],
	[
		"misprint of dots on their own ground",
		{ kind: "misprint" },
		"5e037244ca3ae415",
		{ kind: "dots", colors: PALE },
	],
	["screen", { kind: "screen" }, "c704abb60c0b8eea"],
	[
		"screen of one color",
		{ kind: "screen", tube: "mono", size: 12, stagger: 1 },
		"17107f328b84d424",
	],
	[
		"screen of strokes given by hand",
		{
			kind: "screen",
			strokes: [
				{ id: "s1", color: "#ff8a3d", x: 0.3 },
				{ id: "s2", color: "#3d8aff", x: 0.7, drop: 0.3, strength: 0.6 },
			],
		},
		"fc9bd41d6016416c",
	],
	[
		"screen of cells on dark paper",
		{ kind: "screen" },
		"4ce870d3c66dd90c",
		{ kind: "squares", colors: DARK },
	],
	["glow over a pale picture", { kind: "glow" }, "97b8adbad315a7c8", { colors: PALE }],
	["characters", { kind: "ascii" }, "a8f2b2f052d4b3e8"],
	[
		"characters of one ink that lean along edges",
		{
			kind: "ascii",
			inks: "one",
			paperColor: "#f3ead7",
			color: "#1c1a17",
			edgeStrength: 0.8,
			swell: 1,
			characters: "letters",
			shift: 0.4,
		},
		"d1a1140aa0137b29",
	],
	[
		"blocks over a pale picture",
		{ kind: "ascii", characters: "blocks" },
		"d727d58e8afbc265",
		{ colors: PALE },
	],
	["wireframe", { kind: "wireframe", pointSize: 6 }, "1f4dfdd223057b09"],
	[
		"wireframe in one ink with all there is to it",
		{
			kind: "wireframe",
			inks: "one",
			paperColor: "#17407a",
			fill: 0.2,
			isSeeThrough: true,
			pointSize: 9,
			pointShape: "cross",
			overshoot: 20,
			handleStrength: 0.6,
			gap: 0.3,
			shift: 0.4,
			echoes: 2,
		},
		"cb07ff0c28a04b99",
	],
	["glass", { kind: "glass" }, "dc9d38e2a526147c"],
	[
		"wavy glass at an angle over half the picture",
		{ kind: "glass", shape: "wave", turn: 30, paneStart: 0.4, unevenness: 0.6, shift: 0.3 },
		"f6a0b645ff353c0c",
	],
	[
		"flat glass with no light on it",
		{ kind: "glass", shape: "flat", shine: 0, shade: 0 },
		"f64aff830e85d1b3",
	],
	["wear over a dark picture", { kind: "wear" }, "fe4ad709ce3ea3b9", { colors: DARK }],
	["dither", { kind: "dither" }, "4f449db60a9f50c1"],
	[
		"dither in chosen inks, turned",
		{ kind: "dither", palette: "inks", method: "dots", angle: 30 },
		"5f3e7c2210d4d486",
	],
	[
		"dither in pluses, each passing on what it was off by",
		{ kind: "dither", method: "smooth", shape: "plus", size: 12, stretch: 1.5 },
		"a51bd15765524a33",
	],
	[
		"dither in noise",
		{ kind: "dither", method: "noise", colorCount: 2, sharpness: 1 },
		"7604c8f36579d079",
	],
	["pixels", { kind: "pixels" }, "cada9ca48868417a"],
	[
		"bricks of a palette, with lines and relief",
		{
			kind: "pixels",
			palette: "dusk",
			size: 30,
			stretch: 2,
			isStaggered: true,
			relief: 0.6,
			outline: 0.7,
			dither: 1,
			ditherStyle: "specks",
			shift: 0.3,
		},
		"427c3066f94a5b6c",
	],
	[
		"circles on paper, few and vivid",
		{
			kind: "pixels",
			shape: "circle",
			pixelScale: 0.8,
			colorCount: 5,
			saturation: 1.6,
			isTidied: true,
		},
		"bfbe29af38279d15",
		{ colors: PALE },
	],
];

const channelsIn = (groups: IDrawGroup[]) =>
	groups
		.flatMap((group) => group.items)
		.flatMap(({ fill }) => (fill?.paint.kind === "solid" ? [parseColor(fill.paint.color)] : []))
		.map(({ r, g, b }) => [r / 255, g / 255, b / 255]);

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

	test.each<[TFinishKind, string, object]>([
		...KINDS.map((kind): [TFinishKind, string, object] => [
			kind,
			"",
			// A light's own are worked in the texture that has them all, and an ink from what Auto isn't here.
			kind === "light"
				? { texture: "dots" }
				: kind === "ink"
					? { prints: "light" }
					: kind === "split"
						? { turn: 3 }
						: {},
		]),
		["screen", " of one color", { tube: "mono" }],
		["dither", " in chosen inks and circles", { palette: "inks", shape: "circle" }],
		["pixels", " in lines and circles", { shape: "circle", outline: 1 }],
	])("every setting of %s%s changes the picture", (kind, _, more) => {
		const start = finishOf(kind, more);
		const before = drawn([start]);
		const others = (settings: TOwnSetting<never>[], colors: { path: string }[], of: object) => [
			...settings.map((setting) => {
				const now = (of as Record<string, unknown>)[setting.path];
				const next =
					setting.type === "choice"
						? setting.options.find(({ value }) => value !== now)?.value
						: setting.type === "number"
							? // A third of its range on, which is no whole turn of what comes round again, or
								(now as number) +
								(((setting.max - setting.min) / 3 / (setting.by ?? 1)) * 0.31 + 1e-3) *
									((now as number) * (setting.by ?? 1) >= setting.max ? -1 : 1)
							: !now;

				return [
					setting.path,
					["columns", "rows"].includes(setting.path)
						? 3
						: ["copies", "echoes"].includes(setting.path)
							? 5
							: next,
				];
			}),
			...colors.map(({ path }) => [path, "#3366cc"]),
		];

		for (const [path, value] of others(
			finishSettingsOf(start, true).filter(
				// What runs on past sharp corners has none here, where all is round.
				(one) => !one.isLeftOut?.(start) && one.path !== "overshoot",
			) as unknown as TOwnSetting<never>[],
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

	test("one that's turned off isn't drawn, nor is a lamp", () => {
		const [grain, light] = [
			finishOf("grain"),
			FinishSchema.parse({
				...newFinish([], "light"),
				id: "l",
				lamps: [{ id: "a" }, { id: "b", x: 0.8 }],
			}),
		];
		expect(drawn([{ ...grain, isHidden: true }, light])).toBe(drawn([light]));

		if (light.kind === "light") {
			const [a, b] = light.lamps;
			expect(drawn([{ ...light, lamps: [a, { ...b, isHidden: true }] }])).toBe(
				drawn([{ ...light, lamps: [a] }]),
			);
		}
	});

	// Links hold finishes, so what one draws can't change under them.
	test.each([2, 3, 4, 7, 9])(
		"a picture split in %i colors is all there where they meet",
		(copies) => {
			for (const middleColor of ["red", "green", "blue"] as const) {
				const finish = finishOf("split", { copies, middleColor, strength: 0.6 });
				const prints = listOfPicture(pictureOf([finish]))
					.groups.flatMap(({ layers = [] }) => layers)
					.find((layer) => layer.prints)?.prints;

				for (const channel of [0, 1, 2]) {
					const all = prints?.reduce((sum, { curves }) => sum + (curves[channel].at(-1) ?? 0), 0);
					expect(all).toBeCloseTo(1, 9);
				}
			}
		},
	);

	test.each(PINNED)("%s is drawn as it always was", (_, more, fingerprint, of) => {
		const finish = FinishSchema.parse({ id: "f1", ...more });
		const settings = { ...DEFAULT_PATTERN, kind: "arches" as const, ...of, finishes: [finish] };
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

	test.each([
		["own", PALE],
		["own", DARK],
		["three", PALE],
		["three", DARK],
	])("plates of %s inks in their places are the picture again", (inks, colors) => {
		const settings = { ...DEFAULT_PATTERN, kind: "arches" as const, colors };
		const finish = finishOf("misprint", { inks, plates: [{ id: "p1", x: 0, y: 0 }] });
		const wanted = channelsIn(listOfPicture(pictureOf([], { settings })).groups);
		const { groups } = listOfPicture(
			pictureOf([], { settings: { ...settings, finishes: [finish] } }),
		);
		const [paper] = channelsIn(groups.splice(0, 1));
		const plates = [...new Set(groups.map((group) => group.layers?.at(0)))].flatMap((layer) => {
			const printed = channelsIn(groups.filter((group) => group.layers?.at(0) === layer).slice(1));

			return (layer?.prints ?? [null]).map((print) =>
				printed.map((color) =>
					color.map((value, i) => {
						const at = value * ((print?.curves[i].length ?? 1) - 1);
						const [from, to] = [Math.floor(at), Math.ceil(at)].map((k) => print?.curves[i][k] ?? 0);

						return print ? from + (to - from) * (at % 1) : value;
					}),
				),
			);
		});
		expect(plates.length).toBeGreaterThan(1);
		const isDark = groups[0].layers?.at(0)?.blend === "screen";
		wanted.forEach((color, k) => {
			color.forEach((value, i) => {
				const mixed = plates.reduce(
					(made, plate) => (isDark ? 1 - (1 - made) * (1 - plate[k][i]) : made * plate[k][i]),
					paper[i],
				);
				expect(Math.abs(mixed - value)).toBeLessThan(0.035);
			});
		});
	});

	test("the inks and the paper stay as they are while the colors turn", () => {
		for (const [inks, kind] of [
			["own", "squares"],
			["three", "arches"],
		] as const) {
			const pressAt = (colorOffset: number) => {
				const of = { kind, coloring: "palette" as const, colors: [...PALE, ...DARK], colorOffset };
				const finishes = [finishOf("misprint", { inks })];
				const { groups } = listOfPicture(
					pictureOf([], { settings: { ...DEFAULT_PATTERN, ...of, finishes } }),
				);
				const plates = new Map(
					groups.flatMap(({ layers = [] }) => layers.map((one) => [one.id, one])),
				);

				return JSON.stringify([
					channelsIn(groups.slice(0, 1)),
					[...plates.values()].map(({ blend, prints }) => ({ blend, prints })),
				]);
			};
			const atRest = pressAt(0);

			for (const turned of [0.07, 0.21, 0.5, 0.83]) {
				expect(pressAt(turned)).toBe(atRest);
			}
		}
	});

	test("one ink is printed before the plates, wherever the two are in the list", () => {
		const [ink, plates] = [finishOf("ink", {}), { ...finishOf("misprint", {}), id: "f2" }];
		expect(drawn([plates, ink])).toBe(drawn([ink, plates]));
		expect(drawn([ink, plates])).not.toBe(drawn([ink]));
		expect(drawn([ink, plates])).not.toBe(drawn([plates]));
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

	test("a misprint is never on paper that something printed on it would be lost on", () => {
		const paperOf = (settings: TPatternSettings) => {
			const finishes = [newFinish([], "misprint")];
			const { groups } = listOfPicture(pictureOf([], { settings: { ...settings, finishes } }));
			const paint = groups[0].items[0].fill?.paint;

			return paint?.kind === "solid" ? lightnessOf(paint.color) : Number.NaN;
		};
		// Clouds in a pale sky: ink only darkens.
		const land = { ...DEFAULT_PATTERN, ...randomPattern(39, "pixelLand") };
		const under = listOfPicture(pictureOf([], { settings: land })).groups;
		const lightest = Math.max(
			...under.flatMap(({ items }) =>
				items.map(({ fill, stroke }) => {
					const paint = fill?.paint ?? stroke?.paint;

					return paint?.kind === "solid" ? lightnessOf(paint.color) : 0;
				}),
			),
		);
		expect(lightest).toBeGreaterThan(0.9);
		expect(paperOf(land)).toBeGreaterThan(lightest - 0.1);
		// Black dots on a dark ground: pale ink only lightens.
		const colors = ["#34395a", "#05060a", "#c9ff3b"];
		expect(paperOf({ ...DEFAULT_PATTERN, kind: "dots", colors })).toBeLessThan(0.15);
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

	test("what lives, shimmers, is typed again, slides or moves is back where it began", () => {
		const settings = pictureOf([
			newFinish([], "light"),
			newFinish([], "grain"),
			newFinish([], "pixels"),
			newFinish([], "ascii"),
			finishOf("wireframe", { gap: 0.4 }),
			newFinish([], "glass"),
		]).settings;
		let motion: TPatternMotion = { duration: 4, tracks: [] };

		for (const id of ["grain", "light", "shimmer", "typing", "running", "glass"]) {
			const preset = PATTERN_MOTIONS.find((one) => one.id === id);
			expect(preset?.whyOff?.(settings) ?? null).toBeNull();

			if (preset) {
				motion = withPreset(motion, settings, preset, { speed: 1, amount: 30 });
				expect(presetsOn(settings, motion).get(preset.id)?.speed).toBe(1);
			}
		}

		expect(motion.tracks).toHaveLength(6);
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

	test("a dither shimmers, unless its specks have no places in a grid", () => {
		const shimmer = PATTERN_MOTIONS.find(({ id }) => id === "shimmer");
		const whyOff = (more: object) =>
			shimmer?.whyOff?.(pictureOf([finishOf("dither", more)]).settings) ?? null;
		expect(whyOff({})).toBeNull();
		expect(whyOff({ method: "smooth" })).toContain("another method");
		const { settings } = pictureOf([finishOf("dither")]);
		expect(shimmer?.propertyIn?.(settings)).toBe("finishes.dither1.shift");
	});

	test("a screen shows a picture's own colors, as light and in their places", () => {
		const screen = finishOf("screen");
		const box = { minX: 0, minY: 0, maxX: 480, maxY: 270 };
		const sheet: IFinishSheet = {
			id: "sheet",
			box,
			unit: 1,
			matrix: IDENTITY,
			colors: [],
			ground: "#000000",
			layers: [],
		};
		const picture = [
			laid(sheet, "left", [filled(rectPath(0, 0, 240, 270), "#d02010")]),
			laid(sheet, "right", [filled(rectPath(240, 0, 240, 270), "#1030d0")]),
		];
		const made = withFinishes(picture, [screen], sheet);
		const light = lightOfPicture(made, {
			width: 48,
			height: 27,
			matrix: [0.1, 0, 0, 0.1, 0, 0],
			ground: "#000000",
		});
		const meanOf = (from: number, to: number) =>
			[0, 1, 2].map((k) => {
				let sum = 0;

				for (let y = 4; y < 23; y++) {
					for (let x = from; x < to; x++) {
						sum += light[(y * 48 + x) * 4 + k];
					}
				}

				return sum / 19 / (to - from);
			});
		const [left, right] = [meanOf(4, 20), meanOf(28, 44)];
		expect(left[0]).toBeGreaterThan(0.45);
		expect(left[0]).toBeGreaterThan(left[2] * 2);
		expect(right[2]).toBeGreaterThan(0.45);
		expect(right[2]).toBeGreaterThan(right[0] * 2);
	});

	test("a screen has no more strokes than it can draw, however fine and however long", () => {
		for (const [width, height] of [
			[1920, 1080],
			[16, 8000],
			[8000, 16],
		]) {
			const finish = finishOf("screen", { size: 5, cellWidth: 0.15 });
			const list = listOfPicture(pictureOf([finish], { width, height }));
			const marks = list.groups
				.filter(({ blend }) => blend === "normal")
				.flatMap(({ items }) => items)
				.flatMap(({ path }) => path)
				.reduce((sum, segment) => sum + (segment[0] === "D" ? segment[3].length / 2 : 0), 0);
			expect(marks).toBeGreaterThan(0);
			expect(marks).toBeLessThan(200_000);
		}
	});

	test("a finer screen has finer rows, down to the finest there can be", () => {
		const rowOf = (size: number, more: object = {}) => {
			const finish = finishOf("screen", { size, fringeDrop: 0, ...more });
			const [strokes] = listOfPicture(pictureOf([finish])).groups.filter(({ shapeId }) =>
				shapeId.endsWith("-strokes"),
			);
			const ys = strokes.items.flatMap(({ path: [mark] }) =>
				mark[0] === "D" ? Array.from(mark[3]).filter((_, i) => i % 2 === 1) : [],
			);
			const rows = [...new Set(ys)].sort((a, b) => a - b);

			return (rows[rows.length - 1] - rows[0]) / (rows.length - 1);
		};
		const unit = rowOf(40) / 40;

		for (const more of [{}, { tube: "mono", cellWidth: 0.2 }]) {
			const finish = finishOf("screen", more) as Extract<TFinish, { kind: "screen" }>;
			const finest = finestScreenSize(finish, { width: 1920, height: 1080 });
			expect(finest).toBeLessThan(13);
			const rows = [finest, finest + 1, 15, 17, 18, 24].map((size) => rowOf(size, more) / unit);

			for (const [i, size] of [finest, finest + 1, 15, 17, 18, 24].entries()) {
				expect(rows[i]).toBeCloseTo(size, 1);
			}

			expect(rowOf(finest - 3, more) / unit).toBeGreaterThan(finest - 1.01);
		}
	});

	test("a color keeps its hue on a screen, whatever its cells and strokes are", () => {
		const box = { minX: 0, minY: 0, maxX: 240, maxY: 135 };
		const comesTo = (color: string, more: object) => {
			const sheet: IFinishSheet = {
				id: "sheet",
				box,
				unit: 1,
				matrix: IDENTITY,
				colors: [],
				ground: color,
				layers: [],
			};
			const field = [laid(sheet, "field", [filled(rectPath(0, 0, 240, 135), color)])];
			const made = withFinishes(field, [finishOf("screen", more)], sheet);
			const [width, height] = [300, 160];
			const matrix: TMatrix = [2, 0, 0, 2, -90, -55];
			const seen = lightOfPicture(made, { width, height, matrix, ground: "#000000" });
			const sum = [0, 0, 0];

			for (let i = 0; i < seen.length; i += 4) {
				for (let k = 0; k < 3; k++) {
					sum[k] += (seen[i + k] * 255) / (width * height);
				}
			}

			return toHex({ r: sum[0], g: sum[1], b: sum[2], a: 1 });
		};
		const own = [
			{ id: "s1", color: "#ff3020", x: 0.2, width: 0.4 },
			{ id: "s2", color: "#30e040", x: 0.5, width: 0.25, drop: 0.2 },
			{ id: "s3", color: "#3050ff", x: 0.8, width: 0.35, drop: 0.1 },
		];

		for (const more of [
			{},
			{ cellWidth: 0.7 },
			{ stagger: 1, fringeDrop: 0.4 },
			{ strokes: own },
		]) {
			for (const color of [
				"#ffffff",
				"#f3ead6",
				"#808080",
				"#e0ac8c",
				"#8ec5ea",
				"#c8321e",
				"#e0b45a",
			]) {
				const [, a, b] = labOf(color);
				const [, seenA, seenB] = labOf(comesTo(color, more));
				expect(Math.hypot(a - seenA, b - seenB)).toBeLessThan(0.025);
			}
		}
	});

	test("evenly lined gray stays gray on a screen, and in one tone", () => {
		const box = { minX: 0, minY: 0, maxX: 480, maxY: 270 };
		const sheet: IFinishSheet = {
			id: "sheet",
			box,
			unit: 1,
			matrix: IDENTITY,
			colors: [],
			ground: "#303030",
			layers: [],
		};
		// As wide as what's between them, and they never fall in the rows alike.
		const lines = Array.from({ length: 41 }, (_, i) =>
			filled(rectPath(0, i * 6.7, 480, 3.35), "#d0d0d0"),
		);
		const made = withFinishes(
			[laid(sheet, "lines", lines)],
			[finishOf("screen", { fringeDrop: 0 })],
			sheet,
		);
		// A place across all of each row, which is 13 high: they lie from the middle out.
		const [width, height] = [800, 20];
		const matrix: TMatrix = [2, 0, 0, 1 / 13, -80, 10 - 135 / 13];
		const seen = lightOfPicture(made, { width, height, matrix, ground: "#000000" });
		const tones = Array.from({ length: height - 2 }, (_, row) => {
			const sum = [0, 0, 0];

			for (let x = 0; x < width; x++) {
				for (let k = 0; k < 3; k++) {
					sum[k] += (seen[((row + 1) * width + x) * 4 + k] * 255) / width;
				}
			}

			return labOf(toHex({ r: sum[0], g: sum[1], b: sum[2], a: 1 }));
		});

		for (const [, a, b] of tones) {
			expect(Math.hypot(a, b)).toBeLessThan(0.015);
		}

		const lights = tones.map(([light]) => light);
		expect(Math.max(...lights) - Math.min(...lights)).toBeLessThan(0.12);
	});

	test("a screen's halos are one layer of light, on a dark glass and on a light one", () => {
		for (const [screenColor, blend] of [
			["#08080c", "screen"],
			["#f2ead8", "multiply"],
		]) {
			const list = listOfPicture(pictureOf([finishOf("screen", { screenColor, halo: 0.5 })]));
			const blended = list.groups.filter((group) => group.blend !== "normal");
			expect(blended.map((group) => group.blend)).toEqual([blend]);
			expect(blended[0].items.length).toBeGreaterThan(1);
		}
	});

	test("an SVG holds all a look is made of, and nothing that has to be fetched", () => {
		for (const look of FINISH_LOOKS) {
			const svg = displayListToSvg(listOfPicture(pictureOf(look.finishes)), { title: "" });
			expect(svg).not.toMatch(/NaN|undefined|href="(?!#|data:)/);
		}
	});
});
