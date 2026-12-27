import { describe, expect, it } from "vitest";

import { checkDoc } from "./check";
import { newDoc } from "./makers";
import { CITY_LISTS } from "./patternCityThings";
import { motifOf, type TMotifId } from "./patternMotifs";
import {
	isKeyframable,
	PATTERN_MOTIONS,
	type TPatternMotion,
	withSettingsEdit,
} from "./patternMotion";
import {
	CONNECTION_SETTINGS,
	dealtAsChosen,
	newHotspot,
	newMotif,
	OWN_KEYS,
	ownGroupsOf,
	ownPatch,
	ownPathIn,
	ownSettingsOf,
	ownValueOf,
	placedListsOf,
	type TConnection,
	type TOwnSetting,
	withOwnScaled,
	withoutHotspot,
} from "./patternOwnSettings";
import {
	changedUnderAll,
	makePattern,
	PATTERN_KINDS,
	patternKindOf,
	patternSettingName,
	randomPattern,
	settingsUnderAll,
	startingSettingsOf,
	type TPatternOptions,
	variantOf,
	whyNoStyle,
	withOwnListsOf,
} from "./patterns";
import { withStripeColors } from "./patternWeaveStripes";
import { HeatSchema, PatternSchema, SashikoSchema, WeaveSchema } from "./schema";

const KINDS = [
	"truchet",
	"heatmap",
	"dither",
	"nuIndustrial",
	"sashiko",
	"ridgelines",
	"isometricCity",
	"weave",
	"oneLine",
	"opArt",
	"pixelLand",
	"guilloche",
	"botanical",
	"engraving",
	"spectrogram",
	"scanlines",
	"growth",
	"splitColor",
	"lightBars",
	"lightBubbles",
	"ascii",
	"readouts",
	"figures",
	"coral",
	"map",
	"circuitBoard",
	"turing",
	"marbling",
] as const;
const BOX = { minX: 0, minY: 0, maxX: 480, maxY: 300 };

type TSettings = Omit<TPatternOptions, "box">;

/** What settings draw, as one text: the same for two that draw alike. */
const drawn = (settings: TSettings) =>
	JSON.stringify(makePattern({ ...settings, box: BOX }).shapes, (key, value) =>
		key === "id" || key === "groupId" || key === "a" || key === "b" ? undefined : value,
	);

/** Another value than the one it has, that its field could give it. */
const otherValue = (settings: TSettings, one: TOwnSetting) => {
	const now = ownValueOf(settings, one.path);
	if (one.type === "switch") {
		return !now;
	}
	if (one.type === "choice") {
		return one.options.find((option) => option.value !== now)?.value;
	}
	if (one.type === "color") {
		return "#c04030";
	}
	const by = one.by ?? 1;
	const middle = one.min + Math.round((one.max - one.min) / 2 / one.step) * one.step;
	return (middle === (now as number) * by ? one.max : middle) / by;
};

/** What a kind's own settings are a list of, whose fields work the first. */
const LISTS = [
	...["grounds", "specks", "heroes", "grids", "seams", "hems", "mends", "stripes"],
	...["lights", "peakBands", "streaks", "shines", "finishes"],
	...["pulses", "sways", "swells", "glows", "endDots", "falls", "cloudDecks", "shadows", "sweeps"],
];

/** The numbers that take no keyframes. */
const NEVER_MOVING = [
	// How fast pulses and waves go is a whole number a loop, all the way through it.
	"oneLine.pulses.*.speed",
	"ridgelines.waveDrift",
	// At every other value of these a Botanical grows another way, with nothing between.
	...["fullness", "overlap", "shadows.*.sizeScale", "shadows.*.fullness"].map(
		(path) => `botanical.${path}`,
	),
	// Counts, and what every cell's place hangs on.
	...["laneCount", "colorSteps", "cellStretch"].map((path) => `spectrogram.${path}`),
	// Counts.
	"scanlines.lightSteps",
	"scanlines.pixelWidth",
	"growth.rodWidth",
	"growth.shadeCount",
	"growth.fineBeds",
	"split.figureCount",
	"lightBars.rowCount",
	"lightBars.cutCount",
	"marbling.ringCount",
	"marbling.swirlCount",
	"marbling.strokeCount",
	"marbling.speckCount",
	"marbling.foldCount",
	"marbling.sliceCount",
	"turing.layerCount",
	"circuitBoard.lightRounds",
	"map.climb",
	"coral.symmetry",
	"coral.layerCount",
	"figures.lobeCount",
	"figures.sliceCount",
	"figures.copyCount",
	"readouts.echoCount",
	"ascii.chunk",
	"ascii.mirrorCount",
	"ascii.beatCount",
	"lightBubbles.echoCount",
	"lightBubbles.cornerCount",
	"lightBubbles.wobbleCount",
	"lightBubbles.trailCount",
];

const CITY_THINGS = Object.keys(CITY_LISTS);

const variantsOf = (kind: (typeof KINDS)[number]) =>
	(patternKindOf(kind).variants ?? []).map((one) => one.value);

describe("the settings only one kind goes by", () => {
	it("are all listed, each within what a pattern can hold", () => {
		const listed = KINDS.flatMap((kind) => ownSettingsOf(kind).map((one) => one.path)).sort();
		const held = OWN_KEYS.flatMap((key) =>
			Object.entries(startingSettingsOf("heatmap")[key]).flatMap(([name, value]) =>
				// A city's and an Engraving's lights are shown one by one, as all they have several of are.
				LISTS.includes(name) && key !== "city" && key !== "engraving"
					? Object.keys((value as object[])[0])
							.filter((part) => part !== "id")
							.map((part) => `${key}.${name}.*.${part}`)
					: [`${key}.${name}`],
			),
		)
			// Lists, whose items have settings of their own, and a draft, which has a field of its own.
			.filter(
				(path) =>
					![
						"heat.points",
						"heat.connections",
						"sashiko.motifs",
						"ridgelines.landforms",
						"ridgelines.orbs",
						"ridgelines.waves",
						"ridgelines.rims",
						"city.places",
						...CITY_THINGS.map((list) => `city.${list}`),
						"weave.ownDraft",
						"weave.areas",
						"weave.warpStripes",
						"weave.weftStripes",
						"oneLine.focuses",
						"oneLine.companions",
						"opArt.warps",
						"opArt.tunnels",
						// And whether those are the seed's, which goes with them.
						"pixelLand.things",
						"pixelLand.dealsThings",
						"guilloche.rosettes",
						"guilloche.ribbons",
						"guilloche.borders",
						"guilloche.fields",
						"botanical.species",
						"botanical.plants",
						"engraving.forms",
						"engraving.lights",
						"engraving.hatches",
						"engraving.folds",
						"spectrogram.voices",
						"spectrogram.dealsVoices",
						"figures.dealsCards",
						"figures.cards",
						"marbling.touches",
						"turing.places",
						"circuitBoard.parts",
						"coral.pieces",
						"map.pieces",
						"readouts.dealsCards",
						"readouts.cards",
						"ascii.dealsScenes",
						"ascii.scenes",
						"lightBubbles.dealsBubbles",
						"lightBubbles.bubbles",
						"lightBars.dealsRows",
						"lightBars.rows",
						"split.dealsFigures",
						"split.figures",
						...["pictures", "dealsPictures", "strokes", "bands", "faults", "ghosts"].map(
							(path) => `scanlines.${path}`,
						),
					].includes(path),
			)
			.sort();
		expect(listed).toEqual(held);
		for (const kind of KINDS) {
			const start = startingSettingsOf(kind);
			for (const one of ownSettingsOf(kind)) {
				const ends =
					one.type === "number"
						? [one.min / (one.by ?? 1), one.max / (one.by ?? 1)]
						: one.type === "choice"
							? one.options.map((option) => option.value)
							: one.type === "color"
								? [null, one.autoColor]
								: [true, false];
				for (const value of ends) {
					const settings = { ...start, ...ownPatch(start, one.path, value), box: BOX };
					expect(PatternSchema.safeParse(settings).success, `${one.path} ${value}`).toBe(true);
				}
				expect(isKeyframable(start, ownPathIn(start, one.path)), one.path).toBe(
					one.type === "color" || (one.type === "number" && !NEVER_MOVING.includes(one.path)),
				);
				expect(patternSettingName(start, ownPathIn(start, one.path))).toBe(one.name);
			}
		}
	});

	// A setting is tried in the few looks that between them reach every reason there is to grey one,
	// with every style and every state in one of them: all of each with all of the other took minutes
	// and found nothing more. A new reason that none of them reaches gets a look of its own here.
	it.each([
		["sheet", 0],
		["sheet", 2],
		["poster", 0],
		["poster", 2],
		["panels", 0],
		["icons", 3],
		["tape", 1],
	] as const)(
		"change Nu Industrial as %s in state %i, or say why they don't",
		{ timeout: 30_000 },
		(variant, index) => {
			const start = startingSettingsOf("nuIndustrial");
			const [hero] = start.nuIndustrial.heroes;
			const [grid] = start.nuIndustrial.grids;
			const plain: TSettings = { ...start, variant, size: 50, stray: 0.7, cellGap: 0.1 };
			const states: Partial<TSettings["nuIndustrial"]>[] = [
				{ fullness: 0.8, accentShare: 0.6, markKinds: 6, iconSet: "parts", cornerStyle: "cut" },
				{ fullness: 0.8, accentShare: 0.6, heroes: [{ ...hero, subject: "ribs" }] },
				{ accentShare: 0, iconShare: 0, heroes: [], grids: [] },
				{ iconShare: 0, heroes: [], grids: [{ ...grid, style: "lines" }] },
			];
			const bad: string[] = [];
			const base = { ...plain, nuIndustrial: { ...start.nuIndustrial, ...states[index] } };
			const now = drawn(base);
			for (const one of ownSettingsOf("nuIndustrial")) {
				// A share can be too close to what it was to tell in one throw, so its ends are tried too.
				const values =
					one.type === "number"
						? [one.min / (one.by ?? 1), otherValue(base, one), one.max / (one.by ?? 1)]
						: [otherValue(base, one)];
				const changes = values.some(
					(value) => drawn({ ...base, ...ownPatch(base, one.path, value) }) !== now,
				);
				const whyOff = one.whyOff?.(base) ?? null;
				if (changes === (whyOff !== null)) {
					bad.push(`${one.path}: ${whyOff}`);
				}
			}
			expect(bad).toEqual([]);
		},
	);

	// Sashiko's go by how many pieces of cloth there are, and whether a motif's lines are one stitch each.
	it.each([
		["hemp", "cloth"],
		["hemp", "mended"],
		["hemp", "pieced"],
		["hemp", "flowing"],
		["hemp", "chosen"],
		["persimmon", "cloth"],
	] as const)(
		"change Sashiko as %s, %s, or say why they don't",
		{ timeout: 30_000 },
		(variant, state) => {
			const start = startingSettingsOf("sashiko");
			const [[mends], [hem], [seam], [stripes]] = [
				start.sashiko.mends,
				start.sashiko.hems,
				start.sashiko.seams,
				start.sashiko.stripes,
			];
			const own: Record<typeof state, Partial<TSettings["sashiko"]>> = {
				cloth: {},
				mended: { mends: [{ ...mends, count: 3 }], stripes: [] },
				pieced: {
					patchCount: 6,
					seams: [{ ...seam, style: "whip" }],
					stripes: [{ ...stripes, share: 0.5 }],
					threadColoring: "one",
				},
				flowing: { hems: [{ ...hem, rowCount: 2 }], chalkStrength: 0.5 },
				chosen: {
					patchCount: 6,
					hems: [{ ...hem, rowCount: 1 }],
					stripes: [{ ...stripes, share: 0.5 }],
					motifs: SashikoSchema.parse({ motifs: [{ id: "m1" }, { id: "m2", motif: "rice" }] })
						.motifs,
				},
			};
			const base: TSettings = {
				...start,
				variant,
				size: 110,
				colors: state === "cloth" ? start.colors : ["#22355c", "#f3ead7", "#c9553c", "#9db6cf"],
				flowShift: state === "flowing" ? 0.4 : 0,
				sashiko: { ...start.sashiko, ...own[state] },
			};
			const now = drawn(base);
			const bad: string[] = [];
			for (const one of ownSettingsOf("sashiko")) {
				const values =
					one.type === "number"
						? [one.min / (one.by ?? 1), otherValue(base, one), one.max / (one.by ?? 1)]
						: one.type === "choice"
							? one.options.map((option) => option.value)
							: [otherValue(base, one)];
				const changes = values.some(
					(value) => drawn({ ...base, ...ownPatch(base, one.path, value) }) !== now,
				);
				const whyOff = one.whyOff?.(base) ?? null;
				// This one is what Flow goes by, so at rest there's nothing for it to do.
				const isAtRest = one.path === "sashiko.unpickedShare" && base.flowShift === 0;
				if (changes === (whyOff !== null || isAtRest)) {
					bad.push(`${one.path}: ${whyOff}`);
				}
			}
			expect(bad).toEqual([]);
		},
	);

	// So do Weave's, and by what else is set: whether it has depth, one color or many, or streaks.
	it.each([
		["twill", 0],
		["twill", 2],
		["twill", 4],
		["twill", 5],
		["plain", 6],
		["herringbone", 8],
		["diamond", 3],
		["satin", 1],
		["basket", 7],
		["cane", 9],
		["hexagonal", 10],
		["own", 0],
	] as const)(
		"change Weave as %s in state %i, or say why they don't",
		{ timeout: 60_000 },
		(variant, index) => {
			const start = startingSettingsOf("weave");
			const { weave } = start;
			const [streak] = weave.streaks;
			const [finish] = weave.finishes;
			const four = start.colors;
			const { warpStripes, areas } = WeaveSchema.parse({
				warpStripes: [
					{ id: "t1", strandCount: 3, finish: { enabled: true } },
					{ id: "t2", strandCount: 2, colorNumber: 3, widthScale: 2, finish: { enabled: true } },
				],
				areas: [{ id: "a1", strandCount: 2 }],
			});
			// Played a little way in, so what only moves shows.
			const plain: TSettings = { ...start, variant, size: 24, flowShift: 0.13 };
			const states: Partial<TSettings>[] = [
				{ weave: { ...weave, streaks: [{ ...streak, share: 0.7 }] } },
				{
					weave: { ...weave, warpOrder: "tartan", weftOrder: "mixed", splitsColors: false },
					stray: 0.6,
				},
				{ weave: { ...weave, depth: 0, gloss: 0, shines: [], streaks: [] }, cellGap: 0 },
				{ colors: four.slice(0, 3), weave: { ...weave, depth: 0, tucksUnder: false } },
				{ colors: four.slice(0, 2), cellGap: 0.2, weave: { ...weave, endRoundness: 1 } },
				{
					weave: { ...weave, warpOrder: "single", weftOrder: "blend", fiberCount: 4 },
					cellGap: 0,
					hasLines: true,
				},
				// Strands in stripes: the weft's the warp's, or dealt, or its own, each spun its own way.
				{ weave: { ...weave, warpStripes, splitsColors: false } },
				{ weave: { ...weave, warpStripes, warpOrder: "single", splitsColors: true } },
				{ weave: { ...weave, warpStripes, weftStripes: warpStripes.slice(1), areas } },
				// Some of the strands spun another way than the rest, and all that run across.
				{ weave: { ...weave, depth: 0, gloss: 0, finishes: [{ ...finish, share: 0.5 }] } },
				{ weave: { ...weave, finishes: [{ ...finish, share: 1, strands: "both" }] } },
			];
			const base = { ...plain, ...states[index] };
			const now = drawn(base);
			const bad: string[] = [];
			for (const one of ownSettingsOf("weave")) {
				// Counts of strands come round again, so one more is tried as well as the ends.
				const more = one.type === "number" ? (ownValueOf(base, one.path) as number) + 1 : 0;
				const values =
					one.type === "number"
						? [
								one.min / (one.by ?? 1),
								otherValue(base, one),
								one.max / (one.by ?? 1),
								...(more <= one.max / (one.by ?? 1) ? [more] : []),
							]
						: one.type === "choice"
							? one.options.map(({ value }) => value)
							: [otherValue(base, one)];
				const changes = values.some(
					(value) => drawn({ ...base, ...ownPatch(base, one.path, value) }) !== now,
				);
				const whyOff = one.whyOff?.(base) ?? null;
				if (changes === (whyOff !== null)) {
					bad.push(`${one.path}: ${whyOff}`);
				}
			}
			expect(bad).toEqual([]);
		},
	);

	it.each(["heatmap", "dither"] as const)(
		"each change what's drawn, or say why they don't: %s",
		(kind) => {
			// Something for every setting to work on.
			const start = startingSettingsOf(kind);
			const full: TSettings = {
				...start,
				heat: {
					...start.heat,
					grounds: [{ ...start.heat.grounds[0], style: "hexagons" }],
					specks: [{ ...start.heat.specks[0], count: 200 }],
					pathCount: 30,
				},
				dither: { ...start.dither, glowStrength: 1 },
				truchet: { ...start.truchet, swell: 0.5 },
				size: 12,
			};
			const now = drawn(full);
			for (const one of ownSettingsOf(kind)) {
				expect(one.whyOff?.(full) ?? null, one.path).toBeNull();
				const changed = { ...full, ...ownPatch(full, one.path, otherValue(full, one)) };
				expect(drawn(changed) !== now, one.path).toBe(true);
			}
			// Greyed, a setting truly does nothing.
			const bare: TSettings = {
				...full,
				variant: kind === "heatmap" ? "orbits" : "",
				heat: { ...full.heat, grounds: [], specks: [], pulseStrength: 0, glowStrength: 0 },
				dither: { ...full.dither, glowStrength: 0 },
			};
			const off = ownSettingsOf(kind).filter((one) => one.whyOff?.(bare));
			expect(off.length).toBeGreaterThan(0);
			for (const one of off) {
				const changed = { ...bare, ...ownPatch(bare, one.path, otherValue(bare, one)) };
				const lit = (settings: TSettings) => drawn(settings).replace(/"radius":[\d.]+/g, "");
				expect(lit(changed) === lit(bare), `${one.path} is greyed but does something`).toBe(true);
			}
		},
	);

	it("say of every Sashiko style whether its stitches have a length of their own", () => {
		const length = ownSettingsOf("sashiko").find((one) => one.path === "sashiko.stitchLength");
		for (const variant of variantsOf("sashiko")) {
			const settings = { ...startingSettingsOf("sashiko"), variant };
			const { isOneStitch = false } = motifOf(variant as TMotifId, 1);
			expect(length?.whyOff?.(settings) != null, variant).toBe(isOneStitch);
		}
	});

	it("are counted under All, and none show on another kind", () => {
		expect(settingsUnderAll(startingSettingsOf("heatmap"))).toContain("Bundling");
		expect(settingsUnderAll(startingSettingsOf("waves"))).not.toContain("Bundling");
		expect(ownGroupsOf("waves")).toEqual([]);
	});

	it("scale what's measured in px, and nothing else", () => {
		const start = startingSettingsOf("heatmap");
		const half = withOwnScaled(start, 0.5);
		expect(half.heat.specks[0].size).toBe(start.heat.specks[0].size / 2);
		expect(half.heat.glowReach).toBe(start.heat.glowReach / 2);
		expect(half.heat.pathCount).toBe(start.heat.pathCount);
	});
});

describe("motifs chosen for a Sashiko", () => {
	const start: TSettings = { ...startingSettingsOf("sashiko"), seed: 5 };
	const chosen = (...motifs: TMotifId[]): TSettings => ({
		...start,
		sashiko: {
			...start.sashiko,
			patchCount: 9,
			motifs: motifs.map((motif, i) => ({ id: `m${i + 1}`, motif, share: 0.5, scale: 1, turn: 0 })),
		},
	});

	it("start as those it's dealt, or one more that isn't there yet", () => {
		const settings = { ...start, sashiko: { ...start.sashiko, patchCount: 9, motifCount: 4 } };
		const dealt = dealtAsChosen(settings);
		expect(dealt.map((one) => one.id)).toEqual(["m1", "m2", "m3", "m4"]);
		expect(dealt[0].motif).toBe(variantOf(settings));
		expect(new Set(dealt.map((one) => one.motif)).size).toBe(4);
		const [first, , third] = dealt;
		const listed = { ...settings, sashiko: { ...settings.sashiko, motifs: [first, third] } };
		expect(newMotif(listed)).toMatchObject({ id: "m2", motif: dealt[1].motif });
		// With every one there, another is the style's own again, to have at another size.
		const all = { ...settings, sashiko: { ...settings.sashiko, motifCount: 14 } };
		const full = { ...all, sashiko: { ...all.sashiko, motifs: dealtAsChosen(all) } };
		expect(newMotif(full)).toMatchObject({ id: "m15", motif: variantOf(settings) });
	});

	it("leave the style and what's dealt nothing to do, and say so", () => {
		const settings = chosen("waves", "net");
		const count = ownSettingsOf("sashiko").find((one) => one.path === "sashiko.motifCount");
		expect(whyNoStyle(settings)).not.toBeNull();
		expect(count?.whyOff?.(settings)).toBeTruthy();
		// Colored by motif, its threads go by the list too.
		for (const threadColoring of ["patch", "motif"] as const) {
			const own = { ...settings, sashiko: { ...settings.sashiko, threadColoring } };
			expect(drawn({ ...own, variant: "rice" })).toBe(drawn(own));
			expect(drawn({ ...own, sashiko: { ...own.sashiko, motifCount: 2 } })).toBe(drawn(own));
		}
		expect(whyNoStyle(chosen())).toBeNull();
		expect(changedUnderAll(settings, chosen())).toEqual(["Chosen motifs"]);
	});

	it("take keyframes, named by their place, which go when they do", () => {
		const settings = chosen("waves", "net", "hemp");
		const path = "sashiko.motifs.m2.turn";
		expect(isKeyframable(settings, path)).toBe(true);
		expect(patternSettingName(settings, path)).toBe("Motif 2 turn");
		const motion = {
			duration: 4,
			tracks: [
				{ property: path, keys: [{ id: "a", time: 0, value: 20, ease: "linear" as const }] },
			],
		} as TPatternMotion;
		const motifs = settings.sashiko.motifs.filter((one) => one.id !== "m2");
		const without = { ...settings, sashiko: { ...settings.sashiko, motifs } };
		expect(withSettingsEdit(settings, motion, settings, without, 0).motion.tracks).toEqual([]);
	});

	it("are kept by Remix, as hotspots are", () => {
		const settings = chosen("waves", "net");
		const remixed = withOwnListsOf(settings, randomPattern(3, "sashiko"));
		expect(remixed.sashiko.motifs).toEqual(settings.sashiko.motifs);
		expect(remixed.sashiko.patchCount).toBe(randomPattern(3, "sashiko").sashiko.patchCount);
	});
});

describe("stripes and areas of a Weave", () => {
	const start: TSettings = startingSettingsOf("weave");
	const { warpStripes, areas } = WeaveSchema.parse({
		warpStripes: [{ id: "t1" }, { id: "t2", colorNumber: 4 }],
		areas: [{ id: "a1" }, { id: "a2", shape: "checks" }],
	});
	const listed: TSettings = { ...start, weave: { ...start.weave, warpStripes, areas } };

	it("take keyframes, named by their place, which go when they do", () => {
		expect(isKeyframable(listed, "weave.warpStripes.t2.widthScale")).toBe(true);
		expect(isKeyframable(listed, "weave.warpStripes.t2.finish.gloss")).toBe(true);
		expect(isKeyframable(listed, "weave.warpStripes.t2.colorNumber")).toBe(false);
		expect(patternSettingName(listed, "weave.warpStripes.t2.finish.gloss")).toBe(
			"Warp stripe 2 gloss",
		);
		expect(patternSettingName(listed, "weave.areas.a2.spacing")).toBe("Area 2 spacing");
		const motion = {
			duration: 4,
			tracks: [
				{
					property: "weave.areas.a2.offset",
					keys: [{ id: "a", time: 0, value: 20, ease: "linear" as const }],
				},
			],
		} as TPatternMotion;
		const without = { ...listed, weave: { ...listed.weave, areas: areas.slice(0, 1) } };
		expect(withSettingsEdit(listed, motion, listed, without, 0).motion.tracks).toEqual([]);
	});

	it("are kept by Remix, and marked as changed", () => {
		const remixed = withOwnListsOf(listed, randomPattern(3, "weave"));
		expect(remixed.weave).toMatchObject({ warpStripes, areas });
		expect(remixed.variant).toBe(randomPattern(3, "weave").variant);
		expect(changedUnderAll(listed, start)).toEqual(["Warp stripes", "Areas"]);
	});

	it("keep their colors as those change places or go", () => {
		const moved = withStripeColors(listed.weave, (number) => (number === 4 ? 3 : number));
		expect(moved.warpStripes.map((one) => one.colorNumber)).toEqual([2, 3]);
	});
});

describe("hotspots placed by hand", () => {
	const start: TSettings = { ...startingSettingsOf("heatmap"), size: 10, count: 4 };
	const placed = (...points: [number, number, number][]): TSettings => ({
		...start,
		heat: {
			...start.heat,
			strayShare: 0,
			specks: [],
			pathCount: 60,
			points: points.map(([x, y, pull], i) => ({ id: `p${i + 1}`, x, y, pull })),
		},
	});
	/** Every point of the paths, in order. */
	const pathsOf = (settings: TSettings) =>
		makePattern({ ...settings, box: BOX }).shapes.flatMap((shape) => shape.points);
	/** The share of the paths' points near a place. */
	const shareNear = (settings: TSettings, x: number, y: number) => {
		const points = pathsOf(settings);
		const near = points.filter((p) => Math.hypot(p.x - x * 480, p.y - y * 300) < 45);
		return near.length / points.length;
	};

	it("draw more of the paths to them the stronger they pull", () => {
		for (const { value: variant } of patternKindOf("heatmap").variants ?? []) {
			const shares = [0, 0.3, 1].map((pull) =>
				shareNear({ ...placed([0.85, 0.15, pull]), variant }, 0.85, 0.15),
			);
			expect(shares[1], variant).toBeGreaterThan(shares[0]);
			expect(shares[2], variant).toBeGreaterThan(shares[1]);
		}
	});

	it("are the only ones when there are as many as the count, wherever Spread puts the rest", () => {
		const two = { ...placed([0.2, 0.5, 1], [0.8, 0.5, 1]), count: 2, stray: 0 };
		expect(shareNear(two, 0.2, 0.5) + shareNear(two, 0.8, 0.5)).toBeGreaterThan(0.4);
		const placesOf = (settings: TSettings) =>
			pathsOf(settings).map(({ x, y }) => [Math.round(x * 100), Math.round(y * 100)]);
		expect(placesOf({ ...two, height: 0.9 })).toEqual(placesOf(two));
		// Nothing pulling at all still draws.
		const none = { ...placed([0.2, 0.5, 0], [0.8, 0.5, 0]), count: 2 };
		expect(pathsOf(none).every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))).toBe(true);
	});

	it("glide as they're moved or pull harder: no path jumps", () => {
		for (const at of [
			(t: number) => placed([0.3 + t * 0.4, 0.5, 0.7]),
			(t: number) => placed([0.5, 0.5, t]),
		]) {
			// How far the hot part of the picture moves from step to step.
			const middle = (t: number) => {
				const points = pathsOf({ ...at(t), heat: { ...at(t).heat, grounds: [] } });
				return [
					points.reduce((sum, p) => sum + p.x, 0) / points.length,
					points.reduce((sum, p) => sum + p.y, 0) / points.length,
				];
			};
			for (const t of [0.2, 0.35, 0.5, 0.65, 0.8]) {
				const [a, b] = [middle(t), middle(t + 0.002)];
				expect(Math.hypot(a[0] - b[0], a[1] - b[1]), `at ${t}`).toBeLessThan(1);
			}
		}
	});

	it("take keyframes, named by their place, which go when they do", () => {
		const settings = placed([0.5, 0.5, 0.7], [0.2, 0.2, 0.7]);
		const path = "heat.points.p2.x";
		expect(isKeyframable(settings, path)).toBe(true);
		expect(patternSettingName(settings, path)).toBe("Hotspot 2 across");
		const motion = {
			duration: 4,
			tracks: [
				{ property: path, keys: [{ id: "a", time: 0, value: 0.2, ease: "linear" as const }] },
			],
		} as TPatternMotion;
		const without = { ...settings, heat: { ...settings.heat, points: [settings.heat.points[0]] } };
		expect(withSettingsEdit(settings, motion, settings, without, 0).motion.tracks).toEqual([]);
	});

	it("are kept by Remix", () => {
		const settings = placed([0.5, 0.5, 0.7], [0.2, 0.2, 0.7], [0.8, 0.2, 0.7]);
		const remixed = withOwnListsOf(settings, { ...randomPattern(3, "heatmap"), count: 1 });
		expect(remixed.heat.points).toEqual(settings.heat.points);
		expect(remixed.count).toBe(3);
	});
});

describe("lines drawn between placed hotspots", () => {
	const POINTS = [
		{ id: "p1", x: 0.2, y: 0.5, pull: 0.5 },
		{ id: "p2", x: 0.8, y: 0.5, pull: 0.5 },
		{ id: "p3", x: 0.5, y: 0.1, pull: 0.5 },
	];
	const start = startingSettingsOf("heatmap");
	/** A heat map of these connections alone. */
	const joined = (...connections: Partial<TConnection>[]): TSettings => ({
		...start,
		size: 10,
		heat: HeatSchema.parse({
			pathCount: 0,
			specks: [],
			grounds: [],
			points: POINTS,
			connections: connections.map((one, i) => ({
				id: `c${i + 1}`,
				pointIds: ["p1", "p2"],
				...one,
			})),
		}),
	});
	const pointsOf = (settings: TSettings) =>
		makePattern({ ...settings, box: BOX })
			.shapes.filter((shape) => shape.name === "Paths")
			.flatMap((shape) => shape.points);

	it("go from the one to the other, straight or bent to either side", () => {
		const one = { pathCount: 1, fan: 0 };
		const straight = pointsOf(joined({ ...one, route: "straight" }));
		expect(straight[0]).toMatchObject({ x: 96, y: 150 });
		expect(straight.at(-1)?.x).toBeCloseTo(384);
		expect(straight.every((p) => Math.abs(p.y - 150) < 1e-6)).toBe(true);
		for (const route of ["curved", "wavy", "wandering"] as const) {
			const [there, back] = [0.5, -0.5].map((bend) => pointsOf(joined({ ...one, route, bend })));
			expect(there.at(-1)?.y, route).toBeCloseTo(150);
			expect(Math.max(...there.map((p) => Math.abs(p.y - 150))), route).toBeGreaterThan(5);
			there.forEach((p, i) => {
				expect(p.y - 150 + (back[i].y - 150), route).toBeCloseTo(0);
			});
		}
	});

	it("go through as many hotspots as they name, passing over one that's gone", () => {
		const one = { pathCount: 1, fan: 0, route: "straight" as const };
		const through = pointsOf(joined({ ...one, pointIds: ["p1", "p3", "gone", "p2"] }));
		expect(through[0]).toMatchObject({ x: 96, y: 150 });
		expect(through.some((p) => Math.hypot(p.x - 240, p.y - 30) < 0.01)).toBe(true);
		expect(through.at(-1)?.x).toBeCloseTo(384);
	});

	it("are left out when a hotspot is gone or both ends are one", () => {
		expect(
			pointsOf(joined({ pointIds: ["p1", "gone"] }, { pointIds: ["p1", "p1"] }, { pointIds: [] })),
		).toEqual([]);
	});

	it("change by each of their settings, or say why not", () => {
		for (const route of ["straight", "wavy"] as const) {
			for (const pulseStrength of [0, 0.6]) {
				const base = joined({ route, pulseStrength });
				const flowing = { ...base, flowShift: 0.3 };
				const [connection] = base.heat.connections;
				for (const one of CONNECTION_SETTINGS) {
					const now = connection[one.path as keyof TConnection];
					const value =
						one.type === "switch"
							? !now
							: one.type === "choice"
								? one.options.find((option) => option.value !== now)?.value
								: one.type === "color"
									? one.autoColor
									: (one.max - one.step) / (one.by ?? 1);
					const changed = {
						...flowing,
						heat: { ...base.heat, connections: [{ ...connection, [one.path]: value }] },
					} as TSettings;
					const name = `${route} ${pulseStrength} ${one.path}`;
					expect(PatternSchema.safeParse({ ...changed, box: BOX }).success, name).toBe(true);
					expect(drawn(changed) !== drawn(flowing), name).toBe(!one.whyOff?.(connection));
				}
			}
		}
	});

	it("loop with Flow whichever way and however fast they pulse, swinging or not", () => {
		const settings = joined(
			{ pulseSpeed: -3, sway: 0.8 },
			{ pointIds: ["p1", "p3"], pulseSpeed: 2, sway: 0.4, isInStep: true },
		);
		const at = (flowShift: number) =>
			drawn({ ...settings, flowShift }).replace(/\d+\.\d+/g, (n) => Number(n).toFixed(3));
		expect(at(1)).toBe(at(0));
		expect(at(0.4)).not.toBe(at(0));
		const flow = PATTERN_MOTIONS.find((one) => one.id === "flow");
		expect(flow?.whyOff(settings)).toBeNull();
		expect(flow?.whyOff(joined({ pulseSpeed: 0 }))).not.toBeNull();
	});

	it("are never too many to draw, and named by their place", () => {
		const all = Array.from({ length: 48 }, () => ({ pathCount: 100 }));
		expect(pointsOf(joined(...all)).length).toBeLessThan(40_000);
		const settings = joined({}, { pointIds: ["p1", "p3"] });
		expect(patternSettingName(settings, "heat.connections.c2.bend")).toBe("Connection 2 bend");
		expect(isKeyframable(settings, "heat.connections.c2.bend")).toBe(true);
		// A speed between whole ones would jump where the loop starts over.
		expect(isKeyframable(settings, "heat.connections.c2.pulseSpeed")).toBe(false);
	});
});

describe("the kinds with settings of their own", () => {
	it.each(KINDS)(
		"thrown at random open as they are, inside the box, and never too heavy: %s",
		{ timeout: 30_000 },
		(kind) => {
			for (let seed = 1; seed <= 8; seed++) {
				const settings = randomPattern(seed, kind);
				expect(PatternSchema.safeParse({ ...settings, box: BOX }).success).toBe(true);
				const made = makePattern({ ...settings, box: BOX });
				const points = made.shapes.flatMap((shape) => shape.points);
				expect(points.length, `${kind} ${seed}`).toBeLessThan(80_000);
				// What a mask cuts off isn't seen past the box.
				const clipped = new Set(made.groups.filter((one) => one.isClipped).map((one) => one.id));
				const seen = made.shapes
					.filter((shape) => !clipped.has(shape.groupId ?? ""))
					.flatMap((shape) => shape.points);
				// A streak at the edge can end just past it.
				const past = seen.filter(
					({ x, y }) => x < -20 || y < -20 || x > BOX.maxX + 20 || y > BOX.maxY + 20,
				);
				expect(past, `${kind} ${seed}`).toEqual([]);
				if (seed <= 4) {
					const doc = newDoc({ width: 480, height: 300, ...made });
					expect(checkDoc(JSON.parse(JSON.stringify(doc))).opens).toBe(true);
				}
			}
		},
	);

	it.each(KINDS)("draw %s the same wherever the pattern is", (kind) => {
		const start = startingSettingsOf(kind);
		const settings = { ...start, truchet: { ...start.truchet, swell: 0.5 }, size: 12 };
		const at = (x: number, y: number) =>
			makePattern({
				...settings,
				box: { minX: x, minY: y, maxX: x + 480, maxY: y + 300 },
			}).shapes.map((shape) =>
				shape.points.slice(0, 400).map((p) => [Math.round(p.x - x) + 0, Math.round(p.y - y) + 0]),
			);
		expect(at(640, 320)).toEqual(at(0, 0));
	});

	// What drifts and what flows goes by the style for the first two; the rest have a test of their own
	// that goes through their styles.
	const looped = KINDS.flatMap((kind) =>
		variantsOf(kind)
			.slice(0, ["heatmap", "dither"].includes(kind) ? undefined : 1)
			.map((variant) => [kind, variant] as const),
	);
	it.each(looped)(
		"loop: each motion that isn't greyed moves %s %s, and is back at a whole turn",
		{ timeout: 30_000 },
		(kind, variant) => {
			const motions = PATTERN_MOTIONS.filter((one) => ["drift", "flow"].includes(one.id));
			expect(motions).toHaveLength(2);
			const settings: TSettings = { ...startingSettingsOf(kind), variant, size: 14 };
			const still = drawn(settings);
			for (const preset of motions) {
				const at = (turn: number) => drawn({ ...settings, [preset.property]: turn });
				const name = `${kind} ${variant} ${preset.id}`;
				expect(at(0.3) !== still, name).toBe(preset.whyOff(settings) === null);
				const rounded = (text: string) => text.replace(/\d+\.\d+/g, (n) => Number(n).toFixed(3));
				expect(rounded(at(1)) === rounded(still), `${name} loops`).toBe(true);
			}
		},
	);

	it("put more specks where a dither is lighter, whatever its method", () => {
		const start = startingSettingsOf("dither");
		const [method] = ownSettingsOf("dither").filter((one) => one.path === "dither.method");
		if (method?.type !== "choice") {
			throw new Error("a dither has no methods");
		}
		for (const { value } of method.options) {
			const count = (brightness: number) =>
				makePattern({
					...start,
					colors: ["#000000", "#ffffff"],
					size: 8,
					dither: { ...start.dither, contrast: 0, brightness, method: value as "bayer4" },
					box: BOX,
				}).shapes.reduce((sum, shape) => sum + (shape.dots.enabled ? shape.points.length : 0), 0);
			const [none, dark, half, light, all] = [-0.5, -0.25, 0, 0.25, 0.5].map(count);
			const whole = 60 * Math.round(300 / 8);
			expect(none, value).toBe(0);
			expect(all, value).toBe(whole);
			expect(dark, value).toBeLessThan(half);
			expect(half, value).toBeLessThan(light);
			expect(Math.abs(half / whole - 0.5), value).toBeLessThan(0.13);
		}
	});
});

describe("a dither", () => {
	it("covers its whole box, whatever size its specks are", () => {
		const start = startingSettingsOf("dither");
		for (const size of [6, 11, 15, 23, 40]) {
			const dither = { ...start.dither, brightness: 1, shrink: 0 };
			const { shapes } = makePattern({ ...start, size, cellGap: 0, dither, box: BOX });
			const specks = shapes.filter((shape) => shape.dots.enabled);
			const reach = (specks[0].dots.size ?? 0) / 2;
			const ys = specks.flatMap((shape) => shape.points.map((point) => point.y));
			expect(Math.min(...ys) - reach).toBeLessThanOrEqual(BOX.minY);
			expect(Math.max(...ys) + reach).toBeGreaterThanOrEqual(BOX.maxY);
		}
	});
});

describe("a list in a pattern", () => {
	const start = startingSettingsOf("heatmap");
	const drawnWith = (heat: Partial<TSettings["heat"]>) =>
		makePattern({ ...start, heat: { ...start.heat, pathCount: 0, grounds: [], ...heat }, box: BOX })
			.shapes;
	const placesIn = (shapes: ReturnType<typeof drawnWith>) =>
		new Set(
			shapes.flatMap((shape) => shape.points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)),
		);

	it("draws the rest as they were when one is taken away", () => {
		const { points, connections } = HeatSchema.parse({
			points: [
				{ id: "p1", x: 0.1, y: 0.2 },
				{ id: "p2", x: 0.9, y: 0.3 },
				{ id: "p3", x: 0.2, y: 0.9 },
				{ id: "p4", x: 0.8, y: 0.8 },
			],
			connections: [
				{ id: "c1", pointIds: ["p1", "p2"], pathCount: 5 },
				{ id: "c2", pointIds: ["p3", "p4"], pathCount: 5, route: "wandering", sway: 0.5 },
			],
		});
		const both = placesIn(drawnWith({ points, connections, specks: [] }));
		const second = placesIn(drawnWith({ points, connections: [connections[1]], specks: [] }));
		expect(second.size).toBeGreaterThan(50);
		expect([...second].filter((place) => !both.has(place))).toEqual([]);
	});

	it("takes ids that a keyframe's path can go through, each its own", () => {
		const opens = (points: object[]) => HeatSchema.safeParse({ points }).success;
		expect(opens([{ id: "p1" }, { id: "left-eye_2" }])).toBe(true);
		expect(opens([{ id: "p1" }, { id: "p1" }])).toBe(false);
		expect(opens([{ id: "a.b" }])).toBe(false);
		expect(opens([{ id: "" }])).toBe(false);
	});

	it("is taken smaller whole for a grid's tile, not only what the fields show", () => {
		const [lot] = start.heat.specks;
		const [ground] = start.heat.grounds;
		const heat = {
			...start.heat,
			specks: [lot, { ...lot, id: "s2", size: 10 }],
			grounds: [ground, { ...ground, id: "g2", cellSize: 60 }],
		};
		const half = withOwnScaled({ ...start, heat }, 0.5).heat;
		expect(half.specks.map((one) => one.size)).toEqual([lot.size / 2, 5]);
		expect(half.grounds.map((one) => one.cellSize)).toEqual([ground.cellSize / 2, 30]);
	});
});

describe("placed hotspots", () => {
	const heat = HeatSchema.parse({
		points: [{ id: "p1" }, { id: "p2" }, { id: "p3" }],
		connections: [
			{ id: "c1", pointIds: ["p1", "p2"] },
			{ id: "c2", pointIds: ["p1", "p2", "p3"] },
		],
	});

	it("take the lines that go nowhere without them along, and leave the rest", () => {
		const left = withoutHotspot(heat, "p2");
		expect(left.points.map((one) => one.id)).toEqual(["p1", "p3"]);
		expect(left.connections).toMatchObject([{ id: "c2", pointIds: ["p1", "p3"] }]);
	});

	it("keep their heat where they are, however close another is", () => {
		const start = startingSettingsOf("heatmap");
		const middle = (x: number) => {
			const points = [
				{ id: "p1", x: 0.35, y: 0.5, pull: 0.8 },
				{ id: "p2", x, y: 0.5, pull: 1 },
			];
			const { shapes } = makePattern({
				...start,
				count: 2,
				heat: { ...start.heat, points, strayShare: 0, grounds: [], specks: [] },
				box: BOX,
			});
			// Where paths begin and end: the ends of what's drawn round the first of them.
			const at = [BOX.minX + 0.35 * (BOX.maxX - BOX.minX), (BOX.minY + BOX.maxY) / 2];
			const wide = (BOX.maxX - BOX.minX) * 0.08;
			const round = shapes
				.flatMap((shape) => shape.points)
				.filter((point) => Math.hypot(point.x - at[0], point.y - at[1]) < wide);
			return round.reduce((sum, point) => sum + point.x - at[0], 0) / round.length;
		};
		// Paths setting out for the other lean that way a little; drawn over to it, it was 4.5%.
		expect(Math.abs(middle(0.55))).toBeLessThan((BOX.maxX - BOX.minX) * 0.025);
	});

	it("are added where they're put, else apart from the others, under a name nothing has", () => {
		expect(newHotspot(heat.points, { x: 0.12345, y: 1 })).toMatchObject({
			id: "p4",
			x: 0.123,
			y: 1,
		});
		const { points } = withoutHotspot(heat, "p2");
		expect(newHotspot(points).id).toBe("p2");
	});
});

describe("a heat map's grounds and specks", () => {
	const start = startingSettingsOf("heatmap");
	const shapesOf = (heat: Partial<TSettings["heat"]>) =>
		makePattern({ ...start, heat: { ...start.heat, pathCount: 30, ...heat }, box: BOX }).shapes;

	it("are drawn one over another, as many as there are, or none", () => {
		const [ground] = start.heat.grounds;
		const [lot] = start.heat.specks;
		const named = (shapes: ReturnType<typeof shapesOf>, name: string) =>
			shapes.filter((shape) => shape.name.startsWith(name)).length;
		const one = shapesOf({ specks: [lot] });
		const two = shapesOf({
			grounds: [ground, { ...ground, id: "g2", style: "hexagons", steps: 4 }],
			specks: [lot, { ...lot, id: "s2", count: 50, size: 12 }],
		});
		expect(named(two, "Ground")).toBeGreaterThan(named(one, "Ground"));
		expect(named(two, "Specks")).toBe(2);
		const none = shapesOf({ grounds: [], specks: [] });
		expect(named(none, "Ground") + named(none, "Specks")).toBe(0);
	});

	it("have fields that work the first of each, and make one where there's none", () => {
		const bare: TSettings = { ...start, heat: { ...start.heat, grounds: [], specks: [] } };
		expect(ownValueOf(bare, "heat.grounds.*.style")).toBe("none");
		expect(ownValueOf(bare, "heat.specks.*.count")).toBe(0);
		const made = { ...bare, ...ownPatch(bare, "heat.grounds.*.style", "squares") };
		expect(made.heat.grounds).toMatchObject([{ id: "g1", style: "squares" }]);
		const second = { ...start.heat.grounds[0], id: "other" };
		const two: TSettings = {
			...start,
			heat: { ...start.heat, grounds: [...start.heat.grounds, second] },
		};
		const changed = { ...two, ...ownPatch(two, "heat.grounds.*.steps", 5) };
		expect(changed.heat.grounds.map((one) => one.steps)).toEqual([5, 16]);
	});
});

describe("a heat map's ground", () => {
	it("stays empty where it's cool inside a ring of heat", () => {
		const start = startingSettingsOf("heatmap");
		const corners = [
			[0.25, 0.25],
			[0.75, 0.25],
			[0.75, 0.75],
			[0.25, 0.75],
		];
		const { shapes } = makePattern({
			...start,
			heat: HeatSchema.parse({
				pathCount: 0,
				specks: [],
				points: corners.map(([x, y], i) => ({ id: `p${i}`, x, y })),
				connections: corners.map((_, i) => ({
					id: `c${i}`,
					pointIds: [`p${i}`, `p${(i + 1) % 4}`],
					route: "straight",
				})),
			}),
			box: BOX,
		});
		const [lowest] = shapes.filter((shape) => shape.name.startsWith("Ground"));
		expect(Object.values(lowest.surfaces)).toEqual([null]);
	});
});

describe("what a seed deals to a picture", () => {
	it("can be taken hold of whatever the kind, the style and the throw", { timeout: 60_000 }, () => {
		const PlacedSchema = PatternSchema.omit({ box: true });
		const broken = PATTERN_KINDS.flatMap(({ id: kind, variants }) =>
			(variants ?? [{ value: "" }]).flatMap(({ value: variant }) => {
				const seeds = kind === "pixelLand" ? 30 : 6;
				return Array.from({ length: seeds }, (_, seed) => {
					const settings = { ...randomPattern(seed * 7 + 7, kind), variant };
					// Moving one makes all of them somebody's own, so all of them are kept from then on.
					return placedListsOf(settings).flatMap(({ items: [first], withMoved }) =>
						first &&
						!PlacedSchema.safeParse({ ...settings, ...withMoved(first.id, 0.4, 0.6) }).success
							? [`${kind} ${variant} ${settings.seed}`]
							: [],
					);
				}).flat();
			}),
		);
		expect(broken).toEqual([]);
	});
});
