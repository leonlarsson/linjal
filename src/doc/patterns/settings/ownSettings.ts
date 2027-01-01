import { BotanicalShadowSchema } from "#/doc/patterns/botanical/botanicalSchema";
import { GuillocheShineSchema } from "#/doc/patterns/guilloche/guillocheSchema";
import { HeatGroundSchema, HeatSpecksSchema } from "#/doc/patterns/heatMap/heatSchema";
import {
	NuIndustrialGridSchema,
	NuIndustrialHeroSchema,
} from "#/doc/patterns/nuIndustrial/nuIndustrialSchema";
import {
	OneLineEndDotSchema,
	OneLineGlowSchema,
	OneLinePulseSchema,
	OneLineSwaySchema,
	OneLineSwellSchema,
} from "#/doc/patterns/oneLine/oneLineSchema";
import { OpArtLightSchema } from "#/doc/patterns/opArt/opArtSchema";
import type { TPattern, TPatternSettings } from "#/doc/patterns/patternSchema";
import { PixelCloudDeckSchema, PixelFallSchema } from "#/doc/patterns/pixelLand/pixelLandSchema";
import {
	RidgelinesLightSchema,
	RidgelinesPeakBandSchema,
} from "#/doc/patterns/ridgelines/ridgelineSchema";
import {
	SashikoHemSchema,
	SashikoMendsSchema,
	SashikoSeamSchema,
	SashikoStripesSchema,
} from "#/doc/patterns/sashiko/sashikoSchema";
import { SpectrogramSweepSchema } from "#/doc/patterns/spectrogram/spectrogramSchema";
import {
	WeaveFinishSchema,
	WeaveShineSchema,
	WeaveStreaksSchema,
} from "#/doc/patterns/weave/weaveSchema";
import { seededRandom } from "#/lib/math";
import { MOST_SEED, seedOfText } from "#/lib/seedText";

import { ASCII_GROUPS } from "../ascii/asciiSettings";
import { BLACK_HOLE_GROUPS } from "../blackHole/blackHoleSettings";
import { BOTANICAL_GROUPS } from "../botanical/botanicalSettings";
import { CARVED_GROUPS } from "../carved/carvedSettings";
import { CIRCUIT_GROUPS } from "../circuitBoard/circuitSettings";
import { CITY_GROUPS } from "../city/citySettings";
import { CORAL_GROUPS } from "../coral/coralSettings";
import { DITHER_GROUPS } from "../dither/ditherSettings";
import { ENGRAVING_GROUPS } from "../engraving/engravingSettings";
import { FIGURES_GROUPS } from "../figures/figureSettings";
import { FLUX_GROUPS } from "../flux/fluxSettings";
import { FOLDED_GROUPS } from "../folded/foldedSettings";
import { GLASS_LIGHT_GROUPS } from "../glassLights/glassLightSettings";
import { GROWTH_GROUPS } from "../growth/growthSettings";
import { GUILLOCHE_GROUPS } from "../guilloche/guillocheSettings";
import { HEAT_GROUPS } from "../heatMap/heatSettings";
import { LIGHT_BAR_GROUPS } from "../lightBars/lightBarSettings";
import { MAP_GROUPS } from "../map/mapSettings";
import { MARBLING_GROUPS } from "../marbling/marblingSettings";
import { METRO_GROUPS } from "../metro/metroSettings";
import { MID_CENTURY_GROUPS } from "../midCentury/midCenturySettings";
import { NU_INDUSTRIAL_GROUPS } from "../nuIndustrial/nuIndustrialSettings";
import { ONE_LINE_GROUPS } from "../oneLine/oneLineSettings";
import { OP_ART_GROUPS } from "../opArt/opArtSettings";
import { PETALS_GROUPS } from "../petals/petalsSettings";
import { PIXEL_LAND_GROUPS } from "../pixelLand/pixelLandSettings";
import { READOUTS_GROUPS } from "../readouts/readoutSettings";
import { RIDGELINES_GROUPS } from "../ridgelines/ridgelineSettings";
import { SASHIKO_GROUPS } from "../sashiko/sashikoSettings";
import { SCANLINES_GROUPS } from "../scanlines/scanlineSettings";
import { dealtAnew } from "../shared/dealt";
import { SPECTROGRAM_GROUPS } from "../spectrogram/spectrogramSettings";
import { SPLIT_GROUPS } from "../splitColor/splitColorSettings";
import { TRUCHET_GROUPS } from "../tilings/truchetSettings";
import { TURING_GROUPS } from "../turing/turingSettings";
import { WEAVE_GROUPS } from "../weave/weaveSettings";
import { WIREFRAME_GROUPS } from "../wireframe/wireframeSettings";

import type { IOwnGroup, TOwnSetting } from "./kinds";

const OWN_GROUPS: Partial<Record<TPattern["kind"], IOwnGroup[]>> = {
	heatmap: HEAT_GROUPS,
	dither: DITHER_GROUPS,
	nuIndustrial: NU_INDUSTRIAL_GROUPS,
	truchet: TRUCHET_GROUPS,
	sashiko: SASHIKO_GROUPS,
	ridgelines: RIDGELINES_GROUPS,
	isometricCity: CITY_GROUPS,
	weave: WEAVE_GROUPS,
	oneLine: ONE_LINE_GROUPS,
	opArt: OP_ART_GROUPS,
	pixelLand: PIXEL_LAND_GROUPS,
	guilloche: GUILLOCHE_GROUPS,
	botanical: BOTANICAL_GROUPS,
	engraving: ENGRAVING_GROUPS,
	spectrogram: SPECTROGRAM_GROUPS,
	scanlines: SCANLINES_GROUPS,
	growth: GROWTH_GROUPS,
	splitColor: SPLIT_GROUPS,
	lightBars: LIGHT_BAR_GROUPS,
	glassLights: GLASS_LIGHT_GROUPS,
	ascii: ASCII_GROUPS,
	readouts: READOUTS_GROUPS,
	figures: FIGURES_GROUPS,
	coral: CORAL_GROUPS,
	flux: FLUX_GROUPS,
	carved: CARVED_GROUPS,
	blackHole: BLACK_HOLE_GROUPS,
	folded: FOLDED_GROUPS,
	midCentury: MID_CENTURY_GROUPS,
	petals: PETALS_GROUPS,
	wireframe: WIREFRAME_GROUPS,
	marbling: MARBLING_GROUPS,
	map: MAP_GROUPS,
	metro: METRO_GROUPS,
	circuitBoard: CIRCUIT_GROUPS,
	turing: TURING_GROUPS,
};

/** The groups of settings only this kind goes by, in the order they're shown. */
export const ownGroupsOf = (kind: TPattern["kind"]): IOwnGroup[] => OWN_GROUPS[kind] ?? [];

/** The settings only this kind goes by, in one list. */
export const ownSettingsOf = (kind: TPattern["kind"]): TOwnSetting[] =>
	ownGroupsOf(kind).flatMap((group) => group.settings);

const ALL = Object.values(OWN_GROUPS).flatMap((groups) => groups.flatMap((one) => one.settings));

/**
 * What a setting of one kind's own is called, by its path.
 * One of a list's by its place too where the settings are given, past the first.
 */
export const ownSettingName = (path: string, settings?: object) => {
	const parts = path.split(".");
	const listed = parts.length === 4 ? [parts[0], parts[1], "*", parts[3]].join(".") : path;
	const name = ALL.find((one) => one.path === listed)?.name;
	const [group, list, id] = parts;
	const held = (settings as Record<string, Record<string, unknown>> | undefined)?.[group]?.[list];
	const place = Array.isArray(held) ? held.findIndex((one) => one.id === id) : 0;

	return name && place > 0 ? `${name} ${place + 1}` : name;
};

/** The names kinds' own settings are kept under. */
export const OWN_KEYS = [
	"heat",
	"dither",
	"nuIndustrial",
	"truchet",
	"sashiko",
	"ridgelines",
	"city",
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
	"split",
	"lightBars",
	"glassLights",
	"ascii",
	"readouts",
	"figures",
	"folded",
	"midCentury",
	"petals",
	"wireframe",
	"coral",
	"flux",
	"carved",
	"blackHole",
	"marbling",
	"map",
	"metro",
	"circuitBoard",
	"turing",
] as const;

/**
 * What the first of a list is like while the list is empty: there, but drawing nothing.
 * By the list's name, with its group's where two kinds have a list of one name.
 */
const WHEN_EMPTY: Record<string, { id: string }> = {
	grounds: { ...HeatGroundSchema.parse({ id: "g1", style: "none" }) },
	specks: { ...HeatSpecksSchema.parse({ id: "s1", count: 0 }) },
	heroes: { ...NuIndustrialHeroSchema.parse({ id: "h1", subject: "none" }) },
	grids: { ...NuIndustrialGridSchema.parse({ id: "g1", style: "none" }) },
	seams: { ...SashikoSeamSchema.parse({ id: "s1", style: "none" }) },
	hems: { ...SashikoHemSchema.parse({ id: "h1", rowCount: 0 }) },
	mends: { ...SashikoMendsSchema.parse({ id: "m1", count: 0 }) },
	stripes: { ...SashikoStripesSchema.parse({ id: "t1", share: 0 }) },
	lights: { ...RidgelinesLightSchema.parse({ id: "l1" }) },
	shadows: { ...BotanicalShadowSchema.parse({ id: "d1", strength: 0 }) },
	"opArt.lights": { ...OpArtLightSchema.parse({ id: "l1" }) },
	// Where the highest peak ends, there's nothing over it to color.
	peakBands: { ...RidgelinesPeakBandSchema.parse({ id: "b1", from: 1 }) },
	finishes: { ...WeaveFinishSchema.parse({ id: "f1", share: 0 }) },
	streaks: { ...WeaveStreaksSchema.parse({ id: "s1", share: 0 }) },
	shines: { ...WeaveShineSchema.parse({ id: "l1", strength: 0 }) },
	"guilloche.shines": { ...GuillocheShineSchema.parse({ id: "l1", strength: 0 }) },
	pulses: { ...OneLinePulseSchema.parse({ id: "p1" }) },
	sways: { ...OneLineSwaySchema.parse({ id: "s1" }) },
	swells: { ...OneLineSwellSchema.parse({ id: "s1" }) },
	glows: { ...OneLineGlowSchema.parse({ id: "g1" }) },
	falls: { ...PixelFallSchema.parse({ id: "f1" }) },
	cloudDecks: { ...PixelCloudDeckSchema.parse({ id: "d1" }) },
	sweeps: { ...SpectrogramSweepSchema.parse({ id: "s1" }) },
	endDots: { ...OneLineEndDotSchema.parse({ id: "d1", size: 0 }) },
};

/** Where one of a kind's own settings is: its group, and which list of it, if it's in one. */
const placeOf = (settings: TPatternSettings, path: string) => {
	const [group, name, , key] = path.split(".") as [
		(typeof OWN_KEYS)[number],
		string,
		string?,
		string?,
	];
	const held = (settings[group] as Record<string, unknown>)[name];
	const list = key && Array.isArray(held) ? (held as { id: string }[]) : null;

	return {
		group,
		name,
		key,
		held,
		list,
		first: list && (list[0] ?? WHEN_EMPTY[`${group}.${name}`] ?? WHEN_EMPTY[name]),
	};
};

/** A listed setting's path as keyframes have it, the first of its list by its id. */
export const ownPathIn = (settings: TPatternSettings, path: string) => {
	const { group, name, key, first } = placeOf(settings, path);

	return first ? `${group}.${name}.${first.id}.${key}` : path;
};

/** A kind's own setting, by its listed path. */
export const ownValueOf = (settings: TPatternSettings, path: string): unknown => {
	const { held, key, first } = placeOf(settings, path);

	return first ? (first as Record<string, unknown>)[key as string] : held;
};

/** The change that gives one of a kind's own settings a value, by its listed path. */
export const ownPatch = (
	settings: TPatternSettings,
	path: string,
	value: unknown,
): Partial<TPatternSettings> => {
	const { group, name, key, list, first } = placeOf(settings, path);
	const next = list && first ? [{ ...first, [key as string]: value }, ...list.slice(1)] : value;

	return { [group]: { ...settings[group], [name]: next } };
};

/** The change a field makes: `ownPatch()`, and what's laid out by it laid out anew. */
export const patchByHand = (
	settings: TPatternSettings,
	{ path, laysOut }: Pick<TOwnSetting, "path" | "laysOut">,
	value: unknown,
): Partial<TPatternSettings> => {
	const anew = laysOut ? dealtAnew(settings) : {};

	return { ...anew, ...ownPatch({ ...settings, ...anew }, path, value) };
};

/** The settings with everything a kind's own list measures in px `by` times as large. */
export const withOwnScaled = <T extends TPatternSettings>(settings: T, by: number): T =>
	ownSettingsOf(settings.kind).reduce((next, one) => {
		if (one.type !== "number" || !one.isInPx) {
			return next;
		}

		const scaled = (value: unknown) => Math.min(Math.max((value as number) * by, one.min), one.max);
		const { group, name, key, list } = placeOf(next, one.path);
		const patch =
			list && key
				? list.map((item) => ({ ...item, [key]: scaled((item as Record<string, unknown>)[key]) }))
				: scaled(ownValueOf(next, one.path));

		return { ...next, [group]: { ...next[group], [name]: patch } };
	}, settings);

/**
 * A kind's own settings thrown at random, over those given.
 * Each has a throw of its own, by its path.
 * So a setting added later changes nothing about what a seed gives the others.
 */
export const withOwnThrown = <T extends TPatternSettings>(settings: T, random: () => number): T => {
	const throwOf = Math.floor(random() * MOST_SEED);

	return ownSettingsOf(settings.kind).reduce((next, one) => {
		if (one.type === "color" || (one.type === "choice" && one.thrown.length === 0)) {
			return next;
		}

		const share = seededRandom(throwOf ^ (seedOfText(one.path) ?? 0))();

		if (one.type === "number") {
			const often = one.thrownOften ?? 1;

			if (!one.thrown || share >= often) {
				return next;
			}

			const [low, high] = one.thrown;
			const shown = Math.round((low + (share / often) * (high - low)) / one.step) * one.step;
			const value = Math.round((shown / (one.by ?? 1)) * 1e6) / 1e6;

			return { ...next, ...ownPatch(next, one.path, value) };
		}

		const value =
			one.type === "switch"
				? share < one.thrown
				: one.thrown[Math.floor(share * one.thrown.length)];

		return { ...next, ...ownPatch(next, one.path, value) };
	}, settings);
};
