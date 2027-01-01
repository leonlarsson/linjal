import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { AsciiSchema } from "#/doc/patterns/ascii/asciiSchema";
import { ASCII_SCENE_SETTINGS } from "#/doc/patterns/ascii/asciiSettings";
import { BlackHoleSchema } from "#/doc/patterns/blackHole/blackHoleSchema";
import { HOLE_SETTINGS } from "#/doc/patterns/blackHole/blackHoleSettings";
import { BotanicalSchema } from "#/doc/patterns/botanical/botanicalSchema";
import { PLANT_SETTINGS, SPECIES_SETTINGS } from "#/doc/patterns/botanical/botanicalSettings";
import { PLANT_NAMES, plantNamed } from "#/doc/patterns/botanical/plantsNamed";
import { CarvedSchema } from "#/doc/patterns/carved/carvedSchema";
import { CARVED_PILLAR_SETTINGS } from "#/doc/patterns/carved/carvedSettings";
import { CircuitBoardSchema } from "#/doc/patterns/circuitBoard/circuitSchema";
import { CIRCUIT_PART_SETTINGS } from "#/doc/patterns/circuitBoard/circuitSettings";
import { CitySchema } from "#/doc/patterns/city/citySchema";
import { CITY_PLACE_SETTINGS, CITY_THING_SETTINGS } from "#/doc/patterns/city/citySettings";
import { CoralSchema } from "#/doc/patterns/coral/coralSchema";
import { CORAL_PIECE_SETTINGS } from "#/doc/patterns/coral/coralSettings";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { EngravingSchema } from "#/doc/patterns/engraving/engravingSchema";
import {
	ENGRAVING_LIGHT_SETTINGS,
	FOLD_SETTINGS,
	FORM_SETTINGS,
	HATCH_SETTINGS,
} from "#/doc/patterns/engraving/engravingSettings";
import { FiguresSchema } from "#/doc/patterns/figures/figureSchema";
import { FIGURE_CARD_SETTINGS } from "#/doc/patterns/figures/figureSettings";
import { FluxSchema } from "#/doc/patterns/flux/fluxSchema";
import { FLUX_PART_SETTINGS } from "#/doc/patterns/flux/fluxSettings";
import { FoldedSchema } from "#/doc/patterns/folded/foldedSchema";
import { FILLING_SETTINGS, SCREEN_SETTINGS } from "#/doc/patterns/folded/foldedSettings";
import { GlassLightsSchema } from "#/doc/patterns/glassLights/glassLightSchema";
import { GLASS_LIGHT_SETTINGS } from "#/doc/patterns/glassLights/glassLightSettings";
import { GuillocheSchema } from "#/doc/patterns/guilloche/guillocheSchema";
import {
	BORDER_SETTINGS,
	FIELD_SETTINGS,
	RIBBON_SETTINGS,
	ROSETTE_SETTINGS,
} from "#/doc/patterns/guilloche/guillocheSettings";
import { HeatSchema } from "#/doc/patterns/heatMap/heatSchema";
import { withVariant } from "#/doc/patterns/kinds/changeKind";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { LightBarsSchema } from "#/doc/patterns/lightBars/lightBarSchema";
import { LIGHT_ROW_SETTINGS } from "#/doc/patterns/lightBars/lightBarSettings";
import { MapSchema } from "#/doc/patterns/map/mapSchema";
import { MAP_PIECE_SETTINGS } from "#/doc/patterns/map/mapSettings";
import { InkTouchSchema } from "#/doc/patterns/marbling/marblingSchema";
import { INK_TOUCH_SETTINGS } from "#/doc/patterns/marbling/marblingSettings";
import {
	METRO_HUB_SETTINGS,
	METRO_LINE_SETTINGS,
	METRO_RIVER_SETTINGS,
} from "#/doc/patterns/metro/metroPlaced";
import { MetroSchema } from "#/doc/patterns/metro/metroSchema";
import { MidCenturySchema } from "#/doc/patterns/midCentury/midCenturySchema";
import {
	MID_CENTURY_CUT_SETTINGS,
	MID_CENTURY_PIECE_SETTINGS,
} from "#/doc/patterns/midCentury/midCenturySettings";
import { isKeyframable, settingsAt, settingValue } from "#/doc/patterns/motion/patternMotion";
import { NuIndustrialSchema } from "#/doc/patterns/nuIndustrial/nuIndustrialSchema";
import { OneLineSchema } from "#/doc/patterns/oneLine/oneLineSchema";
import { COMPANION_SETTINGS, lineShapeSettingsOf } from "#/doc/patterns/oneLine/oneLineSettings";
import { OpArtSchema } from "#/doc/patterns/opArt/opArtSchema";
import { WARP_SETTINGS } from "#/doc/patterns/opArt/opArtSettings";
import type { TPattern, TPatternSettings } from "#/doc/patterns/patternSchema";
import { PixelLandSchema } from "#/doc/patterns/pixelLand/pixelLandSchema";
import { PIXEL_THING_SETTINGS } from "#/doc/patterns/pixelLand/pixelLandSettings";
import { randomPattern } from "#/doc/patterns/random";
import { ReadoutsSchema } from "#/doc/patterns/readouts/readoutSchema";
import { READOUT_CARD_SETTINGS } from "#/doc/patterns/readouts/readoutSettings";
import { RidgelinesSchema } from "#/doc/patterns/ridgelines/ridgelineSchema";
import {
	LANDFORM_SETTINGS,
	LINE_WAVE_SETTINGS,
	ORB_SETTINGS,
	RIM_SETTINGS,
	WAVED_LANDFORM_SETTINGS,
} from "#/doc/patterns/ridgelines/ridgelineSettings";
import { SashikoSchema } from "#/doc/patterns/sashiko/sashikoSchema";
import { SCANLINES_PICTURES, ScanlinesSchema } from "#/doc/patterns/scanlines/scanlineSchema";
import {
	SCREEN_BAND_SETTINGS,
	SCREEN_FAULT_SETTINGS,
	SCREEN_GHOST_SETTINGS,
	SCREEN_PICTURE_SETTINGS,
	SCREEN_STROKE_SETTINGS,
} from "#/doc/patterns/scanlines/scanlineSettings";
import type { IOwnNumber, TOwnSetting } from "#/doc/patterns/settings/kinds";
import {
	OWN_KEYS,
	ownPatch,
	ownPathIn,
	ownSettingsOf,
	ownValueOf,
} from "#/doc/patterns/settings/ownSettings";
import { whyNoRepeat } from "#/doc/patterns/shared/repeats/whyNoRepeat";
import {
	SPECTROGRAM_SOUNDS,
	SpectrogramSchema,
} from "#/doc/patterns/spectrogram/spectrogramSchema";
import { VOICE_SETTINGS } from "#/doc/patterns/spectrogram/spectrogramSettings";
import { SplitSchema } from "#/doc/patterns/splitColor/splitColorSchema";
import { SPLIT_FIGURE_SETTINGS } from "#/doc/patterns/splitColor/splitColorSettings";
import { TuringSchema } from "#/doc/patterns/turing/turingSchema";
import { TURING_PLACE_SETTINGS } from "#/doc/patterns/turing/turingSettings";
import { WeaveSchema } from "#/doc/patterns/weave/weaveSchema";
import { WireframeSchema } from "#/doc/patterns/wireframe/wireframeSchema";
import { THING_SETTINGS } from "#/doc/patterns/wireframe/wireframeSettings";
import type { TEase } from "#/doc/schema/animation";
import { PaintSchema } from "#/doc/schema/paint";
import { inThisPart, itOnce } from "#/testParts";

import { PATTERN_EXAMPLES } from "../examples/patternExamples";

import { FINGERPRINTS } from "./drawnFingerprints";
import {
	DEFAULT_GRID,
	docOfPicture,
	type IPatternPicture,
	PATTERN_LINK_VERSION,
	patternFromLink,
	patternToLink,
} from "./patternLink";

const FINGERPRINTS_VERSION = 38;

/** A document as text with nothing in it that differs from one making to the next. */
const fingerprintOf = (picture: IPatternPicture) => {
	const doc = docOfPicture(picture);
	const ids = new Map<string, string>();
	const collect = (value: unknown) => {
		if (Array.isArray(value)) {
			value.forEach(collect);
		} else if (value && typeof value === "object") {
			for (const [key, inner] of Object.entries(value)) {
				if (key === "pattern") {
					continue;
				}

				if (key === "id" && typeof inner === "string" && !ids.has(inner)) {
					ids.set(inner, `#${ids.size}`);
				}

				collect(inner);
			}
		}
	};
	collect(doc);
	// Kept, since a point's id is met again at every edge: this runs for thousands of pictures.
	const kept = new Map<string, string>();
	const plain = (text: string) => {
		const before = kept.get(text);

		if (before !== undefined) {
			return before;
		}

		const now = text.replace(/[\w-]+/g, (word) => ids.get(word) ?? word);
		kept.set(text, now);

		return now;
	};
	// Written out here rather than by a replacer of JSON.stringify()'s, which takes twice as long.
	const textOf = (value: unknown): string => {
		if (typeof value === "number") {
			return JSON.stringify(Math.round(value * 1000) / 1000);
		}

		if (typeof value === "string") {
			return JSON.stringify(plain(value));
		}

		if (Array.isArray(value)) {
			return `[${value.map((item) => (item === undefined ? "null" : textOf(item))).join(",")}]`;
		}

		if (value && typeof value === "object") {
			return `{${Object.entries(value)
				.filter(([key, inner]) => key !== "pattern" && inner !== undefined)
				.map(([key, inner]): [string, unknown] => {
					const name = plain(key);

					return [name.includes("+") ? name.split("+").sort().join("+") : name, inner];
				})
				.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
				.map(([key, inner]) => `${JSON.stringify(key)}:${textOf(inner)}`)
				.join(",")}}`;
		}

		return JSON.stringify(value);
	};

	return createHash("sha256").update(textOf(doc)).digest("hex").slice(0, 16);
};

const taken = new Map<string, string>();

const takenOf = (picture: IPatternPicture) => {
	const asked = JSON.stringify(picture);
	const fingerprint = taken.get(asked) ?? fingerprintOf(picture);
	taken.set(asked, fingerprint);

	return fingerprint;
};

const COLORINGS = ["gradient", "palette", "tiled", "facets"] as const;
const GRADIENT_SHAPES = ["linear", "radial", "conic", "spiral"] as const;
const LINE_STYLES = ["solid", "dashed", "dotted"] as const;

const one = (name: string, patch: Partial<TPatternSettings>): [string, IPatternPicture] => [
	name,
	{
		settings: { ...withVariant({ ...DEFAULT_PATTERN, ...patch }, patch.variant ?? ""), ...patch },
		grid: DEFAULT_GRID,
		width: 480,
		height: 360,
	},
];

/** An Isometric city with several in each of its lists, as the lights come on, so all of it shows. */
const CITY = CitySchema.parse({
	hour: 19.2,
	blockSize: 3,
	detail: 0.4,
	places: [
		{ id: "p1", x: 0.6, y: 0.45, reach: 0.5 },
		{ id: "p2", kind: "tower", x: 0.3, y: 0.65, height: 0.5, top: "dome" },
		{ id: "p3", kind: "lake", x: 0.55, y: 0.85, reach: 0.25 },
		{ id: "p4", kind: "park", x: 0.15, y: 0.4, reach: 0.2 },
		{ id: "p5", x: 0.9, y: 0.8, reach: 0.3, height: 0.5, style: "oldTown" },
	],
	trees: [
		{ id: "t1", share: 0.5 },
		{ id: "t2", kind: "tall", share: 0.4, color: "#2f8f6b" },
		{ id: "t3", kind: "pointed", share: 0.2 },
	],
	traffic: [
		{ id: "v1", amount: 0.5 },
		{ id: "v2", kind: "boats", amount: 1 },
		{ id: "v3", kind: "buses", amount: 0.2 },
	],
	lights: [
		{ id: "l1", amount: 0.4 },
		{ id: "l2", amount: 0.3, color: "#8fd8ff" },
		{ id: "l3", kind: "lamps", amount: 0.7 },
		{ id: "l4", kind: "beacons", amount: 0.8 },
	],
	clouds: [
		{ id: "c1", amount: 0.4 },
		{ id: "c2", amount: 0.3, size: 0.6, color: "#ffd0d8" },
	],
	colorSets: [
		{ id: "s1", colors: ["#c8452c", "#e9a05c"], share: 0.6 },
		{ id: "s2", colors: ["#f2e3c4"], covers: "all", placeId: "p5" },
	],
});

const withCity = (city: object, more: Partial<TPatternSettings> = {}): TPatternSettings => ({
	...DEFAULT_PATTERN,
	kind: "isometricCity",
	size: 40,
	flowShift: 0.2,
	...more,
	city: { ...CITY, ...city },
});

const CITY_ITEMS = [
	...CITY.places.slice(0, 4).map((item) => ["places", item, CITY_PLACE_SETTINGS] as const),
	["trees", CITY.trees[1], CITY_THING_SETTINGS.trees] as const,
	["traffic", CITY.traffic[0], CITY_THING_SETTINGS.traffic] as const,
	["lights", CITY.lights[0], CITY_THING_SETTINGS.lights] as const,
	["clouds", CITY.clouds[0], CITY_THING_SETTINGS.clouds] as const,
	["colorSets", CITY.colorSets[0], CITY_THING_SETTINGS.colorSets] as const,
].flatMap(([list, item, settings]) =>
	(settings as unknown as TOwnSetting<typeof item>[])
		.filter((setting) => !setting.isLeftOut?.(item))
		.map((setting) => ({
			name: list === "places" ? `places ${CITY.places.indexOf(item as never)}` : list,
			list,
			item,
			setting,
		})),
);

const PIXEL_LAND = PixelLandSchema.parse({
	hour: 18.6,
	horizon: 0.5,
	falls: [
		{ id: "f1", sort: "snow", amount: 0.3 },
		{ id: "f2", sort: "rain", amount: 0.2 },
	],
	cloudDecks: [
		{ id: "d1", cover: 0.4, layering: 0.3 },
		{ id: "d2", cover: 0.3, layering: 0.9 },
	],
	starAmount: 0.8,
	waterColor: "#1f8871",
	dealsThings: false,
	things: [
		{ id: "s1", sort: "sun", x: 0.55, y: 0.14, size: 0.24 },
		{ id: "s2", sort: "moon", x: 0.2, y: 0.15, size: 0.14 },
		{ id: "c1", sort: "cloud", x: 0.4, y: 0.15, size: 0.3 },
		{ id: "f1", sort: "birds", x: 0.55, y: 0.2, size: 0.15, count: 4 },
		{ id: "r1", sort: "range", x: 0.4, y: 0.48, size: 0.36 },
		{ id: "m1", sort: "peak", x: 0.75, y: 0.49, size: 0.3 },
		{ id: "n1", sort: "hills", x: 0.2, y: 0.5, size: 0.12 },
		{ id: "w1", sort: "shore", x: 0.24, y: 0.56, size: 0.24 },
		{ id: "i1", sort: "island", x: 0.6, y: 0.58, size: 0.2 },
		{ id: "h1", sort: "house", x: 0.3, y: 0.57, size: 0.12 },
		{ id: "b1", sort: "boat", look: "canoe", x: 0.45, y: 0.7, size: 0.16, people: 1 },
		{ id: "b2", sort: "boat", look: "sail", x: 0.75, y: 0.64, size: 0.12, count: 2 },
		{ id: "g1", sort: "bank", look: "stony", x: 0.5, y: 0.85, size: 0.4 },
		{ id: "e1", sort: "reeds", x: 0.3, y: 0.8, size: 0.06, count: 3 },
		{ id: "k1", sort: "rock", x: 0.62, y: 0.93, size: 0.16, count: 2 },
		{ id: "t1", sort: "tree", look: "broad", x: 0.85, y: 0.9, size: 0.7 },
		{ id: "t2", sort: "tree", look: "spruce", x: 0.12, y: 0.9, size: 0.6, count: 2 },
		{ id: "k2", sort: "trunk", x: 0.96, y: 0.97, size: 0.1 },
		{ id: "o1", sort: "branch", x: 0.1, y: 0.06, size: 0.4 },
		{
			id: "u1",
			sort: "undergrowth",
			x: 0.2,
			y: 0.96,
			size: 0.12,
			flowers: [
				{ id: "f1", amount: 0.5 },
				{ id: "f2", amount: 0.4, color: "#e06a8a" },
			],
		},
	],
});

const withPixelLand = (
	pixelLand: object = {},
	more: Partial<TPatternSettings> = {},
): TPatternSettings => ({
	...DEFAULT_PATTERN,
	kind: "pixelLand",
	variant: "alpine",
	size: 5,
	count: 2,
	...more,
	pixelLand: { ...PIXEL_LAND, ...pixelLand },
});

type TPixelThing = (typeof PIXEL_LAND.things)[number];

const PIXEL_THINGS = PIXEL_THING_SETTINGS.flatMap((setting) => {
	const thing = PIXEL_LAND.things.find((one) => !setting.isLeftOut?.(one));

	return thing ? [{ thing, setting }] : [];
});

const withPixelThing = (thing: TPixelThing, path: string, value: unknown) => {
	const [first, , part] = path.split(".");
	const next = part
		? thing.flowers.map((one, i) => (i === 0 ? { ...one, [part]: value } : one))
		: value;

	return withPixelLand({
		things: PIXEL_LAND.things.map((one) => (one.id === thing.id ? { ...one, [first]: next } : one)),
	});
};

const withSomeOfAll = (kind: TPatternSettings["kind"]): TPatternSettings => ({
	...DEFAULT_PATTERN,
	kind,
	size: 16,
	heat: {
		...DEFAULT_PATTERN.heat,
		pathCount: 40,
		specks: [{ ...DEFAULT_PATTERN.heat.specks[0], count: 200 }],
		grounds: [{ ...DEFAULT_PATTERN.heat.grounds[0], style: "hexagons" }],
	},
	dither: { ...DEFAULT_PATTERN.dither, glowStrength: 1 },
	...(kind === "truchet" && { truchet: { ...DEFAULT_PATTERN.truchet, swell: 0.4 } }),
	...(kind === "nuIndustrial" && {
		size: 70,
		nuIndustrial: {
			...DEFAULT_PATTERN.nuIndustrial,
			fullness: 0.3,
			accentShare: 0.3,
			markKinds: 8,
			cornerStyle: "cut" as const,
			heroes: [{ ...DEFAULT_PATTERN.nuIndustrial.heroes[0], subject: "ribs" as const }],
		},
	}),
	...(kind === "pixelLand" && withPixelLand()),
	...(kind === "scanlines" && withScreen()),
	...(kind === "growth" && {
		size: 6,
		growth: { ...DEFAULT_PATTERN.growth, rodAmount: 0.9, fineBeds: 0.6 },
	}),
	...(kind === "splitColor" && {
		variant: "hatching",
		lineWidth: 3,
		split: {
			...DEFAULT_PATTERN.split,
			subject: "heart" as const,
			figureCount: 2,
			finerBy: 0.3,
			lineBend: 0.75,
			angularity: 0.5,
			rippleDepth: 0.3,
			slipDistance: 0.2,
			looseShare: 0.5,
		},
	}),
	// Bent and cut every way it can be, so that each setting shows.
	...(kind === "lightBars" && {
		count: 9,
		lightBars: {
			...DEFAULT_PATTERN.lightBars,
			rowCount: 2,
			waveDepth: 0.4,
			cutShare: 0.3,
			cutStep: 0.5,
		},
	}),
	// In its own colors, with edges, so that each setting shows.
	...(kind === "turing" && {
		variant: "stripes",
		size: 14,
		flowShift: 0.13,
		turing: {
			...DEFAULT_PATTERN.turing,
			layerCount: 2,
			hollow: 0.2,
			inkDrift: 0.2,
			sizeDrift: 0.2,
			wear: 0.3,
			age: 0.4,
			swell: 0.4,
		},
	}),
	...(kind === "circuitBoard" && {
		variant: "board",
		size: 22,
		count: 2,
		flowShift: 0.13,
		circuitBoard: {
			...DEFAULT_PATTERN.circuitBoard,
			cornerRounding: 0.4,
			viaShare: 0.3,
			relief: 0.3,
			melt: 0.2,
			bulge: 0.2,
			drawn: 0.8,
			traceLength: 12,
		},
	}),
	...(kind === "metro" && {
		variant: "interchange",
		size: 26,
		count: 9,
		flowShift: 0.13,
		metro: {
			...DEFAULT_PATTERN.metro,
			togetherness: 0,
			straightness: 0.4,
			endsInside: 0.3,
			zoneVariety: 0.4,
			styledShare: 0.4,
			stationShare: 0.5,
			nameShare: 0.4,
			trainShare: 0.5,
			glow: 0.3,
			bulge: 0.15,
			melt: 0.2,
			slip: 0.2,
			unravel: 0.3,
			relief: 0.3,
			zoneCount: 2,
			rivers: [{ id: "r1", x: 0.5, y: 0.5, angle: 20, width: 0.05, bend: 0.4 }],
		},
	}),
	...(kind === "map" && {
		variant: "hiking",
		size: 80,
		count: 16,
		flowShift: 0.13,
		map: {
			...DEFAULT_PATTERN.map,
			seaLevel: 0.05,
			terraces: 0.2,
			swirl: 0.1,
			lift: 0.2,
			climb: 1,
			clouds: 0.3,
			folds: 0.3,
			misprint: 0.2,
			hasFrame: true,
		},
	}),
	...(kind === "flux" && {
		variant: "globe",
		flowShift: 0.13,
		count: 2,
		flux: {
			...DEFAULT_PATTERN.flux,
			slip: 0.2,
			slipCount: 6,
			twist: 0.2,
			windStrength: 0.3,
			windRoughness: 0.5,
		},
	}),
	...(kind === "carved" && {
		flowShift: 0.13,
		count: 4,
		carved: {
			...DEFAULT_PATTERN.carved,
			dealsPillars: false,
			pillars: [{ ...CarvedSchema.parse({ pillars: [{ id: "c1" }] }).pillars[0], size: 0.4 }],
			depthGrowth: 0.4,
			spread: 0.3,
			bandCount: 2,
			sheetMargin: 0.08,
		},
	}),
	...(kind === "blackHole" && {
		size: 5,
		flowShift: 0.13,
		blackHole: {
			...DEFAULT_PATTERN.blackHole,
			dealsHoles: false,
			holes: [BlackHoleSchema.parse({ holes: [{ id: "h1", jetStrength: 0.8 }] }).holes[0]],
			armCount: 2,
			armStrength: 0.4,
			waveCount: 3,
			ghostStrength: 0.4,
			slip: 0.2,
			lostRows: 0.1,
			sky: "cloud",
		},
	}),
	...(kind === "folded" && {
		size: 9,
		flowShift: 0.13,
		folded: FoldedSchema.parse({
			above: 0.3,
			solidity: 0.4,
			tint: 0.3,
			middleStrength: 0.5,
			taper: 0.2,
			echoCount: 2,
			misprint: 0.2,
			dealsScreens: false,
			screens: [{ id: "s1" }],
			dealsFillings: false,
			fillings: [{ id: "f1" }, { id: "f2", kind: "levels", colorNumber: 3 }],
		}),
	}),
	...(kind === "wireframe" && {
		flowShift: 0.13,
		wireframe: WireframeSchema.parse({
			outlineWidth: 2,
			behind: 0.3,
			shade: 0.4,
			burst: 0.1,
			loss: 0.1,
			echoCount: 2,
			echoShift: 0.2,
			starCount: 30,
			misprint: 0.2,
			dealsThings: false,
			things: [
				{ id: "t1", shape: "knot", lineCount: 16 },
				{ id: "t2", shape: "cube", x: 0.2, size: 0.3, lineCount: 2, colorNumber: 3 },
			],
		}),
	}),
	...(kind === "coral" && {
		variant: "colony",
		size: 16,
		count: 2,
		flowShift: 0.13,
		coral: {
			...DEFAULT_PATTERN.coral,
			grown: 0.8,
			reach: 0.3,
			growsAt: "tips",
			boxiness: 0.2,
			twist: 0.2,
			current: 0.3,
			layerCount: 2,
			bristleLength: 0.6,
			relief: 0.3,
		},
	}),
	...(kind === "marbling" && {
		variant: "bouquet",
		size: 40,
		count: 24,
		flowShift: 0.13,
		marbling: {
			...DEFAULT_PATTERN.marbling,
			crossPull: 0.4,
			swirlCount: 2,
			strokeCount: 2,
			stir: 0.5,
			speckCount: 6,
			bleed: 0.1,
			rimStrength: 0.3,
			relief: 0.4,
			thinning: 0.2,
			unevenness: 0.3,
			foldStrength: 0.3,
			sliced: 0.2,
			grainStrength: 0.2,
			touches: [InkTouchSchema.parse({ id: "t1" })],
		},
	}),
	...(kind === "petals" && {
		size: 50,
		petals: {
			...DEFAULT_PATTERN.petals,
			curl: 0.1,
			tide: 0.2,
			openMiddle: 0.1,
			colorsBy: "spirals",
		},
	}),
	...(kind === "midCentury" && {
		variant: "mix",
		count: 4,
		midCentury: {
			...DEFAULT_PATTERN.midCentury,
			bandCount: 3,
			mixShare: 0.8,
			wobble: 0.2,
			ripple: 0.2,
			swirl: 40,
			stripSlide: 0.2,
		},
	}),
	...(kind === "figures" && {
		variant: "rings",
		flowShift: 0.13,
		figures: {
			...DEFAULT_PATTERN.figures,
			sliced: 0.1,
			copyCount: 2,
			wobble: 0.1,
			accentShare: 0.2,
			lean: 0.4,
			turn: 10,
			frame: "ruler",
		},
	}),
	...(kind === "readouts" && {
		variant: "sheet",
		flowShift: 0.13,
		readouts: {
			...DEFAULT_PATTERN.readouts,
			instrument: "mixed",
			numberSize: 0.3,
			echoCount: 2,
			gridStrength: 0.2,
			overlap: 0.2,
			wobble: 0.1,
			glowStrength: 0.2,
		},
	}),
	...(kind === "ascii" && {
		size: 22,
		colors: ["#07070d", "#6b3fd4", "#f0683c", "#ffd9a0", "#59d6e6"],
		ascii: { ...DEFAULT_PATTERN.ascii, edgeStrength: 0.2, dust: 0.2, unrest: 0.4 },
	}),
	// Of three sides, wavy and with a trail, so that each setting shows.
	...(kind === "glassLights" && {
		count: 2,
		glassLights: {
			...DEFAULT_PATTERN.glassLights,
			squash: 0.3,
			angularity: 0.4,
			wobbleDepth: 0.1,
			swirl: 60,
			trailCount: 1,
		},
	}),
	...(kind === "sashiko" && {
		size: 90,
		lineWidth: 3,
		flowShift: 0.4,
		sashiko: SashikoSchema.parse({
			patchCount: 5,
			mends: [{ id: "m1", count: 2 }],
			hems: [{ id: "h1", rowCount: 2 }],
			stripes: [{ id: "t1", share: 0.4 }],
		}),
	}),
	...(kind === "spectrogram" && withSounds()),
	...(kind === "botanical" && {
		size: 60,
		// Partway through a breeze: at rest, how strong it is shows nothing.
		flowShift: 0.3,
	}),
	...(kind === "ridgelines" && {
		size: 60,
		count: 14,
		ridgelines: {
			...DEFAULT_PATTERN.ridgelines,
			colorsBy: "peaks" as const,
			crossLineCount: 12,
			winding: 0.3,
			glowStrength: 0.8,
		},
	}),
	...(kind === "weave" && {
		size: 24,
		cellGap: 0.1,
		weave: {
			...DEFAULT_PATTERN.weave,
			warpOrder: "tartan" as const,
			weftOrder: "mixed" as const,
			splitsColors: false,
			streaks: [{ ...DEFAULT_PATTERN.weave.streaks[0], share: 0.5 }],
		},
	}),
	...(kind === "isometricCity" && withCity({})),
	...(kind === "oneLine" && {
		size: 36,
		// Under way, so a pulse's speed shows.
		flowShift: 0.3,
		oneLine: OneLineSchema.parse({
			sways: [{ id: "s1", strength: 0.4 }],
			swells: [{ id: "s1", strength: 0.4 }],
			nib: 0.3,
			pulses: [{ id: "p1", strength: 0.6 }],
			glows: [{ id: "g1", strength: 1 }],
			focuses: [{ id: "f1", shape: "moon", pull: 0.3, swell: 0.6 }],
			companions: [{ id: "c1", style: "casing" }],
			endDots: [{ id: "d1", size: 0.8 }],
		}),
	}),
	...(kind === "guilloche" && {
		// Under way, so its rings have turned against each other.
		flowShift: 0.3,
		guilloche: GuillocheSchema.parse({
			...DEFAULT_PATTERN.guilloche,
			swell: 0.4,
			shines: [{ id: "l1", strength: 0.6 }],
		}),
	}),
});

/** Two of each part a guilloche has, the second as given. */
const TWO_PARTS = {
	fields: [
		{ id: "f1", strength: 0.3 },
		{ id: "f2", design: "net", angle: 60, isBacked: false, strength: 0.5 },
	],
	ribbons: [
		{ id: "n1", width: 0.2 },
		{ id: "n2", width: 0.24, waveLength: 1.8 },
	],
	rosettes: [
		{ id: "r1", x: 0.3, size: 0.6 },
		{ id: "r2", x: 0.66, size: 0.7 },
	],
	borders: [{ id: "b1" }, { id: "b2", inset: 0.16, design: "scallops" }],
};
const withPart = (list: keyof typeof TWO_PARTS, patch: object): TPatternSettings => {
	const [first, second] = TWO_PARTS[list];

	return {
		...DEFAULT_PATTERN,
		kind: "guilloche",
		size: 6,
		lineWidth: 0.7,
		flowShift: 0.2,
		guilloche: GuillocheSchema.parse({ [list]: [first, { ...second, ...patch }] }),
	};
};
const PART_SETTINGS = [
	...ROSETTE_SETTINGS.map((setting) => ({ list: "rosettes" as const, id: "r2", setting })),
	...RIBBON_SETTINGS.map((setting) => ({ list: "ribbons" as const, id: "n2", setting })),
	...BORDER_SETTINGS.map((setting) => ({ list: "borders" as const, id: "b2", setting })),
	...FIELD_SETTINGS.map((setting) => ({ list: "fields" as const, id: "f2", setting })),
];

const GUILLOCHE_STYLES =
	PATTERN_KINDS.find(({ id }) => id === "guilloche")?.variants?.map(({ value }) => value) ?? [];

const RINGED = GuillocheSchema.parse({
	rosettes: [
		{
			id: "r1",
			rings: [
				{
					id: "g1",
					inner: { at: 0.2, waves: [{ id: "w1", count: 9, depth: 0.05, tip: 1 }] },
					outer: {
						at: 0.6,
						waves: [
							{ id: "w1", count: 9, depth: 0.08, tip: -0.6 },
							{ id: "w2", count: 27, depth: 0.03, shift: 0.5 },
						],
					},
					weaves: [
						{ id: "v1", waveCount: 40, loop: 0.6 },
						{ id: "v2", kind: "rays", waveCount: 2, depth: 0.4, density: 0.5 },
					],
					pace: -2,
				},
				{
					id: "g2",
					inner: { at: 0.55 },
					weaves: [{ id: "v1", kind: "courses", waveCount: 60, depth: 0.5, step: 0.5, run: 2 }],
					inks: [{ id: "i1", tone: 1 }, { id: "i2" }],
				},
			],
		},
	],
});

const SEVERAL = OneLineSchema.parse({
	thickness: 0.4,
	coloring: "focus",
	focuses: [
		{ id: "a", shape: "heart", x: 0.3, detail: 2 },
		{ id: "b", shape: "ball", x: 0.8, detail: 0, swell: 0.8, size: 0.4 },
		{ id: "f2", shape: "hills", detail: 0, swell: 0.3 },
	],
	companions: [
		{ id: "a", style: "shadow" },
		{ id: "b", style: "inline" },
	],
	pulses: [
		{ id: "p1", strength: 0.7, count: 9, length: 0.6 },
		{ id: "p2", strength: 1, count: 3, length: 0.08, speed: 2 },
		{ id: "back", strength: 0.5, count: 4, speed: -1 },
	],
	sways: [
		{ id: "s1", strength: 0.4, scale: 0.5 },
		{ id: "s2", strength: 0.3, scale: 0.08 },
	],
	swells: [
		{ id: "s1", strength: 0.6, spacing: 40 },
		{ id: "s2", strength: 0.3, spacing: 3 },
	],
	glows: [
		{ id: "g1", strength: 0.5, reach: 50 },
		{ id: "g2", strength: 1, reach: 8 },
	],
	endDots: [
		{ id: "d1", at: "start", size: 1 },
		{ id: "d2", at: "end", size: 0.6 },
	],
});

const LINE_ITEMS = (
	[
		["focuses", { id: "f2", shape: "heart", x: 0.7, softness: 0.1 }],
		["companions", { id: "c2", style: "shadow", width: 0.4 }],
	] as const
).flatMap(([list, item]) => {
	const start = withSomeOfAll("oneLine");
	const settings = list === "focuses" ? lineShapeSettingsOf(start) : COMPANION_SETTINGS;
	const showing = (patch: object): TPatternSettings => ({
		...start,
		oneLine: OneLineSchema.parse({
			...start.oneLine,
			sways: [{ id: "s1", strength: 0.4 }],
			[list]: [...start.oneLine[list], { ...item, ...patch }],
		}),
	});

	return settings.map((setting) => ({ setting, item: `oneLine.${list}`, id: item.id, showing }));
});

/** The same of Ridgelines' waves and rims, each in the second of two. */
const LAND_ITEMS = (
	[
		["waves", { id: "w2", height: 0.5, length: 0.6, turns: 9, place: 0.2 }, LINE_WAVE_SETTINGS],
		["rims", { id: "r2", offset: 0.05, drop: 0.1, tone: 0.5 }, RIM_SETTINGS],
		[
			"landforms",
			{ id: "p2", x: 0.3, y: 0.6, height: 0.4, width: 0.4 },
			WAVED_LANDFORM_SETTINGS.filter((one) => !LANDFORM_SETTINGS.includes(one)),
		],
	] as const
).flatMap(([list, item, settings]) => {
	const start = { ...withVariant(withSomeOfAll("ridgelines"), "waves"), size: 60, count: 14 };
	const showing = (patch: object): TPatternSettings => ({
		...start,
		flowShift: 0.1,
		ridgelines: RidgelinesSchema.parse({
			roomAbove: 0.2,
			roomBelow: 0.2,
			roomBeside: 0.2,
			backWidth: 0.6,
			[list]: [{ id: `${list[0]}1` }, { ...item, ...patch }],
		}),
	});

	return settings.map((setting) => ({
		setting,
		item: `ridgelines.${list}`,
		id: item.id,
		showing,
	}));
});

const withSomeFor = (kind: TPatternSettings["kind"], path: string): TPatternSettings => {
	const settings = withSomeOfAll(kind);

	if (/^spectrogram\.(round|hole)Size$/.test(path)) {
		return withSounds({}, { layout: "round" });
	}

	if (/\.lights\.\*\.(tint|tone)$/.test(path)) {
		// Only a light that's on has a color.
		const [light] = settings.ridgelines.lights;
		const lights = [{ ...light, strength: 0.8, tint: 0.4, tone: 0.2 }];

		return { ...settings, ridgelines: { ...settings.ridgelines, landFill: "flat", lights } };
	}

	if (path === "ridgelines.peakLine") {
		return { ...settings, ridgelines: { ...settings.ridgelines, colorsBy: "height" } };
	}

	if (/^ridgelines\.(waves\.|waveDrift$|inStepAt$)/.test(path)) {
		// Only a land of waves has these, and what they do shows once Flow has played a little.
		return { ...withVariant(settings, "waves"), size: 60, count: 14, flowShift: 0.1 };
	}

	if (path.startsWith("ridgelines.rims.")) {
		const rims = [{ id: "r1", drop: 0.1, tone: 0.5 }];

		return { ...settings, ridgelines: RidgelinesSchema.parse({ ...settings.ridgelines, rims }) };
	}

	if (/\.(spread|landShift)$/.test(path)) {
		// Only a land that isn't a plain has these.
		return withVariant(settings, "range");
	}

	if (kind === "weave") {
		const turns = path === "weave.turnEvery";
		// A streak's speed shows only once Flow has played a little.
		const finishes = settings.weave.finishes.map((one) => ({ ...one, share: 0.6 }));
		const weave = path.includes(".finishes.") ? { ...settings.weave, finishes } : settings.weave;

		return { ...settings, weave, variant: turns ? "herringbone" : "twill", flowShift: 0.1 };
	}

	if (path === "city.shadowStrength") {
		// Only the sun throws any.
		return withCity({ hour: 15 });
	}

	if (path === "botanical.detail") {
		// Only a large, broad and plain leaf has as many veins as this says.
		const botanical = BotanicalSchema.parse({ species: [plantNamed("laurel", "s1")] });

		return { ...settings, size: 170, botanical };
	}

	if (path === "scanlines.ditherStrength") {
		// Only pixels are lit or not.
		return withScreen({ pixelWidth: 2 });
	}

	if (/^circuitBoard\.(chipDetail|partShare|light|glow)/.test(path)) {
		const circuitBoard = { ...settings.circuitBoard, chipSize: 2, drawn: 1 };

		return { ...settings, size: 10, circuitBoard };
	}

	if (path === "metro.drawn") {
		return { ...settings, metro: { ...settings.metro, drawn: 0.4 } };
	}

	if (path === "metro.lineWidth") {
		// Lines side by side are as wide as there's room for before this is at its most.
		return { ...settings, metro: { ...settings.metro, lineWidth: 0.05, mostTogether: 2 } };
	}

	if (path === "metro.nameSize") {
		return { ...settings, metro: { ...settings.metro, nameShare: 1, zoneCount: 0 } };
	}

	if (path === "turing.dotGap") {
		// Only dots have one.
		return { ...settings, turing: { ...settings.turing, drawnAs: "dots" } };
	}

	if (path === "blackHole.angularity") {
		return { ...settings, blackHole: { ...settings.blackHole, drawnWith: "orbits" } };
	}

	if (path === "map.railways") {
		// More land, so there are towns enough for tracks between them.
		return { ...settings, variant: "atlas", size: 40, map: { ...settings.map, railways: 0 } };
	}

	const mapPart = /^map\.(symbols|names|rivers)$/.exec(path)?.[1];

	if (mapPart) {
		const variant =
			{ symbols: "oldWorld", names: "weather", rivers: "laserScan" }[mapPart] ?? "hiking";

		return { ...settings, variant, map: { ...settings.map, [mapPart]: 0.1 } };
	}

	if (path === "midCentury.mixShare") {
		// It turns shapes over one at a time, so it goes from none to all.
		return { ...settings, midCentury: { ...settings.midCentury, mixShare: 0 } };
	}

	if (/^midCentury\.(drift|sway)$/.test(path)) {
		// What they do shows once Flow has played a little.
		return { ...settings, flowShift: 0.2 };
	}

	if (path === "coral.crowding") {
		// It has to have grown until there's no room, or there's no crowd.
		return { ...settings, coral: { ...settings.coral, grown: 1, reach: 1, growsAt: "everywhere" } };
	}

	if (path === "engraving.horizon") {
		// Only a sea has one.
		return withVariant(settings, "sea");
	}

	if (path === "opArt.lights.*.angle") {
		// Only a light that's on has one.
		const lights = [{ ...settings.opArt.lights[0], strength: 0.7 }];

		return { ...settings, opArt: { ...settings.opArt, lights } };
	}

	if (kind !== "nuIndustrial" || path.includes(".heroes.")) {
		return settings;
	}

	return { ...settings, variant: path === "nuIndustrial.composition" ? "poster" : "panels" };
};

const WOVEN = WeaveSchema.parse({
	warpStripes: [
		{ id: "t1", colorNumber: 2, strandCount: 5 },
		{ id: "t2", colorNumber: 3, strandCount: 3, widthScale: 1.6, finish: { enabled: true } },
		{ id: "t3", colorNumber: 1, strandCount: 1, widthScale: 0.4 },
	],
	mirrorsWarpStripes: true,
	splitsColors: false,
	areas: [
		{ id: "a1", shape: "border", strandCount: 3 },
		{ id: "a2", shape: "checks", style: "herringbone", strandCount: 6, spacing: 6, turnEvery: 3 },
	],
});

const withTunnels: TPatternSettings = {
	...DEFAULT_PATTERN,
	kind: "opArt",
	variant: "tunnel",
	size: 50,
	opArt: OpArtSchema.parse({
		tunnels: [
			{ id: "t1", x: 0.25, y: 0.4, twist: 0.4, accentStrength: 1 },
			{ id: "t2", x: 0.74, y: 0.3, twist: -0.3, accentStrength: 0.6, tone: 0.5 },
			{ id: "t3", x: 0.5, y: 0.8, twist: 0 },
		],
		warps: [{ id: "w1", x: 0.9, y: 0.7, size: 0.5, strength: 0.6 }],
	}),
};

const withWarp = (warp: object): TPatternSettings => ({
	...withSomeOfAll("opArt"),
	size: 40,
	opArt: OpArtSchema.parse({
		warps: [
			{ id: "w1", x: 0.3, strength: 0.8, accentStrength: 1 },
			{ id: "w2", kind: "wave", x: 0.6, angle: 30, accentStrength: 0.5, tone: 0.5, ...warp },
		],
	}),
});

/** An Engraving of one of each thing, in front of one another, each list with a second in it. */
const CUT = {
	forms: [
		{ id: "a", kind: "shell", x: 0.6, y: 0.45, size: 0.7, tilt: 12 },
		{ id: "b", kind: "ring", x: 0.4, y: 0.6, size: 1, links: 2, turn: 20 },
		{ id: "c", kind: "knot", x: 0.75, y: 0.72, size: 0.4, tone: 1 },
		{ id: "d", kind: "cloud", x: 0.25, y: 0.25, size: 0.4 },
		{ id: "e", kind: "ball", x: 0.52, y: 0.36, size: 0.24, darkness: 0.5 },
	],
	lights: [
		{ id: "a", x: 0.2, y: 0.1 },
		{ id: "b", x: 0.9, y: 0.2, height: 0.5, strength: 0.5 },
	],
	hatches: [
		{ id: "a", spacing: 1.2 },
		{ id: "b", angle: 50, startsAt: 0.35, tone: 1, shiftX: 0.6, shiftY: -0.4 },
	],
	folds: [
		{ id: "a", size: 0.5, depth: 0.4 },
		{ id: "b", angle: -30, size: 0.3, depth: 0.5 },
	],
};

const engraved = (variant: string, engraving: object = {}): TPatternSettings => ({
	...DEFAULT_PATTERN,
	kind: "engraving",
	variant,
	size: 16,
	colors: ["#f3efe2", "#14285a", "#c2402b"],
	engraving: EngravingSchema.parse({ ...CUT, ...engraving }),
});

/** A screen with some of all there is on one, and a lit ball in it, or something else. */
const withScreen = (own: object = {}, picture: object = {}): TPatternSettings => ({
	...DEFAULT_PATTERN,
	kind: "scanlines",
	variant: "closeup",
	size: 48,
	colors: ["#040406", "#ff2a1c", "#34f56e", "#2430ff"],
	scanlines: ScanlinesSchema.parse({
		dealsPictures: false,
		pictures: [
			{ id: "p1", picture: "bars", size: 0.5, stretch: 2, strength: 0.5 },
			{ id: "p2", picture: "ball", x: 0.45, size: 0.8, ...picture },
		],
		tipFade: 0.3,
		noiseStrength: 0.2,
		flickerStrength: 0.2,
		flickerShift: 0.3,
		bands: [{ id: "b1", y: 0.3 }],
		faults: [{ id: "f1", y: 0.6, slide: 0.1 }],
		ghosts: [{ id: "g1", x: 0.1, strength: 0.5 }],
		...own,
	}),
});

const SCREEN_ITEMS = [
	...SCREEN_PICTURE_SETTINGS.map((setting) => {
		const picture =
			SCANLINES_PICTURES.find((one) => {
				const [, held] = withScreen({}, { picture: one }).scanlines.pictures;

				return !setting.isLeftOut?.(held) && !setting.whyOff?.(held);
			}) ?? "ball";
		const showing = (patch: object) => withScreen({}, { picture, ...patch });

		return { setting, item: "scanlines.pictures", id: "p2", showing };
	}),
	...SCREEN_STROKE_SETTINGS.map((setting) => ({
		setting,
		item: "scanlines.strokes",
		id: "s1",
		showing: (patch: object) =>
			withScreen({
				strokes: [
					{ id: "s1", colorNumber: 1, ...patch },
					{ id: "s2", colorNumber: 3 },
				],
			}),
	})),
	...SCREEN_BAND_SETTINGS.map((setting) => ({
		setting,
		item: "scanlines.bands",
		id: "b1",
		showing: (patch: object) =>
			withScreen({ rollShift: 0.2, bands: [{ id: "b1", y: 0.3, ...patch }] }),
	})),
	...SCREEN_FAULT_SETTINGS.map((setting) => ({
		setting,
		item: "scanlines.faults",
		id: "f1",
		showing: (patch: object) =>
			withScreen({ faultShift: 0.2, faults: [{ id: "f1", y: 0.6, slide: 0.1, ...patch }] }),
	})),
	...SCREEN_GHOST_SETTINGS.map((setting) => ({
		setting,
		item: "scanlines.ghosts",
		id: "g1",
		showing: (patch: object) =>
			withScreen({ ghosts: [{ id: "g1", x: 0.1, strength: 0.5, ...patch }] }),
	})),
];

/** The settings of a Split color's figure, turned partway so that its pace shows. */
const SPLIT_ITEMS = SPLIT_FIGURE_SETTINGS.map((setting) => ({
	setting,
	item: "split.figures",
	id: "f1",
	showing: (patch: object): TPatternSettings => ({
		...withSomeOfAll("splitColor"),
		flowShift: 0.1,
		split: SplitSchema.parse({
			dealsFigures: false,
			figures: [{ id: "f1", figure: setting.path === "letter" ? "letter" : "cube", ...patch }],
		}),
	}),
}));

/** The settings of a row of Light bars, partway through its flow so that its pace shows. */
const LIGHT_ITEMS = LIGHT_ROW_SETTINGS.map((setting) => ({
	setting,
	item: "lightBars.rows",
	id: "r1",
	showing: (patch: object): TPatternSettings => ({
		...withSomeOfAll("lightBars"),
		flowShift: 0.1,
		lightBars: LightBarsSchema.parse({
			dealsRows: false,
			rows: [{ id: "r1", layout: "fan", y: 0.9, ...patch }],
		}),
	}),
}));

const TURING_PLACE_ITEMS = TURING_PLACE_SETTINGS.map((setting) => ({
	item: "turing.places",
	id: "p1",
	setting,
	showing: (patch: object): TPatternSettings => ({
		...withSomeOfAll("turing"),
		turing: TuringSchema.parse({ places: [{ id: "p1", ...patch }] }),
	}),
}));

const CIRCUIT_PART_ITEMS = CIRCUIT_PART_SETTINGS.map((setting) => ({
	item: "circuitBoard.parts",
	id: "c1",
	setting,
	showing: (patch: object): TPatternSettings => ({
		...withSomeOfAll("circuitBoard"),
		circuitBoard: CircuitBoardSchema.parse({
			parts: [
				{
					id: "c1",
					...patch,
				},
			],
		}),
	}),
}));

const METRO_ITEMS = (
	[
		["hubs", "h2", METRO_HUB_SETTINGS],
		["lines", "l1", METRO_LINE_SETTINGS],
		["rivers", "r1", METRO_RIVER_SETTINGS],
	] as const
).flatMap(([list, id, settings]) => {
	const own = {
		hubs: [
			{ id: "h1", x: 0.25, y: 0.3 },
			{ id: "h2", x: 0.7, y: 0.35 },
			{ id: "h3", x: 0.45, y: 0.75 },
		],
		lines: [{ id: "l1", hubIds: ["h1", "h2", "h3"] }],
		rivers: [{ id: "r1" }],
	};

	return settings.map((setting) => ({
		item: `metro.${list}`,
		id,
		setting,
		showing: (patch: object): TPatternSettings => ({
			...withSomeOfAll("metro"),
			count: 4,
			metro: MetroSchema.parse({
				...own,
				dealsHubs: false,
				nameShare: 1,
				[list]: own[list].map((one) => (one.id === id ? { ...one, ...patch } : one)),
			}),
		}),
	}));
});

const MAP_PIECE_ITEMS = MAP_PIECE_SETTINGS.map((setting) => ({
	item: "map.pieces",
	id: "m1",
	setting,
	showing: (patch: object): TPatternSettings => ({
		...withSomeOfAll("map"),
		map: MapSchema.parse({ pieces: [{ id: "m1", kind: "hill", size: 0.3, ...patch }] }),
	}),
}));
const WIREFRAME_ITEMS = THING_SETTINGS.map((setting) => ({
	item: "wireframe.things",
	id: "t1",
	setting,
	showing: (patch: object): TPatternSettings => {
		const settings = withSomeOfAll("wireframe");
		const [first, ...rest] = settings.wireframe.things;

		return {
			...settings,
			wireframe: WireframeSchema.parse({
				...settings.wireframe,
				things: [{ ...first, ...patch }, ...rest],
			}),
		};
	},
}));

const HOLE_ITEMS = HOLE_SETTINGS.map((setting) => ({
	item: "blackHole.holes",
	id: "h1",
	setting,
	showing: (patch: object): TPatternSettings => ({
		...withSomeOfAll("blackHole"),
		blackHole: BlackHoleSchema.parse({
			dealsHoles: false,
			holes: [{ id: "h1", jetStrength: 0.8, ...patch }],
		}),
	}),
}));
const FOLDED_ITEMS = [
	...SCREEN_SETTINGS.map((setting) => ({
		item: "folded.screens",
		id: "s1",
		list: "screens",
		setting,
	})),
	...FILLING_SETTINGS.map((setting) => ({
		item: "folded.fillings",
		id: "f1",
		list: "fillings",
		setting,
	})),
].map(({ list, ...one }) => ({
	...one,
	showing: (patch: object): TPatternSettings => {
		const settings = withSomeOfAll("folded");
		const [first, ...rest] = settings.folded[list as "screens" | "fillings"];

		return {
			...settings,
			folded: FoldedSchema.parse({ ...settings.folded, [list]: [{ ...first, ...patch }, ...rest] }),
		};
	},
}));

const CORAL_PIECE_ITEMS = CORAL_PIECE_SETTINGS.map((setting) => ({
	item: "coral.pieces",
	id: "c1",
	setting,
	showing: (patch: object): TPatternSettings => ({
		...withSomeOfAll("coral"),
		coral: CoralSchema.parse({
			pieces: [
				{
					id: "c1",
					kind: "bar",
					size: 0.3,
					...patch,
				},
			],
		}),
	}),
}));

const FLUX_PART_ITEMS = FLUX_PART_SETTINGS.map((setting) => ({
	item: "flux.parts",
	id: "f1",
	setting,
	showing: (patch: object): TPatternSettings => {
		// Bend, Waves and the rest each show on some kinds only.
		const kind = ["turns"].includes(setting.path) ? "strings" : "sweep";

		return {
			...withSomeOfAll("flux"),
			flux: FluxSchema.parse({
				dealsParts: false,
				parts: [{ id: "f1", kind, endColorNumber: 3, ...patch }],
			}),
		};
	},
}));

const CARVED_PILLAR_ITEMS = CARVED_PILLAR_SETTINGS.map((setting) => ({
	item: "carved.pillars",
	id: "c1",
	setting,
	showing: (patch: object): TPatternSettings => ({
		...withSomeOfAll("carved"),
		carved: CarvedSchema.parse({
			dealsPillars: false,
			pillars: [{ id: "c1", kind: "square", size: 0.4, isInFront: true, ...patch }],
		}),
	}),
}));
const INK_TOUCH_ITEMS = INK_TOUCH_SETTINGS.map((setting) => ({
	setting,
	item: "marbling.touches",
	id: "t1",
	showing: (patch: object): TPatternSettings => ({
		...withSomeOfAll("marbling"),
		marbling: {
			...DEFAULT_PATTERN.marbling,
			touches: [
				InkTouchSchema.parse({
					id: "t1",
					// Only what's drawn along has a direction, and only what brings ink has rings.
					kind: { angle: "stroke", parts: "bloom", colorShift: "bloom" }[setting.path] ?? "swirl",
					x: 0.4,
					...patch,
				}),
			],
		},
	}),
}));

const MID_CENTURY_ITEMS = [
	...MID_CENTURY_PIECE_SETTINGS.map((setting) => ({
		setting,
		item: "midCentury.pieces",
		id: "p1",
	})),
	...MID_CENTURY_CUT_SETTINGS.map((setting) => ({ setting, item: "midCentury.cuts", id: "c1" })),
].map(({ setting, item, id }) => ({
	setting,
	item,
	id,
	showing: (patch: object): TPatternSettings => ({
		...withSomeOfAll("midCentury"),
		midCentury: MidCenturySchema.parse({
			dealsPieces: false,
			dealsCuts: false,
			pieces: [
				// Only some shapes have a bend.
				{ id: "p1", shape: "leaf", x: 0.4, size: 0.7, ...(id === "p1" && patch) },
				{ id: "p2", shape: "disc", x: 0.6, size: 0.6 },
			],
			cuts: [{ id: "c1", x: 0.45, ...(id === "c1" && patch) }],
		}),
	}),
}));

const FIGURE_CARD_ITEMS = FIGURE_CARD_SETTINGS.map((setting) => ({
	setting,
	item: "figures.cards",
	id: "c1",
	showing: (patch: object): TPatternSettings => ({
		...withSomeOfAll("figures"),
		figures: FiguresSchema.parse({
			dealsCards: false,
			cards: [{ id: "c1", figure: "rings", ...patch }],
		}),
	}),
}));

const READOUT_CARD_ITEMS = READOUT_CARD_SETTINGS.map((setting) => ({
	setting,
	item: "readouts.cards",
	id: "c1",
	showing: (patch: object): TPatternSettings => ({
		...withSomeOfAll("readouts"),
		readouts: ReadoutsSchema.parse({
			dealsCards: false,
			cards: [{ id: "c1", instrument: "sweep", ...patch }],
		}),
	}),
}));

const ASCII_SCENE_ITEMS = ASCII_SCENE_SETTINGS.map((setting) => ({
	setting,
	item: "ascii.scenes",
	id: "s1",
	showing: (patch: object): TPatternSettings => ({
		...withSomeOfAll("ascii"),
		flowShift: 0.1,
		ascii: AsciiSchema.parse({ dealsScenes: false, scenes: [{ id: "s1", ...patch }] }),
	}),
}));

const GLASS_ITEMS = GLASS_LIGHT_SETTINGS.map((setting) => ({
	setting,
	item: "glassLights.pieces",
	id: "b1",
	showing: (patch: object): TPatternSettings => ({
		...withSomeOfAll("glassLights"),
		flowShift: 0.1,
		glassLights: GlassLightsSchema.parse({
			dealsPieces: false,
			pieces: [{ id: "b1", ...(setting.path === "turn" && { shape: "heart" }), ...patch }],
		}),
	}),
}));

const ENGRAVED_ITEMS = (
	[
		["forms", FORM_SETTINGS],
		["lights", ENGRAVING_LIGHT_SETTINGS],
		["hatches", HATCH_SETTINGS],
		["folds", FOLD_SETTINGS],
	] as const
).flatMap(([list, settings]) =>
	settings.map((setting) => {
		const { path } = setting;
		// Only a chain has links, a cloud lies flat, a sky has rays, and cloth alone shows its folds.
		const id = { links: "b", flatness: "d", rayStrength: "a" }[path as string] ?? "b";
		const showing = (patch: object): TPatternSettings =>
			engraved(list === "folds" ? "drapery" : path === "rayStrength" ? "clouds" : "shells", {
				...(list === "folds" && { forms: [] }),
				[list]: CUT[list].map((one) => (one.id === id ? { ...one, ...patch } : one)),
			});

		return { setting, item: `engraving.${list}`, id, showing };
	}),
);

/** A Spectrogram of two sounds of one's own, the second with all there is to set, a line partway over it. */
const withSounds = (voice: object = {}, own: object = {}): TPatternSettings => ({
	...DEFAULT_PATTERN,
	kind: "spectrogram",
	size: 12,
	spectrogram: SpectrogramSchema.parse({
		dealsVoices: false,
		voices: [
			{ id: "v1", sound: "call", x: 0.25, y: 0.7, length: 0.3, curve: "song", bend: 0.5 },
			{
				id: "v2",
				x: 0.6,
				y: 0.75,
				length: 0.4,
				curve: "arch",
				bend: 0.8,
				breath: 0.4,
				echoes: 6,
				wobble: 0.3,
				repeats: 2,
				...voice,
			},
		],
		sweeps: [{ id: "s1", at: 0.4 }],
		...own,
	}),
});

/** The settings of each sound in a Spectrogram, set on the second: a sound that goes by them. */
const SOUND_ITEMS = VOICE_SETTINGS.map((setting) => {
	const sound = SPECTROGRAM_SOUNDS.find((one) => {
		const voice = withSounds({ sound: one }).spectrogram.voices[1];

		return !setting.isLeftOut?.(voice) && !setting.whyOff?.(voice);
	});
	const showing = (patch: object) => withSounds({ sound, ...patch });

	return { setting, item: "spectrogram.voices", id: "v2", showing };
});

const ENGRAVED_STYLES = ["spheres", "drapery", "shells", "knots", "rings", "clouds", "sea"];

const PLACED = [
	{ id: "p1", x: 0.3, y: 0.4, pull: 0.8 },
	{ id: "p2", x: 0.7, y: 0.6, pull: 0.4 },
];

const CONNECTIONS = [
	["straight", { fan: 0, pathCount: 1 }],
	["curved", { bend: -0.6, fan: 0.6, isInStep: true, pulseCount: 4 }],
	["wavy", { waveCount: 4.5, pulseSpeed: -2, sway: 0.5 }],
	["wandering", { bend: 0.9, pathCount: 40, pulseStrength: 0.2 }],
].map(([route, more]): [string, TPattern["heat"]] => [
	route as string,
	HeatSchema.parse({
		pathCount: 6,
		specks: [{ id: "s1", count: 60 }],
		points: PLACED,
		connections: [{ id: "c1", pointIds: ["p1", "p2"], route, ...(more as object) }],
	}),
]);

/** A Sashiko with two of everything there can be several of, no two alike. */
const SASHIKO_TWOS = SashikoSchema.parse({
	patchCount: 8,
	motifs: [
		{ id: "m1", motif: "waves", share: 0.8 },
		{ id: "m2", motif: "net", scale: 0.6, turn: 30 },
		{ id: "m3", motif: "rice", scale: 1.8 },
	],
	seams: [
		{ id: "s1", inset: 0.1, stitchScale: 1.5 },
		{ id: "s2", style: "whip", threadOffset: 1 },
	],
	hems: [
		{ id: "h1", rowCount: 1, threadOffset: 1 },
		{ id: "h2", rowCount: 2, inset: 0.4, spacing: 1.5, stitchScale: 0.7 },
	],
	mends: [
		{ id: "m1", count: 2, size: 0.4 },
		{ id: "m2", count: 9, size: 0.1, frayLength: 0.9 },
	],
	stripes: [
		{ id: "t1", share: 0.5, direction: "upright" },
		{ id: "t2", share: 0.5, direction: "across", spacing: 2, thickness: 0.6 },
	],
});

const PLANTINGS =
	PATTERN_KINDS.find(({ id }) => id === "botanical")?.variants?.map(({ value }) => value) ?? [];

const ROSE_WITH_ALL = {
	...plantNamed("rose", "s2", 1),
	berries: [{ id: "b1", share: 0.5 }],
	tendrils: [{ id: "t1", share: 0.4 }],
};

const withPlants = (species: object = {}, plant: object = {}): TPatternSettings => ({
	...withSomeOfAll("botanical"),
	botanical: BotanicalSchema.parse({
		species: [plantNamed("ivy", "s1"), { ...ROSE_WITH_ALL, ...species }],
		plants: [
			{ id: "p1", speciesId: "s1", x: 0.2, tipX: 0.3, tipY: 0.2, arch: -0.3 },
			{ id: "p2", speciesId: "s2", x: 0.7, tipX: 0.6, tipY: 0.3, sizeScale: 1.3, ...plant },
		],
		shadows: [{ id: "d1" }, { id: "d2", strength: 0.3, sizeScale: 2.5, fullness: 0.3 }],
	}),
});

const speciesPatch = (path: string, value: unknown) => {
	const [list, , part] = path.split(".") as [keyof typeof ROSE_WITH_ALL, string, string?];

	return {
		[list]: part
			? (ROSE_WITH_ALL[list] as object[]).map((one) => ({ ...one, [part]: value }))
			: value,
	};
};

const ownFarOf = ({ min, max, step, by = 1 }: Pick<IOwnNumber, "min" | "max" | "step" | "by">) =>
	(min + Math.round(((max - min) * 0.7) / step) * step) / by;

/** Ridgelines with these suns and moons over it, each one that's there from the start but for these. */
const underOrbs = (...orbs: object[]): TPatternSettings => {
	const settings = withSomeOfAll("ridgelines");
	const [first] = settings.ridgelines.orbs;

	return {
		...settings,
		ridgelines: {
			...settings.ridgelines,
			orbs: orbs.map((orb, i) => ({ ...first, id: `o${i + 1}`, ...orb })),
		},
	};
};

const withLandforms = (variant: string, ...landforms: object[]): TPatternSettings => {
	const settings = withSomeOfAll("ridgelines");

	return {
		...settings,
		variant,
		ridgelines: RidgelinesSchema.parse({
			...settings.ridgelines,
			landforms: landforms.map((one, i) => ({ id: `p${i + 1}`, isPlaced: true, ...one })),
		}),
	};
};

const LANDFORMS: [string, object[]][] = [
	["none", []],
	[
		"two peaks that meet",
		[
			{ x: 0.35, height: 0.7, width: 0.35 },
			{ x: 0.55, y: 0.6, height: 0.4, width: 0.25 },
		],
	],
	[
		"a valley at the foot of a peak",
		[
			{ x: 0.35, height: 0.6, width: 0.4 },
			{ x: 0.6, y: 0.65, height: -0.5, width: 0.3 },
		],
	],
	[
		"a crater with a valley in it",
		[
			{ shape: "crater", height: 0.5, width: 0.7 },
			{ height: -0.2, width: 0.2 },
		],
	],
];

/** One that shows a setting of its own: only lines and a fade are any different turned or filled. */
const orbShowing = (path: string, value?: unknown) => ({
	...((path === "angle" || path === "fillOpacity") && { style: "lines" }),
	...(value !== undefined && { [path]: value }),
});

const SKIES: [string, object[]][] = [
	["none", []],
	["a moon on a planet of its color", [{ size: 0.6 }, { size: 0.12, x: 0.55, y: 0.2 }]],
	[
		"a moon on a planet of another",
		[
			{ size: 0.6, tone: 0.2 },
			{ size: 0.12, x: 0.55, y: 0.2 },
		],
	],
	[
		"each style behind a ring",
		[
			{ size: 0.4, x: 0.3 },
			{ size: 0.4, x: 0.45, style: "fading" },
			{ size: 0.4, x: 0.6, style: "lines" },
			{ size: 0.4, x: 0.75, style: "ring" },
			{ size: 0.3, x: 0.52, style: "ring" },
		],
	],
	[
		"lines and a fade turned, behind another",
		[
			{ size: 0.5, x: 0.35, style: "lines", angle: 35 },
			{ size: 0.5, x: 0.65, style: "fading", angle: -110 },
			{ size: 0.2, tone: 0.3 },
		],
	],
	[
		"a row of one color, and lines set clear of what's behind",
		[
			{ size: 0.4, x: 0.3 },
			{ size: 0.3, x: 0.45, separation: 0.8 },
			{ size: 0.3, x: 0.6, separation: 0 },
			{ size: 0.2, x: 0.7, style: "lines", separation: 1 },
		],
	],
	[
		"seen through a fade, a ring and lines, each its own fill",
		[
			{ size: 0.4, x: 0.35, style: "fading" },
			{ size: 0.4, x: 0.4 },
			{ size: 0.3, x: 0.45, style: "ring", fillOpacity: 0.7 },
			{ size: 0.3, x: 0.5, style: "lines", fillOpacity: 0.3 },
			{ size: 0.3, x: 0.6, style: "fading", fillOpacity: 0 },
		],
	],
	[
		"two that light the slopes",
		[
			{ x: 0.15, tone: 0.5, slopeLight: 0.8, halo: 0.6 },
			{ x: 0.85, slopeLight: 0.6, shine: 1 },
		],
	],
];

const PICTURES: [string, IPatternPicture][] = [
	...PATTERN_KINDS.flatMap((kind) => {
		const base = { kind: kind.id, size: kind.picture.size * 2, count: kind.picture.count ?? 4 };
		const variants = kind.variants?.map((variant) => variant.value) ?? [""];
		const marks = kind.markShapes ?? ["mixed" as const];
		const colorings = kind.uses.includes("coloring") ? COLORINGS : (["gradient"] as const);
		const counts = kind.countRange ?? [3, 7];

		return [
			...[1, 4242].map((seed) => one(`${kind.id} seed ${seed}`, { ...base, seed })),
			...variants.flatMap((variant) =>
				colorings.map((coloring) =>
					one(`${kind.id} ${variant || "-"} ${coloring}`, { ...base, variant, coloring }),
				),
			),
			...marks.map((markShape) => one(`${kind.id} marks ${markShape}`, { ...base, markShape })),
			...GRADIENT_SHAPES.map((gradientShape) =>
				one(`${kind.id} gradient ${gradientShape}`, { ...base, gradientShape, angle: 30 }),
			),
			...LINE_STYLES.map((lineStyle) =>
				one(`${kind.id} lines ${lineStyle}`, { ...base, hasLines: true, lineWidth: 2, lineStyle }),
			),
			...colorings.map((coloring) =>
				one(`${kind.id} shares ${coloring}`, { ...base, coloring, colorShares: [3, 0.5, 1, 2] }),
			),
			one(`${kind.id} ends low`, {
				...base,
				stray: 0,
				height: 0.1,
				count: counts[0],
				cellGap: 0,
				twist: -1,
				center: [0.2, 0.7],
			}),
			one(`${kind.id} ends high`, {
				...base,
				stray: 1,
				height: 1,
				count: counts[1],
				cellGap: 0.3,
				twist: 1.5,
				angle: 135,
				shadeStrength: 2,
				colors: ["#101010", "#ff0000", "#00ff00", "#0000ff", "#ffffff", "#888888"],
			}),
		];
	}),
	// Every setting only one kind goes by, each at another value than it starts at.
	...PATTERN_KINDS.flatMap(({ id }) =>
		ownSettingsOf(id).flatMap((setting) => {
			const base = withSomeFor(id, setting.path);
			const values =
				setting.type === "number"
					? [ownFarOf(setting)]
					: setting.type === "choice"
						? setting.options.map((option) => option.value)
						: [setting.type === "color" ? "#3366cc" : true];

			return values.map((value) =>
				one(`${setting.path} ${value}`, { ...base, ...ownPatch(base, setting.path, value) }),
			);
		}),
	),
	...["trails", "arcs", "orbits", "streets"].flatMap((variant) =>
		[2, 5].map((count) =>
			one(`heatmap ${variant} placed of ${count}`, {
				...withSomeOfAll("heatmap"),
				variant,
				count,
				heat: { ...withSomeOfAll("heatmap").heat, points: PLACED },
			}),
		),
	),
	...CONNECTIONS.map(([name, heat]) =>
		one(`heatmap connection ${name}`, { ...withSomeOfAll("heatmap"), heat }),
	),
	...ORB_SETTINGS.flatMap((setting) =>
		(setting.type === "choice"
			? setting.options.map((option) => option.value)
			: setting.type === "number"
				? [ownFarOf(setting)]
				: []
		).map((value) =>
			one(
				`ridgelines.orbs ${setting.path} ${value}`,
				underOrbs(
					...(["separation", "fillOpacity"].includes(setting.path) ? [{ size: 0.4 }] : []),
					orbShowing(setting.path, value),
				),
			),
		),
	),
	...WARP_SETTINGS.flatMap((setting) =>
		(setting.type === "choice"
			? setting.options.map((option) => option.value)
			: setting.type === "number"
				? [ownFarOf(setting)]
				: []
		).map((value) =>
			one(`opArt.warps ${setting.path} ${value}`, withWarp({ [setting.path]: value })),
		),
	),
	...["lake", "alpine", "shore", "forest", "islands", "desert", "city"].flatMap((variant) =>
		[6.5, 12, 23].map((hour) =>
			one(`pixelLand ${variant} at ${hour}`, {
				...withPixelLand({ hour, dealsThings: true, things: [], falls: [], cloudDecks: [] }),
				variant,
			}),
		),
	),
	...PIXEL_THINGS.flatMap(({ thing, setting }) =>
		(setting.type === "choice"
			? setting.options.map((option) => option.value)
			: [
					setting.type === "number"
						? ownFarOf(setting)
						: setting.type === "color"
							? "#3366cc"
							: true,
				]
		).map((value) =>
			one(
				`pixelLand.things ${thing.id} ${setting.path} ${value}`,
				withPixelThing(thing, setting.path, value),
			),
		),
	),
	one("opArt.tunnels three", withTunnels),
	...[0, 0.4].map((twist) =>
		one(`opArt.tunnels two, twist ${twist}`, {
			...withTunnels,
			opArt: OpArtSchema.parse({
				tunnels: [
					{ id: "t1", x: 0.3, y: 0.4, twist },
					{ id: "t2", x: 0.7, y: 0.6, twist },
				],
				warps: [],
			}),
		}),
	),
	one("opArt.warps stripes", { ...withWarp({ kind: "roll", strength: -0.6 }), variant: "stripes" }),
	...["metropolis", "blocks", "oldTown"].flatMap((variant) =>
		[8, 12, 17, 19.6, 23].map((hour) =>
			one(`city ${variant} at ${hour}`, withCity({ hour }, { variant })),
		),
	),
	one("city of nothing but houses", {
		...withCity({ places: [], trees: [], traffic: [], lights: [], clouds: [], colorSets: [] }),
	}),
	...CITY_ITEMS.flatMap(({ name, list, item, setting }) =>
		(setting.type === "choice"
			? setting.options.map((option) => option.value)
			: setting.type === "number"
				? [ownFarOf(setting)]
				: []
		).map((value) =>
			one(
				`city.${name} ${setting.path} ${value}`,
				withCity({
					[list]: (CITY[list] as { id: string }[]).map((one) =>
						one.id === item.id ? { ...one, [setting.path]: value } : one,
					),
				}),
			),
		),
	),
	...LANDFORM_SETTINGS.flatMap((setting) =>
		(setting.type === "choice"
			? setting.options.map((option) => option.value)
			: setting.type === "number"
				? [ownFarOf(setting)]
				: []
		).map((value) =>
			one(
				`ridgelines.landforms ${setting.path} ${value}`,
				withLandforms("massif", {}, { x: 0.3, height: 0.3, width: 0.3, [setting.path]: value }),
			),
		),
	),
	...["massif", "range", "islands"].flatMap((variant) =>
		LANDFORMS.map(([name, landforms]) =>
			one(`ridgelines ${variant} land, ${name}`, withLandforms(variant, ...landforms)),
		),
	),
	...SKIES.map(([name, orbs]) => one(`ridgelines sky, ${name}`, underOrbs(...orbs))),
	...(["none", "flat"] as const).map((landFill) =>
		one(`ridgelines two peak colors, land filled with ${landFill}`, {
			...withSomeOfAll("ridgelines"),
			ridgelines: RidgelinesSchema.parse({
				landFill,
				colorsBy: "peaks",
				peakBands: [
					{ id: "b1", from: 0.3, tone: 0.4 },
					{ id: "b2", from: 0.7 },
				],
			}),
		}),
	),
	one("ridgelines two side lights", {
		...withSomeOfAll("ridgelines"),
		ridgelines: RidgelinesSchema.parse({
			landFill: "flat",
			lights: [
				{ id: "l1", strength: -0.7 },
				{ id: "l2", strength: 0.5, tint: 1, tone: 0 },
			],
		}),
	}),
	...(["waves", "range", "islands"] as const).flatMap((variant) =>
		(["none", "flat"] as const).map((landFill) =>
			one(`ridgelines ${variant} slab, land filled with ${landFill}`, {
				...withVariant(withSomeOfAll("ridgelines"), variant),
				size: 60,
				count: 14,
				ridgelines: RidgelinesSchema.parse({
					landFill,
					roomAbove: 0.2,
					roomBelow: 0.2,
					roomBeside: 0.2,
					backWidth: 0.6,
					rims: [
						{ id: "r1", drop: 0.1 },
						{ id: "r2", offset: 0.05, width: 0.6, tone: 0.4 },
					],
				}),
			}),
		),
	),
	...["sheet", "poster", "panels", "icons", "tape"].flatMap((variant) =>
		[2, 77].map((seed) =>
			one(`nuIndustrial ${variant} full ${seed}`, {
				...withSomeOfAll("nuIndustrial"),
				variant,
				seed,
			}),
		),
	),
	...["corner", "band", "crop", "split", "row", "block", "middle", "stripe"].map((composition) =>
		one(`nuIndustrial poster ${composition}`, {
			...withSomeOfAll("nuIndustrial"),
			variant: "poster",
			nuIndustrial: NuIndustrialSchema.parse({ composition, fullness: 1 }),
		}),
	),
	...["one", "patch", "motif", "line", "blend"].map((threadColoring, i) =>
		one(`sashiko colors ${threadColoring} turned`, {
			...withSomeOfAll("sashiko"),
			seed: i + 11,
			colorOffset: 0.35,
			colors: ["#22355c", "#f3ead7", "#9db6cf", "#c9553c"],
			sashiko: SashikoSchema.parse({
				threadColoring,
				patchCount: 8,
				mends: [{ id: "m1", count: 3 }],
				strandCount: 2,
			}),
		}),
	),
	...[4, 58].map((seed) =>
		one(`sashiko two of each ${seed}`, {
			...withSomeOfAll("sashiko"),
			seed,
			colors: ["#22355c", "#f3ead7", "#9db6cf", "#c9553c"],
			sashiko: SASHIKO_TWOS,
		}),
	),
	// Each style of Weave as its colors turn, and each order of colors both ways.
	...[
		"twill",
		"plain",
		"herringbone",
		"diamond",
		"satin",
		"basket",
		"cane",
		"hexagonal",
		"own",
	].map((variant) =>
		one(`weave ${variant} turned`, {
			...withSomeOfAll("weave"),
			variant,
			angle: 20,
			hasLines: true,
			colorOffset: 0.15,
		}),
	),
	...["herringbone", "cane"].map((variant) =>
		one(`weave ${variant} in stripes and areas`, {
			...withSomeOfAll("weave"),
			variant,
			angle: 20,
			weave: WOVEN,
		}),
	),
	...["twill", "cane", "hexagonal"].map((variant) =>
		one(`weave ${variant} in two finishes`, {
			...withSomeOfAll("weave"),
			variant,
			weave: WeaveSchema.parse({
				finishes: [
					{ id: "f1", fiberCount: 4, stray: 0.6 },
					{ id: "f2", strands: "both", share: 0.2, endRoundness: 1, widthShare: 0.6 },
				],
			}),
		}),
	),
	...["single", "turns", "tartan", "cabin", "mixed", "fade", "blend"].map((order) =>
		one(`weave ${order} split`, {
			...withSomeOfAll("weave"),
			colors: ["#101010", "#ff0000", "#00ff00", "#0000ff", "#ffffff"],
			weave: WeaveSchema.parse({ warpOrder: order, warpRun: 3, endRoundness: 0.5, fiberCount: 2 }),
		}),
	),
	...["folded", "wander", "switchback", "keys", "spiral"].flatMap((variant) => [
		...[2, 77].map((seed) =>
			one(`oneLine ${variant} plain ${seed}`, {
				kind: "oneLine",
				variant,
				size: 30,
				seed,
				colors: ["#0b0d12", "#ffb52e"],
			}),
		),
		one(`oneLine ${variant} with all`, { ...withSomeOfAll("oneLine"), variant }),
	]),
	one("oneLine lists of several", { ...withSomeOfAll("oneLine"), oneLine: SEVERAL }),
	...ENGRAVED_STYLES.flatMap((variant) => [
		one(`engraving ${variant} with all`, engraved(variant)),
		one(`engraving ${variant} pale`, {
			kind: "engraving",
			variant,
			size: 12,
			seed: 7,
			colors: ["#10151f", "#e9e2cf"],
		}),
	]),
	...SPECTROGRAM_SOUNDS.flatMap((sound) =>
		(["cells", "lines", "dots"] as const).flatMap((drawnAs, i) => [
			one(
				`spectrogram ${sound} as ${drawnAs}`,
				withSounds({ sound }, { drawnAs, laneCount: 1 + i }),
			),
			one(
				`spectrogram ${sound} round as ${drawnAs}`,
				withSounds({ sound }, { drawnAs, layout: "round" }),
			),
		]),
	),
	...(["forms", "lights", "hatches", "folds"] as const).map((list) =>
		one(`engraving without ${list}`, engraved("shells", { [list]: [] })),
	),
	...[
		...LINE_ITEMS,
		...LAND_ITEMS,
		...ENGRAVED_ITEMS,
		...SOUND_ITEMS,
		...SCREEN_ITEMS,
		...SPLIT_ITEMS,
		...LIGHT_ITEMS,
		...GLASS_ITEMS,
		...MID_CENTURY_ITEMS,
		...ASCII_SCENE_ITEMS,
		...READOUT_CARD_ITEMS,
		...FIGURE_CARD_ITEMS,
		...MAP_PIECE_ITEMS,
		...HOLE_ITEMS,
		...CORAL_PIECE_ITEMS,
		...FLUX_PART_ITEMS,
		...CARVED_PILLAR_ITEMS,
		...FOLDED_ITEMS,
		...WIREFRAME_ITEMS,
		...INK_TOUCH_ITEMS,
		...CIRCUIT_PART_ITEMS,
		...METRO_ITEMS,
		...TURING_PLACE_ITEMS,
	].flatMap(({ setting, item, showing }) =>
		(setting.type === "choice"
			? setting.options.map((option) => option.value)
			: setting.type === "number"
				? [ownFarOf(setting)]
				: []
		).map((value) => one(`${item} ${setting.path} ${value}`, showing({ [setting.path]: value }))),
	),
	...PART_SETTINGS.flatMap(({ list, setting }) =>
		(setting.type === "choice"
			? setting.options.map((option) => option.value)
			: setting.type === "number"
				? [ownFarOf(setting)]
				: [false, true]
		).map((value) =>
			one(`guilloche.${list} ${setting.path} ${value}`, withPart(list, { [setting.path]: value })),
		),
	),
	one("guilloche rings of its own", { ...withPart("rosettes", {}), guilloche: RINGED }),
	...GUILLOCHE_STYLES.flatMap((variant) =>
		[270, 480].map((width): [string, IPatternPicture] => {
			const [, picture] = one("", { kind: "guilloche", variant, size: 14, seed: width });

			return [`guilloche ${variant} ${width} wide`, { ...picture, width, height: 480 }];
		}),
	),
	...PLANT_NAMES.map((name) =>
		one(`botanical of ${name} alone`, {
			...withSomeOfAll("botanical"),
			botanical: BotanicalSchema.parse({ species: [plantNamed(name, "s1")] }),
		}),
	),
	...PLANTINGS.flatMap((variant, i) => [
		one(`botanical ${variant} with plants of its own`, { ...withPlants(), variant }),
		one(`botanical ${variant} half grown`, {
			...withPlants(),
			variant,
			seed: 77,
			botanical: {
				...withPlants().botanical,
				growth: 0.5,
				drawing: (["flat", "shaded", "line"] as const)[i % 3],
			},
		}),
	]),
	...SPECIES_SETTINGS.flatMap((setting) =>
		setting.type === "number"
			? [
					one(
						`botanical.species ${setting.path}`,
						withPlants(speciesPatch(setting.path, ownFarOf(setting))),
					),
				]
			: [],
	),
	...PLANT_SETTINGS.flatMap((setting) =>
		setting.type === "number"
			? [
					one(
						`botanical.plants ${setting.path}`,
						withPlants({}, { [setting.path]: ownFarOf(setting) }),
					),
				]
			: [],
	),
	...[1, 7, 99].map((seed): [string, IPatternPicture] => [
		`grid seed ${seed}`,
		{
			settings: DEFAULT_PATTERN,
			// The kinds there were before Petals, so these hold what older grids throw.
			grid: { ...DEFAULT_GRID, enabled: true, seed, kindsAsOf: 36 },
			width: 800,
			height: 600,
		},
	]),
	...[3, 1234, 777, 31337].map((seed): [string, IPatternPicture] => [
		`random seed ${seed}`,
		{
			settings: randomPattern(seed, undefined, 36),
			grid: DEFAULT_GRID,
			width: 640,
			height: 480,
		},
	]),
];

/**
 * Links made for version 1.
 * Each alone and as a grid's own tile.
 * They must draw the same however the generator changes.
 */
const VERSION_1_COLORS = ["#18062a", "#0c33aa", "#49ecec", "#a5f8ba"];
const VERSION_1_BASE = {
	colorShares: [],
	colors: VERSION_1_COLORS,
	size: 60,
	count: 9,
	seed: 5,
	lineWidth: 3,
};
const VERSION_1_LINKS: [string, object, string, string][] = [
	[
		"mapPlain",
		{ ...VERSION_1_BASE, kind: "contours", variant: "map" },
		"f6461f93b5275791",
		"6bc6af11c4cbd67b",
	],
	[
		"mapPlainColor",
		{ ...VERSION_1_BASE, kind: "contours", variant: "map", lineColor: "#ff0000" },
		"f6461f93b5275791",
		"6bc6af11c4cbd67b",
	],
	[
		"mapOutlined",
		{
			...VERSION_1_BASE,
			kind: "contours",
			variant: "map",
			hasLines: true,
			lineColor: "#ff0000",
			lineStyle: "dotted",
		},
		"ab3929202655e612",
		"d9f79c9da9710a73",
	],
	[
		"bandsOutlined",
		{ ...VERSION_1_BASE, kind: "contours", variant: "bands", hasLines: true },
		"d11e5726759de2af",
		"0730ed5ef99b2fc8",
	],
	[
		"bandsOutlinedColor",
		{ ...VERSION_1_BASE, kind: "contours", variant: "bands", hasLines: true, lineColor: "#00ff00" },
		"e63f0c76b85cee57",
		"0a92d999861cc105",
	],
	[
		"bandsPlain",
		{ ...VERSION_1_BASE, kind: "contours", variant: "bands", lineColor: "#00ff00" },
		"66e67ad5161e9edc",
		"d749b9863a983e5f",
	],
	[
		"linesColor",
		{ ...VERSION_1_BASE, kind: "contours", variant: "lines", lineColor: "#ff0000" },
		"a82ea1be5513bf21",
		"bb6072f2efa61a9b",
	],
	[
		"linesDefault",
		{ ...VERSION_1_BASE, kind: "contours", lineColor: "#ff0000" },
		"a82ea1be5513bf21",
		"bb6072f2efa61a9b",
	],
	[
		"truchetColor",
		{ ...VERSION_1_BASE, kind: "truchet", variant: "arcs", lineColor: "#ff0000" },
		"93c1ba2e04560bfa",
		"ad0c631e53eb05f6",
	],
	[
		"truchetHalvesColor",
		{
			...VERSION_1_BASE,
			kind: "truchet",
			variant: "triangles",
			hasLines: true,
			lineColor: "#ff0000",
		},
		"7a2d2040116a78f6",
		"62d75fd7b51d2292",
	],
	[
		"flowColor",
		{ ...VERSION_1_BASE, kind: "flow", variant: "tapered", lineColor: "#ff0000" },
		"cfbf6f6c84899886",
		"ffbc080823f0a9d4",
	],
	[
		"wavesLinesColor",
		{ ...VERSION_1_BASE, kind: "waves", variant: "lines", lineColor: "#ff0000" },
		"7c1d2e018a361d8a",
		"2d3672a8d5e999de",
	],
	[
		"wavesBandsOutlined",
		{ ...VERSION_1_BASE, kind: "waves", variant: "bands", hasLines: true, lineColor: "#ff0000" },
		"62aea92facef6bb5",
		"a9e4b5566f7f3f5b",
	],
	[
		"squaresLines",
		{ ...VERSION_1_BASE, kind: "squares", hasLines: true, lineColor: "#ff0000" },
		"02c0cd9d19245857",
		"f76b253d8eb9b754",
	],
];

/** Grids of version 2 links by their seeds, as they drew then: before Heat map and Dither. */
const VERSION_2_GRIDS: [number, string][] = [
	[1, "66acb78f74877561"],
	[7, "04a33284b496d2a7"],
	[99, "8f19f2e6ccf684d6"],
];

/** Grids of version 3 links, as they drew then: before Nu Industrial. */
const VERSION_3_GRIDS: [number, string][] = [
	[1, "54e289e464b48cd4"],
	[7, "24c4f3485f89b5c4"],
	[99, "9b7b2e042ef78ab5"],
];

/** Grids of version 4 links, as they drew then: before the kinds of version 5. */
const VERSION_4_GRIDS: [number, string][] = [
	[1, "a0076cf7cc9430de"],
	[7, "b3e029a50b91d699"],
	[99, "1934bd6f070845ea"],
	[123, "fd2b471c08365ee5"],
];

/** Grids of version 5 links, as they drew then: with Sashiko, before Ridgelines. */
const VERSION_5_GRIDS: [number, string][] = [
	[1, "da7cc8f1c2bfc442"],
	[7, "b3e029a50b91d699"],
	[99, "c52dc763a9fd2291"],
];

/** Grids of version 6 links, as they drew then: with Ridgelines, before Weave. */
const VERSION_6_GRIDS: [number, string][] = [
	[1, "79b071245167b59c"],
	[7, "25699ddf24a39b90"],
	[99, "d37d99fbcd2ac80e"],
];

/** Grids of version 7 links, as they drew then: with Weave, before One line. */
const VERSION_7_GRIDS: [number, string][] = [
	[1, "e445c22244117b1a"],
	[7, "9071ebfa0630bbe3"],
	[99, "099693835953d774"],
];

/** Grids of version 10 links, as they drew then: with Isometric city, before Pixel land. */
const VERSION_10_GRIDS: [number, string][] = [
	[1, "8e54f27baf79aa30"],
	[7, "4486c448940fa5f0"],
	[99, "f7c62bb5311e2aa4"],
];

/** Grids of version 11 links, as they drew then: before Guilloche. */
const VERSION_11_GRIDS: [number, string][] = [
	[1, "576f4a4a46bad00d"],
	[7, "cc39526100a0167c"],
	[99, "f7c62bb5311e2aa4"],
];

/** Grids of version 12 links, as they drew then: before Engraving. */
const VERSION_12_GRIDS: [number, string][] = [
	[1, "89ac0766b6b36e20"],
	[7, "f16cf61f39ab5e9d"],
	[99, "3e5277199471fe33"],
];

/** Grids of version 8 links, as they drew then: with One line, before Op art. */
const VERSION_8_GRIDS: [number, string][] = [
	[1, "9df68e7047a1a0f4"],
	[7, "54d6e49d49ba844b"],
	[99, "2f950b37089c1da7"],
];

/** Grids of version 9 links, as they drew then: with Op art, before Isometric city. */
const VERSION_9_GRIDS: [number, string][] = [
	[1, "c6a7737ad570b907"],
	[7, "54d6e49d49ba844b"],
	[99, "523f09963ea56830"],
];

/** Grids of version 13 links, as they drew then: with Engraving, before Botanical. */
const VERSION_13_GRIDS: [number, string][] = [
	[1, "acb6b2bbd05dc1a0"],
	[7, "f16cf61f39ab5e9d"],
	[99, "5650a15bf5fe9caa"],
];

/** Grids of version 14 links, as they drew then: the same kinds as version 13. */
const VERSION_14_GRIDS: [number, string][] = [
	[1, "acb6b2bbd05dc1a0"],
	[7, "f16cf61f39ab5e9d"],
	[99, "5650a15bf5fe9caa"],
];

/** Grids of version 15 links, as they drew then: with Botanical, before Spectrogram. */
const VERSION_15_GRIDS: [number, string][] = [
	[1, "b8298f3c5c11b511"],
	[7, "b2c32c0fcae4bc15"],
	[99, "d4f3c98411d6486d"],
];

/** Grids of version 16 links, as they drew then: with Spectrogram, before Scanlines. */
const VERSION_16_GRIDS: [number, string][] = [
	[1, "0facf279e925ffe9"],
	[7, "515742635ea00ca2"],
	[99, "d4b78a8e10fc6939"],
];

/** Grids of version 17 links, as they drew then: before Dither had marks larger than specks. */
const VERSION_17_GRIDS: [number, string][] = [
	[1, "86439c92950bfe68"],
	[7, "f15741ce7078ece4"],
	[99, "d4b78a8e10fc6939"],
];

/** Grids of version 18 links, as they drew then: before Growth. */
const VERSION_18_GRIDS: [number, string][] = [
	[1, "86439c92950bfe68"],
	[7, "f15741ce7078ece4"],
	[99, "d4b78a8e10fc6939"],
];

/** Grids of version 19 links, as they drew then: before Split color. */
const VERSION_19_GRIDS: [number, string][] = [
	[1, "2f259985f067acf9"],
	[7, "10ee13cf1b642157"],
	[99, "68bc85f3d5b32a83"],
];

/** Grids of version 20 links, as they drew then: before Light bars. */
const VERSION_20_GRIDS: [number, string][] = [
	[1, "27f5050f54fe67d8"],
	[7, "437d347acf68de18"],
	[99, "c39defbdfd86f117"],
];

/** Grids of version 21 links, as they drew then: before Glass lights. */
const VERSION_21_GRIDS: [number, string][] = [
	[1, "ed95751cd548a3da"],
	[7, "fadef87653bd2727"],
	[99, "7ed4f47872cc9613"],
];

/** Grids of version 37 links, as they drew then: before Metro. */
const VERSION_37_GRIDS: [number, string][] = [
	[1, "d259bccafae3d26c"],
	[7, "dd6db793a42ae3ac"],
	[99, "e9f3f460ac954243"],
];

/** Grids of version 34 links, as they drew then: before Marbling. */
const VERSION_34_GRIDS: [number, string][] = [
	[1, "469eff5af88f5784"],
	[7, "93b552664b563a89"],
	[99, "e9f3f460ac954243"],
];

/** Grids of version 33 links, as they drew then: before Wireframe. */
const VERSION_33_GRIDS: [number, string][] = [
	[1, "b273c80d5b1431f9"],
	[7, "1da12233472b3d46"],
	[99, "b4d5c01d2ffbb154"],
];

/** Grids of version 32 links, as they drew then: before Folded. */
const VERSION_32_GRIDS: [number, string][] = [
	[1, "755debb58f5ae12e"],
	[7, "1881c67509d33222"],
	[99, "5071bb181269baed"],
];

/** Grids of version 31 links, as they drew then: before Black hole. */
const VERSION_31_GRIDS: [number, string][] = [
	[1, "b949f18578784404"],
	[7, "0c02389636bd1187"],
	[99, "46b93740d1567366"],
];

/** Grids of version 30 links, as they drew then: before Carved. */
const VERSION_30_GRIDS: [number, string][] = [
	[1, "01169ea63eae1cad"],
	[7, "e87f565c1999f97c"],
	[99, "954bf17a2c8f621b"],
];

/** Grids of version 29 links, as they drew then: before Flux. */
const VERSION_29_GRIDS: [number, string][] = [
	[1, "30e110c933824307"],
	[7, "3750425c9bae5649"],
	[99, "6decd55f76bee82e"],
];

/** Grids of version 28 links, as they drew then: before Map. */
const VERSION_28_GRIDS: [number, string][] = [
	[1, "5152338682fee599"],
	[7, "f964ec59f3930582"],
	[99, "fa60a988631c3b41"],
];

/** Grids of version 27 links, as they drew then: before Coral. */
const VERSION_27_GRIDS: [number, string][] = [
	[1, "56bfbe0690062df4"],
	[7, "d6a81cbbd66c1ed2"],
	[99, "a0f0aa5cdd5cce98"],
];

/** Grids of version 26 links, as they drew then: before Circuit board. */
const VERSION_26_GRIDS: [number, string][] = [
	[1, "ac4c154472f5754f"],
	[7, "48f287fc02949847"],
	[99, "3caff6bc1eb7267f"],
];

/** Grids of version 25 links, as they drew then: before Turing. */
const VERSION_25_GRIDS: [number, string][] = [
	[1, "49eb45c263e5f1f5"],
	[7, "28f61a037027e1c4"],
	[99, "aa00f873877e0dba"],
];

/** Grids of version 24 links, as they drew then: before Figures. */
const VERSION_24_GRIDS: [number, string][] = [
	[1, "95d4bdb23c04d72a"],
	[7, "94c86a96d8091cc6"],
	[99, "b04073befa37caeb"],
];

/** Grids of version 23 links, as they drew then: before Readouts. */
const VERSION_23_GRIDS: [number, string][] = [
	[1, "a7685d0431c5a0d2"],
	[7, "561d33283563bf04"],
	[99, "ef7c20e4cb24dd21"],
];

/** Grids of version 22 links, as they drew then: before ASCII. */
const VERSION_22_GRIDS: [number, string][] = [
	[1, "2b2f65f2162cd261"],
	[7, "b8eee39ac47f62a9"],
	[99, "5643fd5cd8861746"],
];

/** Lands of version 13 links whose lines run in waves of other heights than they start with. */
const VERSION_13_WAVES: [string, object, string][] = [
	[
		"one low wave",
		{ waves: [{ id: "w1", height: 0.01, length: 1.28, turns: 3 }] },
		"339bfa12122d43d2",
	],
	[
		"two high waves",
		{
			waves: [
				{ id: "w1", height: 1 },
				{ id: "w2", height: 0.7, length: 0.4, turns: 48 },
			],
		},
		"d96cfa6a212154d5",
	],
	[
		"a wave, a flat one and a peak",
		{
			waves: [
				{ id: "w1", height: 0.2 },
				{ id: "w2", height: 0, length: 0.4 },
			],
			landforms: [{ id: "p1", height: 0.6 }],
		},
		"906fb961dc9af753",
	],
];

/** A version 1 link of a pattern, alone or as the first of a grid's two tiles, as opened now. */
const openedVersion1 = (pattern: object, isTile: boolean) => {
	const held = isTile
		? {
				v: 1,
				pattern: { kind: "squares" },
				grid: { enabled: true, columns: 2, rows: 1, ownTiles: { 0: pattern } },
			}
		: { v: 1, pattern };
	const link = Buffer.from(JSON.stringify({ ...held, width: 400, height: 300 })).toString(
		"base64url",
	);
	const fallback: IPatternPicture = {
		settings: DEFAULT_PATTERN,
		grid: DEFAULT_GRID,
		width: 400,
		height: 300,
	};
	const picture = patternFromLink(link, fallback);

	if (!picture) {
		throw new Error("the link didn't open");
	}

	return picture;
};

/** What moving links draw at a few moments of their loop, by their recipe in `MOVING`. */
const MOVING_FINGERPRINTS: Record<string, string> = {
	"setting wireframe.zoom at 0.85": "54221c5cbcc16bf1",
	"setting wireframe.zoom at 0.4": "f4369dec2c40de18",
	"setting wireframe.zoom at 0.15": "54221c5cbcc16bf1",
	"setting blackHole.holeScale at 0.85": "de2562aa3c728167",
	"setting blackHole.holeScale at 0.4": "e34032c728ff4387",
	"setting blackHole.holeScale at 0.15": "de2562aa3c728167",
	"setting folded.overrun at 0.85": "dac88a2226decb6f",
	"setting folded.overrun at 0.4": "a06ce6bbe6459e23",
	"setting folded.overrun at 0.15": "dac88a2226decb6f",
	"setting blackHole.angularity at 0.85": "f03f2fbe4b2dd6ca",
	"setting blackHole.angularity at 0.4": "2f594b422385bf28",
	"setting blackHole.angularity at 0.15": "f03f2fbe4b2dd6ca",
	"setting carved.angularity at 0.85": "d61435ef7def1e68",
	"setting carved.angularity at 0.4": "0df027495793723d",
	"setting carved.angularity at 0.15": "d61435ef7def1e68",
	"kind blackHole at 0.15": "f5934537d8017f36",
	"kind blackHole at 0.4": "3f2c4a6a1e2e95a4",
	"kind blackHole at 0.85": "f5934537d8017f36",
	"setting blackHole.bend at 0.15": "f30f9e59f530fe91",
	"setting blackHole.bend at 0.4": "ef30689937ae5dd0",
	"setting blackHole.bend at 0.85": "f30f9e59f530fe91",
	"setting blackHole.brightness at 0.15": "11946ce45b106731",
	"setting blackHole.brightness at 0.4": "eed331be450f8263",
	"setting blackHole.brightness at 0.85": "11946ce45b106731",
	"setting blackHole.contrast at 0.15": "0afc39112237b11c",
	"setting blackHole.contrast at 0.4": "024ff34e69f6c631",
	"setting blackHole.contrast at 0.85": "0afc39112237b11c",
	"setting blackHole.lopsided at 0.15": "306ea7df81506168",
	"setting blackHole.lopsided at 0.4": "17e1cfa023f66dda",
	"setting blackHole.lopsided at 0.85": "306ea7df81506168",
	"setting blackHole.ringStrength at 0.15": "02b0c24967f694c0",
	"setting blackHole.ringStrength at 0.4": "da97f792c2ffa91c",
	"setting blackHole.ringStrength at 0.85": "02b0c24967f694c0",
	"setting blackHole.haze at 0.15": "b27c7d199d1c222d",
	"setting blackHole.haze at 0.4": "55c8ca49e1bce6bc",
	"setting blackHole.haze at 0.85": "b27c7d199d1c222d",
	"setting blackHole.diskFade at 0.15": "88b9f16afc2be8cb",
	"setting blackHole.diskFade at 0.4": "949456338eef070a",
	"setting blackHole.diskFade at 0.85": "88b9f16afc2be8cb",
	"setting blackHole.thickness at 0.15": "26b9d7dca65abcfd",
	"setting blackHole.thickness at 0.4": "9b775e5fe192f06d",
	"setting blackHole.thickness at 0.85": "26b9d7dca65abcfd",
	"setting blackHole.ringContrast at 0.15": "f310d6afec58c63a",
	"setting blackHole.ringContrast at 0.4": "b84d56970dabe5a6",
	"setting blackHole.ringContrast at 0.85": "f310d6afec58c63a",
	"setting blackHole.streaks at 0.15": "086837d110267277",
	"setting blackHole.streaks at 0.4": "ae237f5bef134963",
	"setting blackHole.streaks at 0.85": "086837d110267277",
	"setting blackHole.streakLength at 0.15": "47aa97353531c100",
	"setting blackHole.streakLength at 0.4": "fd940be5401e0ae5",
	"setting blackHole.streakLength at 0.85": "47aa97353531c100",
	"setting blackHole.armStrength at 0.15": "a58479d47d048728",
	"setting blackHole.armStrength at 0.4": "e607e6bece992184",
	"setting blackHole.armStrength at 0.85": "a58479d47d048728",
	"setting blackHole.armWinding at 0.15": "d7af4327f65e3130",
	"setting blackHole.armWinding at 0.4": "eab7524ea7d2c49c",
	"setting blackHole.armWinding at 0.85": "d7af4327f65e3130",
	"setting blackHole.waveStrength at 0.15": "5c83f30db25947a2",
	"setting blackHole.waveStrength at 0.4": "e3d7f9c6fb098f8d",
	"setting blackHole.waveStrength at 0.85": "5c83f30db25947a2",
	"setting blackHole.skyStrength at 0.15": "ba91596e6d6a0b7c",
	"setting blackHole.skyStrength at 0.4": "ecc8d11e93726f98",
	"setting blackHole.skyStrength at 0.85": "ba91596e6d6a0b7c",
	"setting blackHole.skyScale at 0.15": "1146e88b77d294ba",
	"setting blackHole.skyScale at 0.4": "b4f9f2681ab16068",
	"setting blackHole.skyScale at 0.85": "1146e88b77d294ba",
	"setting blackHole.skyAngle at 0.15": "cc751bcd25e00d18",
	"setting blackHole.skyAngle at 0.4": "237b3ac187bd691a",
	"setting blackHole.skyAngle at 0.85": "cc751bcd25e00d18",
	"setting blackHole.dithering at 0.15": "5d03ec668376d16d",
	"setting blackHole.dithering at 0.4": "f018d0284a988f7c",
	"setting blackHole.dithering at 0.85": "5d03ec668376d16d",
	"setting blackHole.noise at 0.15": "6948983d2bcc1f9a",
	"setting blackHole.noise at 0.4": "42458227f44970ff",
	"setting blackHole.noise at 0.85": "6948983d2bcc1f9a",
	"setting blackHole.slip at 0.15": "20df816dea6ddfe2",
	"setting blackHole.slip at 0.4": "c281a8648f01fcf9",
	"setting blackHole.slip at 0.85": "20df816dea6ddfe2",
	"setting blackHole.lostRows at 0.15": "1c612f1bdefe8338",
	"setting blackHole.lostRows at 0.4": "71d8b472b25a61cb",
	"setting blackHole.lostRows at 0.85": "1c612f1bdefe8338",
	"setting blackHole.ghostStrength at 0.15": "0a57d5f75a04e198",
	"setting blackHole.ghostStrength at 0.4": "00702f8f25802d2a",
	"setting blackHole.ghostStrength at 0.85": "0a57d5f75a04e198",
	"setting blackHole.ghostShift at 0.15": "12ae4d4fcc8e2b7b",
	"setting blackHole.ghostShift at 0.4": "53223ab1bc7dc228",
	"setting blackHole.ghostShift at 0.85": "12ae4d4fcc8e2b7b",
	"setting blackHole.washed at 0.15": "dc036d2de96e4027",
	"setting blackHole.washed at 0.4": "4863ce3c1850ab68",
	"setting blackHole.washed at 0.85": "dc036d2de96e4027",
	"setting blackHole.holes size at 0.15": "f52fd14ea741942c",
	"setting blackHole.holes size at 0.4": "f3ffa0ee9c0a5064",
	"setting blackHole.holes size at 0.85": "f52fd14ea741942c",
	"setting blackHole.holes tilt at 0.15": "565bec6161a0f58e",
	"setting blackHole.holes tilt at 0.4": "45559ee89e76532b",
	"setting blackHole.holes tilt at 0.85": "565bec6161a0f58e",
	"setting blackHole.holes turn at 0.15": "f6cd8837bad17df7",
	"setting blackHole.holes turn at 0.4": "ad9aea4597fe34c9",
	"setting blackHole.holes turn at 0.85": "f6cd8837bad17df7",
	"setting blackHole.holes light at 0.15": "988ca6db31553046",
	"setting blackHole.holes light at 0.4": "cdc7e1afd4de3096",
	"setting blackHole.holes light at 0.85": "988ca6db31553046",
	"setting blackHole.holes inner at 0.15": "679da774ac6ff72f",
	"setting blackHole.holes inner at 0.4": "a05e769b0b88679f",
	"setting blackHole.holes inner at 0.85": "679da774ac6ff72f",
	"setting blackHole.holes outer at 0.15": "3f2393113828209d",
	"setting blackHole.holes outer at 0.4": "cce01958b3e30337",
	"setting blackHole.holes outer at 0.85": "3f2393113828209d",
	"setting blackHole.holes jetStrength at 0.15": "31856a2b2faf7306",
	"setting blackHole.holes jetStrength at 0.4": "aec64e29ea13e784",
	"setting blackHole.holes jetStrength at 0.85": "31856a2b2faf7306",
	"setting blackHole.holes jetLength at 0.15": "f8279f16306266ca",
	"setting blackHole.holes jetLength at 0.4": "61879c588c05ede7",
	"setting blackHole.holes jetLength at 0.85": "f8279f16306266ca",
	"setting blackHole.holes x at 0.15": "c1caa94848e207ec",
	"setting blackHole.holes x at 0.4": "0ad77027cd01641a",
	"setting blackHole.holes x at 0.85": "c1caa94848e207ec",
	"setting blackHole.holes y at 0.15": "e551609624bfe35d",
	"setting blackHole.holes y at 0.4": "9c438e6674e2202a",
	"setting blackHole.holes y at 0.85": "e551609624bfe35d",
	"setting folded.fillings thickness at 0.85": "edff64b5ec087d29",
	"setting folded.fillings thickness at 0.4": "388851e00adbcf04",
	"setting folded.fillings thickness at 0.15": "edff64b5ec087d29",
	"setting folded.fillings closeness at 0.85": "40de8fc65b7d6994",
	"setting folded.fillings closeness at 0.4": "83d6c21aa84c0851",
	"setting folded.fillings closeness at 0.15": "40de8fc65b7d6994",
	"setting folded.fillings share at 0.85": "edaa809ef95b92a4",
	"setting folded.fillings share at 0.4": "5bfc38a01a79b596",
	"setting folded.fillings share at 0.15": "edaa809ef95b92a4",
	"setting folded.screens y at 0.85": "94483b32cd2e3107",
	"setting folded.screens y at 0.4": "e6fe5cb20483ae33",
	"setting folded.screens y at 0.15": "94483b32cd2e3107",
	"setting folded.screens x at 0.85": "83d5ca366c6041d7",
	"setting folded.screens x at 0.4": "9ae79350f15e095b",
	"setting folded.screens x at 0.15": "83d5ca366c6041d7",
	"setting folded.screens climb at 0.85": "ce8cdc102de9c9cc",
	"setting folded.screens climb at 0.4": "85e56cdf4acbec1f",
	"setting folded.screens climb at 0.15": "ce8cdc102de9c9cc",
	"setting folded.screens turn at 0.85": "f8ea83a7ed6629c0",
	"setting folded.screens turn at 0.4": "5f9e5f56a6f3436b",
	"setting folded.screens turn at 0.15": "f8ea83a7ed6629c0",
	"setting folded.screens unevenness at 0.85": "693600d1dc710e21",
	"setting folded.screens unevenness at 0.4": "48dfda00eaa32191",
	"setting folded.screens unevenness at 0.15": "693600d1dc710e21",
	"setting folded.screens overlap at 0.85": "b35a4bee6a6220e7",
	"setting folded.screens overlap at 0.4": "e7b97321326207f7",
	"setting folded.screens overlap at 0.15": "b35a4bee6a6220e7",
	"setting folded.screens depth at 0.85": "a252555cec72a8f3",
	"setting folded.screens depth at 0.4": "fd6a6efc60b32f55",
	"setting folded.screens depth at 0.15": "a252555cec72a8f3",
	"setting folded.screens panelCount at 0.85": "739e3cc64a6daec3",
	"setting folded.screens panelCount at 0.4": "a19dae284abf54ec",
	"setting folded.screens panelCount at 0.15": "739e3cc64a6daec3",
	"setting folded.screens height at 0.85": "bf93e6f10c164a99",
	"setting folded.screens height at 0.4": "57c0b924a2e84489",
	"setting folded.screens height at 0.15": "bf93e6f10c164a99",
	"setting folded.screens width at 0.85": "a71352150762ed6f",
	"setting folded.screens width at 0.4": "eaa92056df2ac558",
	"setting folded.screens width at 0.15": "a71352150762ed6f",
	"setting folded.washed at 0.85": "7fde7e5569a6eacd",
	"setting folded.washed at 0.4": "d75874209a2603fb",
	"setting folded.washed at 0.15": "7fde7e5569a6eacd",
	"setting folded.misprint at 0.85": "6ff0f38d933a623a",
	"setting folded.misprint at 0.4": "389de95f52424f3f",
	"setting folded.misprint at 0.15": "6ff0f38d933a623a",
	"setting folded.taper at 0.85": "9413c3483310ddf7",
	"setting folded.taper at 0.4": "a59c0e2e6b8694d2",
	"setting folded.taper at 0.15": "9413c3483310ddf7",
	"setting folded.shake at 0.85": "72bd99e132b1d361",
	"setting folded.shake at 0.4": "371496d37bc26009",
	"setting folded.shake at 0.15": "72bd99e132b1d361",
	"setting folded.wear at 0.85": "568be4afb4ff8963",
	"setting folded.wear at 0.4": "34fb130d9aca2536",
	"setting folded.wear at 0.15": "568be4afb4ff8963",
	"setting folded.echoAngle at 0.85": "59c1cabd2cf8224d",
	"setting folded.echoAngle at 0.4": "a8b426a29b169350",
	"setting folded.echoAngle at 0.15": "59c1cabd2cf8224d",
	"setting folded.echoShift at 0.85": "ed3635c597fa1c04",
	"setting folded.echoShift at 0.4": "9234cbac7bc88560",
	"setting folded.echoShift at 0.15": "ed3635c597fa1c04",
	"setting folded.echoFold at 0.85": "4025eeb91d0db554",
	"setting folded.echoFold at 0.4": "525f516ed4e5eeaf",
	"setting folded.echoFold at 0.15": "4025eeb91d0db554",
	"setting folded.echoStrength at 0.85": "819280808d72988b",
	"setting folded.echoStrength at 0.4": "e38feea805b7632e",
	"setting folded.echoStrength at 0.15": "819280808d72988b",
	"setting folded.middleStrength at 0.85": "44d29a315a3d1db5",
	"setting folded.middleStrength at 0.4": "8e6bbaec88a096a9",
	"setting folded.middleStrength at 0.15": "44d29a315a3d1db5",
	"setting folded.fillWidth at 0.85": "13d7210894663b0d",
	"setting folded.fillWidth at 0.4": "3cd048abcb0c23d8",
	"setting folded.fillWidth at 0.15": "13d7210894663b0d",
	"setting folded.edgeWidth at 0.85": "7da08d21503a3873",
	"setting folded.edgeWidth at 0.4": "d2ca90d9fd311153",
	"setting folded.edgeWidth at 0.15": "7da08d21503a3873",
	"setting folded.tint at 0.85": "6b830e3f9174a465",
	"setting folded.tint at 0.4": "cb4be2c1b2869b4c",
	"setting folded.tint at 0.15": "6b830e3f9174a465",
	"setting folded.solidity at 0.85": "f71f5cd1ef63ad43",
	"setting folded.solidity at 0.4": "99db8a6b1b93836a",
	"setting folded.solidity at 0.15": "f71f5cd1ef63ad43",
	"setting folded.openReach at 0.85": "9403c85f871c78df",
	"setting folded.openReach at 0.4": "4bc8d6904818ff2a",
	"setting folded.openReach at 0.15": "9403c85f871c78df",
	"setting folded.perspective at 0.85": "ddca63b0ad8e2f98",
	"setting folded.perspective at 0.4": "e7d99760680dd342",
	"setting folded.perspective at 0.15": "ddca63b0ad8e2f98",
	"setting folded.above at 0.85": "0e8690dd18dd9c38",
	"setting folded.above at 0.4": "5234f41db3824b16",
	"setting folded.above at 0.15": "0e8690dd18dd9c38",
	"setting folded.folded at 0.85": "84b51a36a4b55d64",
	"setting folded.folded at 0.4": "b703abbb6e776ac5",
	"setting folded.folded at 0.15": "84b51a36a4b55d64",
	"kind folded at 0.85": "ff1425b4b64550f8",
	"kind folded at 0.4": "30e63b382dca0dfd",
	"kind folded at 0.15": "ff1425b4b64550f8",
	"setting wireframe.things y at 0.85": "e4f1cb2a27ece20f",
	"setting wireframe.things y at 0.4": "fc7e929c5b103b54",
	"setting wireframe.things y at 0.15": "e4f1cb2a27ece20f",
	"setting wireframe.things x at 0.85": "1615a5660a8d3b7a",
	"setting wireframe.things x at 0.4": "341728c3a2655887",
	"setting wireframe.things x at 0.15": "1615a5660a8d3b7a",
	"setting wireframe.things nearness at 0.85": "ee1c59e6842983cb",
	"setting wireframe.things nearness at 0.4": "5ce1567d1f1c16f4",
	"setting wireframe.things nearness at 0.15": "ee1c59e6842983cb",
	"setting wireframe.things roll at 0.85": "63947fada17887ce",
	"setting wireframe.things roll at 0.4": "c938c450e0f67078",
	"setting wireframe.things roll at 0.15": "63947fada17887ce",
	"setting wireframe.things turn at 0.85": "16351a221b5bb884",
	"setting wireframe.things turn at 0.4": "a6cf59d7d932c6b7",
	"setting wireframe.things turn at 0.15": "16351a221b5bb884",
	"setting wireframe.things tilt at 0.85": "db703806b9467db3",
	"setting wireframe.things tilt at 0.4": "788ec7d50dcb50ff",
	"setting wireframe.things tilt at 0.15": "db703806b9467db3",
	"setting wireframe.things twist at 0.85": "6c4a914513f85e11",
	"setting wireframe.things twist at 0.4": "ef6aa9cce26b0473",
	"setting wireframe.things twist at 0.15": "6c4a914513f85e11",
	"setting wireframe.things tallness at 0.85": "ae833d2729253ee7",
	"setting wireframe.things tallness at 0.4": "830dbcaed22287d0",
	"setting wireframe.things tallness at 0.15": "ae833d2729253ee7",
	"setting wireframe.things form at 0.85": "64e923e3739f5e14",
	"setting wireframe.things form at 0.4": "3bb843f163ea1690",
	"setting wireframe.things form at 0.15": "64e923e3739f5e14",
	"setting wireframe.things size at 0.85": "acf1186f79a6763d",
	"setting wireframe.things size at 0.4": "80b6c02f27f87dc2",
	"setting wireframe.things size at 0.15": "acf1186f79a6763d",
	"setting wireframe.washed at 0.85": "38fc0a9529d9d081",
	"setting wireframe.washed at 0.4": "f4ae6411bc37fdf1",
	"setting wireframe.washed at 0.15": "38fc0a9529d9d081",
	"setting wireframe.misprint at 0.85": "6fb10d739a11bc96",
	"setting wireframe.misprint at 0.4": "695df4a806aa526e",
	"setting wireframe.misprint at 0.15": "6fb10d739a11bc96",
	"setting wireframe.shake at 0.85": "bd6f33394e5396a5",
	"setting wireframe.shake at 0.4": "0b93b6c5dcad0776",
	"setting wireframe.shake at 0.15": "bd6f33394e5396a5",
	"setting wireframe.wear at 0.85": "a7d00acb8a3bc1ab",
	"setting wireframe.wear at 0.4": "23823c4accf3f0fb",
	"setting wireframe.wear at 0.15": "a7d00acb8a3bc1ab",
	"setting wireframe.echoAngle at 0.85": "23315cc3cd2d1fa2",
	"setting wireframe.echoAngle at 0.4": "b063c3ce90db801d",
	"setting wireframe.echoAngle at 0.15": "23315cc3cd2d1fa2",
	"setting wireframe.echoShift at 0.85": "01ead0706b30725e",
	"setting wireframe.echoShift at 0.4": "d6adae530a5a10aa",
	"setting wireframe.echoShift at 0.15": "01ead0706b30725e",
	"setting wireframe.echoTurn at 0.85": "b6856d50a98b1b69",
	"setting wireframe.echoTurn at 0.4": "5a4f676ac4da1437",
	"setting wireframe.echoTurn at 0.15": "b6856d50a98b1b69",
	"setting wireframe.echoStrength at 0.85": "c686fbe23e546c9f",
	"setting wireframe.echoStrength at 0.4": "c2205b611cd0aa07",
	"setting wireframe.echoStrength at 0.15": "c686fbe23e546c9f",
	"setting wireframe.burst at 0.85": "641a0fc9d6db2b89",
	"setting wireframe.burst at 0.4": "67b0c778a7498d08",
	"setting wireframe.burst at 0.15": "641a0fc9d6db2b89",
	"setting wireframe.roundness at 0.85": "fd152068e91c3b8e",
	"setting wireframe.roundness at 0.4": "918107fda45dc211",
	"setting wireframe.roundness at 0.15": "fd152068e91c3b8e",
	"setting wireframe.melt at 0.85": "68472eb4b14f843c",
	"setting wireframe.melt at 0.4": "d0ac1cf8d9e671a4",
	"setting wireframe.melt at 0.15": "68472eb4b14f843c",
	"setting wireframe.lightAngle at 0.85": "ef4386d1642fd8b8",
	"setting wireframe.lightAngle at 0.4": "bc34f5ad25cc0b84",
	"setting wireframe.lightAngle at 0.15": "ef4386d1642fd8b8",
	"setting wireframe.shade at 0.85": "f5a39238f1ee6daf",
	"setting wireframe.shade at 0.4": "16d74a255a2034df",
	"setting wireframe.shade at 0.15": "f5a39238f1ee6daf",
	"setting wireframe.thinning at 0.85": "ad3ef61793d53c01",
	"setting wireframe.thinning at 0.4": "465d510931c77689",
	"setting wireframe.thinning at 0.15": "ad3ef61793d53c01",
	"setting wireframe.fade at 0.85": "9c442b797f1ae890",
	"setting wireframe.fade at 0.4": "d6361532cbbeae2e",
	"setting wireframe.fade at 0.15": "9c442b797f1ae890",
	"setting wireframe.turn at 0.85": "a56c2ccc69e4a68d",
	"setting wireframe.turn at 0.4": "afa858937f3b6ef9",
	"setting wireframe.turn at 0.15": "a56c2ccc69e4a68d",
	"setting wireframe.tilt at 0.85": "ec1d52c4daaa2b71",
	"setting wireframe.tilt at 0.4": "9f3343095ce19a10",
	"setting wireframe.tilt at 0.15": "ec1d52c4daaa2b71",
	"setting wireframe.perspective at 0.85": "14cc75400d446e5f",
	"setting wireframe.perspective at 0.4": "450cd6b0d8310050",
	"setting wireframe.perspective at 0.15": "14cc75400d446e5f",
	"setting wireframe.loss at 0.85": "703919665367a999",
	"setting wireframe.loss at 0.4": "6cb6db00fb94166f",
	"setting wireframe.loss at 0.15": "703919665367a999",
	"setting wireframe.pointSize at 0.85": "19825874247287ee",
	"setting wireframe.pointSize at 0.4": "be0188aeb5139853",
	"setting wireframe.pointSize at 0.15": "19825874247287ee",
	"setting wireframe.behind at 0.85": "d341700b1a166aa6",
	"setting wireframe.behind at 0.4": "916434ba01edb6da",
	"setting wireframe.behind at 0.15": "d341700b1a166aa6",
	"setting wireframe.outlineWidth at 0.85": "5d6c303dd852c64f",
	"setting wireframe.outlineWidth at 0.4": "c4c3a7a7c8d6fe0a",
	"setting wireframe.outlineWidth at 0.15": "5d6c303dd852c64f",
	"setting wireframe.lineWidth at 0.85": "44fc2898fe8c00e1",
	"setting wireframe.lineWidth at 0.4": "6f464f93cf83bd30",
	"setting wireframe.lineWidth at 0.15": "44fc2898fe8c00e1",
	"kind wireframe at 0.85": "0fb2f0101ade41de",
	"kind wireframe at 0.4": "f1b76dc5e0baa76d",
	"kind wireframe at 0.15": "0fb2f0101ade41de",
	"setting marbling.touches y at 0.85": "397a1a024a3c5d3c",
	"setting marbling.touches y at 0.4": "380de5cad0290635",
	"setting marbling.touches y at 0.15": "397a1a024a3c5d3c",
	"setting marbling.touches x at 0.85": "9921c20b117a40aa",
	"setting marbling.touches x at 0.4": "9294e02e47e4b4b6",
	"setting marbling.touches x at 0.15": "9921c20b117a40aa",
	"setting marbling.touches unrest at 0.85": "19eda676fb32205b",
	"setting marbling.touches unrest at 0.4": "fc5e38a2ec6d7c51",
	"setting marbling.touches unrest at 0.15": "19eda676fb32205b",
	"setting marbling.touches angle at 0.85": "f9bcbeb51d0904d8",
	"setting marbling.touches angle at 0.4": "592005fe99e6bd55",
	"setting marbling.touches angle at 0.15": "f9bcbeb51d0904d8",
	"setting marbling.touches strength at 0.85": "f8f6225736951ecf",
	"setting marbling.touches strength at 0.4": "e70122463c33ecd0",
	"setting marbling.touches strength at 0.15": "f8f6225736951ecf",
	"setting marbling.touches size at 0.85": "769e2ab0c0930168",
	"setting marbling.touches size at 0.4": "d98a13c89bca9306",
	"setting marbling.touches size at 0.15": "769e2ab0c0930168",
	"setting marbling.grainStrength at 0.85": "4d1ffc63e42c20b3",
	"setting marbling.grainStrength at 0.4": "676d8f22081060e8",
	"setting marbling.grainStrength at 0.15": "4d1ffc63e42c20b3",
	"setting marbling.sliced at 0.85": "56d6a9e27e24ab21",
	"setting marbling.sliced at 0.4": "0a998877ed322064",
	"setting marbling.sliced at 0.15": "56d6a9e27e24ab21",
	"setting marbling.foldStrength at 0.85": "ea1865de92739235",
	"setting marbling.foldStrength at 0.4": "f039c14f46648ad6",
	"setting marbling.foldStrength at 0.15": "ea1865de92739235",
	"setting marbling.speckSpread at 0.85": "8f283523929f1636",
	"setting marbling.speckSpread at 0.4": "bf7cc2e2bf6ee47d",
	"setting marbling.speckSpread at 0.15": "8f283523929f1636",
	"setting marbling.speckSize at 0.85": "a2022b0510266e04",
	"setting marbling.speckSize at 0.4": "c5585c844bf1c185",
	"setting marbling.speckSize at 0.15": "a2022b0510266e04",
	"setting marbling.lightAngle at 0.85": "2a230e66b3e5d88c",
	"setting marbling.lightAngle at 0.4": "e2e80b84782bed86",
	"setting marbling.lightAngle at 0.15": "2a230e66b3e5d88c",
	"setting marbling.reliefWidth at 0.85": "0a6eb493f5be3c06",
	"setting marbling.reliefWidth at 0.4": "076a9a70067d5a6f",
	"setting marbling.reliefWidth at 0.15": "0a6eb493f5be3c06",
	"setting marbling.relief at 0.85": "530db34ca7d7c193",
	"setting marbling.relief at 0.4": "c2ae5a77f6bf7b82",
	"setting marbling.relief at 0.15": "530db34ca7d7c193",
	"setting marbling.rimWidth at 0.85": "190802ac67d05f2c",
	"setting marbling.rimWidth at 0.4": "736dac6365cc6cbb",
	"setting marbling.rimWidth at 0.15": "190802ac67d05f2c",
	"setting marbling.rimStrength at 0.85": "027cdbb0a93e47c6",
	"setting marbling.rimStrength at 0.4": "99aebb2b5d80c7ba",
	"setting marbling.rimStrength at 0.15": "027cdbb0a93e47c6",
	"setting marbling.patchSize at 0.85": "7b31e92fb6d5e4d4",
	"setting marbling.patchSize at 0.4": "3ac0b76e8b388dff",
	"setting marbling.patchSize at 0.15": "7b31e92fb6d5e4d4",
	"setting marbling.unevenness at 0.85": "26590b6966d4baf2",
	"setting marbling.unevenness at 0.4": "aca3e67f8562ab45",
	"setting marbling.unevenness at 0.15": "26590b6966d4baf2",
	"setting marbling.thinning at 0.85": "3b0855df752c5b22",
	"setting marbling.thinning at 0.4": "1e36c5609252813c",
	"setting marbling.thinning at 0.15": "3b0855df752c5b22",
	"setting marbling.bleed at 0.85": "7a789aa4662e9b93",
	"setting marbling.bleed at 0.4": "ba38779d329655fb",
	"setting marbling.bleed at 0.15": "7a789aa4662e9b93",
	"setting marbling.stirLength at 0.85": "30ce4346489dbf27",
	"setting marbling.stirLength at 0.4": "c1cd3dcbeecd58a0",
	"setting marbling.stirLength at 0.15": "30ce4346489dbf27",
	"setting marbling.stir at 0.85": "b3db2815dc068275",
	"setting marbling.stir at 0.4": "cbe025f4c72188c4",
	"setting marbling.stir at 0.15": "b3db2815dc068275",
	"setting marbling.strokeWidth at 0.85": "5fb3ecdb99f86f05",
	"setting marbling.strokeWidth at 0.4": "dc8370983afda55f",
	"setting marbling.strokeWidth at 0.15": "5fb3ecdb99f86f05",
	"setting marbling.swirlTurn at 0.85": "08e7a409a2029596",
	"setting marbling.swirlTurn at 0.4": "b77ecff40acd251b",
	"setting marbling.swirlTurn at 0.15": "08e7a409a2029596",
	"setting marbling.swirlSize at 0.85": "06a6c93373db6c64",
	"setting marbling.swirlSize at 0.4": "28bf145111c36ddf",
	"setting marbling.swirlSize at 0.15": "06a6c93373db6c64",
	"setting marbling.crossPull at 0.85": "1fcd1905b33da26e",
	"setting marbling.crossPull at 0.4": "86e715a79b5ba986",
	"setting marbling.crossPull at 0.15": "1fcd1905b33da26e",
	"setting marbling.combSway at 0.85": "6494cb49e4dd48ab",
	"setting marbling.combSway at 0.4": "2fe39713b62e880f",
	"setting marbling.combSway at 0.15": "6494cb49e4dd48ab",
	"setting marbling.grip at 0.85": "5b141da51959c536",
	"setting marbling.grip at 0.4": "7cf80fc7046c31f7",
	"setting marbling.grip at 0.15": "5b141da51959c536",
	"setting marbling.combGap at 0.85": "08125a6011a5ebfd",
	"setting marbling.combGap at 0.4": "09c4ffa73e7039ac",
	"setting marbling.combGap at 0.15": "08125a6011a5ebfd",
	"setting marbling.pull at 0.85": "7d1e6e5de6a0fad0",
	"setting marbling.pull at 0.4": "ddd6a598126e62b1",
	"setting marbling.pull at 0.15": "7d1e6e5de6a0fad0",
	"setting marbling.hollowShare at 0.85": "a04095c47be19779",
	"setting marbling.hollowShare at 0.4": "3e437b4c3bca8e6f",
	"setting marbling.hollowShare at 0.15": "a04095c47be19779",
	"setting marbling.bareShare at 0.85": "9fa7074317941088",
	"setting marbling.bareShare at 0.4": "26b7311843180d6c",
	"setting marbling.bareShare at 0.15": "9fa7074317941088",
	"setting marbling.dropVariation at 0.85": "8577dd43256e6197",
	"setting marbling.dropVariation at 0.4": "f99d24f51ee41d87",
	"setting marbling.dropVariation at 0.15": "8577dd43256e6197",
	"setting marbling.progress at 0.85": "a04095c47be19779",
	"setting marbling.progress at 0.4": "038520a8d60f408d",
	"setting marbling.progress at 0.15": "a04095c47be19779",
	"kind marbling at 0.85": "51aeaa89b34349cd",
	"kind marbling at 0.4": "08b88c0cc8e06fca",
	"kind marbling at 0.15": "51aeaa89b34349cd",
	"setting size at 0.15": "8aa169bd98dc58d2",
	"setting size at 0.4": "550a344efe858ade",
	"setting size at 0.85": "8aa169bd98dc58d2",
	"setting stray at 0.15": "07157db865d0f9c7",
	"setting stray at 0.4": "95693a820747b6ea",
	"setting stray at 0.85": "07157db865d0f9c7",
	"setting count at 0.15": "609ae6fb409378b4",
	"setting count at 0.4": "ea1afed35aa4701e",
	"setting count at 0.85": "609ae6fb409378b4",
	"setting height at 0.15": "1aa9f06069ab0dcd",
	"setting height at 0.4": "dabb5578cef9fbf7",
	"setting height at 0.85": "1aa9f06069ab0dcd",
	"setting angle at 0.15": "26174af44c9a699b",
	"setting angle at 0.4": "2640265ed1ed92ef",
	"setting angle at 0.85": "26174af44c9a699b",
	"setting twist at 0.15": "2d56225770a91ed0",
	"setting twist at 0.4": "6c417a96dcc242ed",
	"setting twist at 0.85": "2d56225770a91ed0",
	"setting cellGap at 0.15": "ad96ffb3d6a9d0c3",
	"setting cellGap at 0.4": "bf020e4535d31014",
	"setting cellGap at 0.85": "ad96ffb3d6a9d0c3",
	"setting shadeStrength at 0.15": "d24608eaee854ac5",
	"setting shadeStrength at 0.4": "f2085946b73a9c76",
	"setting shadeStrength at 0.85": "d24608eaee854ac5",
	"setting center at 0.15": "eecc029ebc4a14e3",
	"setting center at 0.4": "4edf0f33ab72f160",
	"setting center at 0.85": "eecc029ebc4a14e3",
	"setting crop.rotation at 0.15": "4716e26cd15e51fd",
	"setting crop.rotation at 0.4": "0b6e4fed26f26821",
	"setting crop.rotation at 0.85": "4716e26cd15e51fd",
	"setting crop.zoom at 0.15": "b385f9d263bd3a3d",
	"setting crop.zoom at 0.4": "f9f97864abfd2efc",
	"setting crop.zoom at 0.85": "b385f9d263bd3a3d",
	"setting crop.x at 0.15": "d96e0db6f41a11b6",
	"setting crop.x at 0.4": "d6683ff6e8640807",
	"setting crop.x at 0.85": "d96e0db6f41a11b6",
	"setting crop.y at 0.15": "362de5ad739a33f6",
	"setting crop.y at 0.4": "18806345615f1ee5",
	"setting crop.y at 0.85": "362de5ad739a33f6",
	"setting margin at 0.15": "91e807d1ecda612a",
	"setting margin at 0.4": "952c91a7a53c0fd2",
	"setting margin at 0.85": "91e807d1ecda612a",
	"setting marginPaint at 0.15": "618195b73b4eaa02",
	"setting marginPaint at 0.4": "a469b558394d001d",
	"setting marginPaint at 0.85": "618195b73b4eaa02",
	"setting lineWidth at 0.15": "f9cbc51d464a5f48",
	"setting lineWidth at 0.4": "3ae5813b09ee0bd0",
	"setting lineWidth at 0.85": "f9cbc51d464a5f48",
	"setting lineColor at 0.15": "cbe52d40bff3b993",
	"setting lineColor at 0.4": "faec8a7d0e7a3b53",
	"setting lineColor at 0.85": "cbe52d40bff3b993",
	"setting lineOpacity at 0.15": "4d8222bfd2e0f04f",
	"setting lineOpacity at 0.4": "0c86ed66ae6087cc",
	"setting lineOpacity at 0.85": "4d8222bfd2e0f04f",
	"setting lineGapScale at 0.15": "c12a030c5da406b3",
	"setting lineGapScale at 0.4": "844f00e525e07594",
	"setting lineGapScale at 0.85": "c12a030c5da406b3",
	"setting lineDashScale at 0.15": "c4e16a6344d6320b",
	"setting lineDashScale at 0.4": "057694e63f8833ad",
	"setting lineDashScale at 0.85": "c4e16a6344d6320b",
	"setting lineDashOffset at 0.15": "9f2979546c2e5aae",
	"setting lineDashOffset at 0.4": "4d563ab50e481ad1",
	"setting lineDashOffset at 0.85": "9f2979546c2e5aae",
	"setting heavyLineEvery at 0.15": "a12352ce1f458cca",
	"setting heavyLineEvery at 0.4": "d7300db43a7cfb54",
	"setting heavyLineEvery at 0.85": "a12352ce1f458cca",
	"setting colorOffset at 0.15": "37d5d90522aec9f4",
	"setting colorOffset at 0.4": "5e823db6957dfb64",
	"setting colorOffset at 0.85": "37d5d90522aec9f4",
	"setting fieldShift at 0.15": "30d9d599674dfb0e",
	"setting fieldShift at 0.4": "f0d03897d8c0742e",
	"setting fieldShift at 0.85": "30d9d599674dfb0e",
	"setting fieldShiftReach at 0.15": "7f5977ae7b69cae9",
	"setting fieldShiftReach at 0.4": "695c93f94a64c8cf",
	"setting fieldShiftReach at 0.85": "7f5977ae7b69cae9",
	"setting colors at 0.15": "b33b4a56c9159471",
	"setting colors at 0.4": "4b74ad8748403c43",
	"setting colors at 0.85": "b33b4a56c9159471",
	"ease linear at 0.15": "7440cd31ae3f6bd8",
	"ease linear at 0.4": "7e7badc102377ceb",
	"ease linear at 0.85": "7440cd31ae3f6bd8",
	"ease easeIn at 0.15": "2524475ebbfb5c07",
	"ease easeIn at 0.4": "02b6ffb63f12552f",
	"ease easeIn at 0.85": "fa55e9e55cfd0505",
	"ease easeOut at 0.15": "fa55e9e55cfd0505",
	"ease easeOut at 0.4": "84a368bbcd37ec88",
	"ease easeOut at 0.85": "2524475ebbfb5c07",
	"ease easeInOut at 0.15": "c01f916c99710fe0",
	"ease easeInOut at 0.4": "0452f4d12950a32d",
	"ease easeInOut at 0.85": "c01f916c99710fe0",
	"ease backOut at 0.15": "2c4cf0a796ac5dda",
	"ease backOut at 0.4": "0665e0358b5a95c0",
	"ease backOut at 0.85": "bd8ed05f8a465485",
	"ease elasticOut at 0.15": "c854d161d58af46b",
	"ease elasticOut at 0.4": "73855bfefb39104c",
	"ease elasticOut at 0.85": "13267598ff75b0af",
	"ease bounceOut at 0.15": "f1dfd4bb40deb31b",
	"ease bounceOut at 0.4": "677aceb899488147",
	"ease bounceOut at 0.85": "71da864d0a1a1107",
	"ease hold at 0.15": "6c3de49d39b2c717",
	"ease hold at 0.4": "6c3de49d39b2c717",
	"ease hold at 0.85": "f7f57b707fb26b79",
	"ease custom at 0.15": "05ab17c5e11b283b",
	"ease custom at 0.4": "0dc4a89b2f6a9435",
	"ease custom at 0.85": "34b256bf790074d2",
	"kind triangles at 0.15": "3784969647799009",
	"kind triangles at 0.4": "80717e8f8553ac67",
	"kind triangles at 0.85": "3784969647799009",
	"kind shards at 0.15": "c6e455fc5ce0a63a",
	"kind shards at 0.4": "f3c21d8863ad81e7",
	"kind shards at 0.85": "c6e455fc5ce0a63a",
	"kind splinters at 0.15": "b37abd97d3db84f6",
	"kind splinters at 0.4": "c26bae69a5d6a35a",
	"kind splinters at 0.85": "b37abd97d3db84f6",
	"kind cells at 0.15": "f3753c4f8f2dff0c",
	"kind cells at 0.4": "40f32744f64fee49",
	"kind cells at 0.85": "f3753c4f8f2dff0c",
	"kind squares at 0.15": "813b7b0f41f76408",
	"kind squares at 0.4": "7a67ef16a9369b90",
	"kind squares at 0.85": "813b7b0f41f76408",
	"kind hexagons at 0.15": "58ce0abf19177f1c",
	"kind hexagons at 0.4": "07f652677908743a",
	"kind hexagons at 0.85": "58ce0abf19177f1c",
	"kind cubes at 0.15": "4a29a79bbe6435f3",
	"kind cubes at 0.4": "da56da183660384e",
	"kind cubes at 0.85": "4a29a79bbe6435f3",
	"kind bricks at 0.15": "874f49a4f66b57b1",
	"kind bricks at 0.4": "517d2912800684d7",
	"kind bricks at 0.85": "874f49a4f66b57b1",
	"kind herringbone at 0.15": "5ddb71aa496dbef8",
	"kind herringbone at 0.4": "4f53a5bbd68316b5",
	"kind herringbone at 0.85": "5ddb71aa496dbef8",
	"kind chevrons at 0.15": "cb7b0fa2f391ec48",
	"kind chevrons at 0.4": "6dbe18aa166c5008",
	"kind chevrons at 0.85": "cb7b0fa2f391ec48",
	"kind quilt at 0.15": "8215057a409f8cec",
	"kind quilt at 0.4": "3c94deeb40755e56",
	"kind quilt at 0.85": "8215057a409f8cec",
	"kind penrose at 0.15": "ac48c580eec3d60c",
	"kind penrose at 0.4": "a0630a2defa7fd84",
	"kind penrose at 0.85": "ac48c580eec3d60c",
	"kind stripes at 0.15": "09f8b184c0f19881",
	"kind stripes at 0.4": "bc4731a4a5cb72e4",
	"kind stripes at 0.85": "09f8b184c0f19881",
	"kind rays at 0.15": "898f04eac9cb2d2b",
	"kind rays at 0.4": "cb6d816154356ab7",
	"kind rays at 0.85": "898f04eac9cb2d2b",
	"kind waves at 0.15": "01a05b3b8640979d",
	"kind waves at 0.4": "644820105e19d6b3",
	"kind waves at 0.85": "01a05b3b8640979d",
	"kind peaks at 0.15": "1cebf4cdd1f64707",
	"kind peaks at 0.4": "d63805ea9c941dea",
	"kind peaks at 0.85": "1cebf4cdd1f64707",
	"kind steps at 0.15": "83cf050553ae6d53",
	"kind steps at 0.4": "78ec26bd7a6f7041",
	"kind steps at 0.85": "83cf050553ae6d53",
	"kind rings at 0.15": "3eb12ae2cfe65d6e",
	"kind rings at 0.4": "4d4b836f2c2c40c6",
	"kind rings at 0.85": "3eb12ae2cfe65d6e",
	"kind plaid at 0.15": "163dfc34bd31be4a",
	"kind plaid at 0.4": "ed46df5a5a66b822",
	"kind plaid at 0.85": "163dfc34bd31be4a",
	"kind scales at 0.15": "aa2d6cd8bed8daa6",
	"kind scales at 0.4": "4f30d468b380c757",
	"kind scales at 0.85": "aa2d6cd8bed8daa6",
	"kind arches at 0.15": "d1dd1a038f7e0264",
	"kind arches at 0.4": "8cd33edcc49a805f",
	"kind arches at 0.85": "d1dd1a038f7e0264",
	"kind wash at 0.15": "2105396272aa44f8",
	"kind wash at 0.4": "20498a9d9c2c0c2b",
	"kind wash at 0.85": "2105396272aa44f8",
	"kind opArt at 0.15": "bea42272a2e7ca4a",
	"kind opArt at 0.4": "bd11943ef45792fc",
	"kind opArt at 0.85": "bea42272a2e7ca4a",
	"kind bubbles at 0.15": "c83fd870de997a30",
	"kind bubbles at 0.4": "eb7bd44ee162d46c",
	"kind bubbles at 0.85": "c83fd870de997a30",
	"kind dots at 0.15": "10994ca035ea4420",
	"kind dots at 0.4": "20001c21dc2d6757",
	"kind dots at 0.85": "10994ca035ea4420",
	"kind blobs at 0.15": "7628c476e58fbcaa",
	"kind blobs at 0.4": "2041d8fd41384a2b",
	"kind blobs at 0.85": "7628c476e58fbcaa",
	"kind confetti at 0.15": "1b594118b3490667",
	"kind confetti at 0.4": "fc68bc98183c5b9d",
	"kind confetti at 0.85": "1b594118b3490667",
	"kind contours at 0.15": "d37b9095271d6fde",
	"kind contours at 0.4": "0ef0b020b8ba7968",
	"kind contours at 0.85": "d37b9095271d6fde",
	"kind truchet at 0.15": "b53ab55bf6664a04",
	"kind truchet at 0.4": "6d370a635c11733e",
	"kind truchet at 0.85": "b53ab55bf6664a04",
	"kind flow at 0.15": "ffc1e10550ea143a",
	"kind flow at 0.4": "1d94d55cb4062359",
	"kind flow at 0.85": "ffc1e10550ea143a",
	"kind heatmap at 0.15": "76f048424c3cacc1",
	"kind heatmap at 0.4": "a22a59764ea9000e",
	"kind heatmap at 0.85": "76f048424c3cacc1",
	"kind ridgelines at 0.15": "27f4cbb39f164da4",
	"kind ridgelines at 0.4": "94659e3d5fe1e2de",
	"kind ridgelines at 0.85": "27f4cbb39f164da4",
	"kind dither at 0.15": "ebc2e1c0ed532002",
	"kind dither at 0.4": "42c55dbeee76acb3",
	"kind dither at 0.85": "ebc2e1c0ed532002",
	"kind nuIndustrial at 0.15": "e2d5111a527847ee",
	"kind nuIndustrial at 0.4": "325ac81a1438e27b",
	"kind nuIndustrial at 0.85": "e2d5111a527847ee",
	"kind botanical at 0.15": "69e738baf63a1890",
	"kind botanical at 0.4": "f603578df7f995cf",
	"kind botanical at 0.85": "69e738baf63a1890",
	"kind sashiko at 0.15": "bc1cde07c8da6ad1",
	"kind sashiko at 0.4": "8cedf14db2ff2f74",
	"kind sashiko at 0.85": "bc1cde07c8da6ad1",
	"kind isometricCity at 0.15": "cbd5d3cdd6ae7fc3",
	"kind isometricCity at 0.4": "70ee6c386b49a9ec",
	"kind isometricCity at 0.85": "cbd5d3cdd6ae7fc3",
	"kind weave at 0.15": "5764d861c3298a07",
	"kind weave at 0.4": "3b4a665435a6721e",
	"kind weave at 0.85": "5764d861c3298a07",
	"kind oneLine at 0.15": "c598dee8ba4cd982",
	"kind oneLine at 0.4": "4120f890895b7070",
	"kind oneLine at 0.85": "c598dee8ba4cd982",
	"kind guilloche at 0.15": "530569386aeca19a",
	"kind guilloche at 0.4": "ad9a7d69c3b536bc",
	"kind guilloche at 0.85": "530569386aeca19a",
	"kind engraving at 0.15": "e089ad0dc8a25d5a",
	"kind engraving at 0.4": "2217a2f690450422",
	"kind engraving at 0.85": "e089ad0dc8a25d5a",
	"setting flowShift at 0.15": "325833445c6a7750",
	"setting flowShift at 0.4": "5674921ff2251a1b",
	"setting flowShift at 0.85": "325833445c6a7750",
	"setting flowShift dither at 0.15": "ebc848d15bfa7bb1",
	"setting flowShift dither at 0.4": "9ad6fa555710be1c",
	"setting flowShift dither at 0.85": "ebc848d15bfa7bb1",
	"setting flowShift nuIndustrial sheet at 0.15": "40edf1edc18b739c",
	"setting flowShift nuIndustrial sheet at 0.4": "92d3871a07a5c8a8",
	"setting flowShift nuIndustrial sheet at 0.85": "40edf1edc18b739c",
	"setting flowShift nuIndustrial poster at 0.15": "070a27648c647535",
	"setting flowShift nuIndustrial poster at 0.4": "c3f8149c5bdad759",
	"setting flowShift nuIndustrial poster at 0.85": "070a27648c647535",
	"setting flowShift nuIndustrial panels at 0.15": "a06e8eefeb6ecf02",
	"setting flowShift nuIndustrial panels at 0.4": "4f03750bdf4cf608",
	"setting flowShift nuIndustrial panels at 0.85": "a06e8eefeb6ecf02",
	"setting flowShift nuIndustrial icons at 0.15": "dbb88b3fe06e0257",
	"setting flowShift nuIndustrial icons at 0.4": "63910ff4395603f8",
	"setting flowShift nuIndustrial icons at 0.85": "dbb88b3fe06e0257",
	"setting flowShift nuIndustrial tape at 0.15": "4882f896d99da0f4",
	"setting flowShift nuIndustrial tape at 0.4": "7e00d8095928962c",
	"setting flowShift nuIndustrial tape at 0.85": "4882f896d99da0f4",
	"setting flowShift ridgelines massif at 0.15": "511b157811284208",
	"setting flowShift ridgelines massif at 0.4": "db1bc14381c7e492",
	"setting flowShift ridgelines massif at 0.85": "511b157811284208",
	"setting flowShift ridgelines range at 0.15": "17ce1dab9f757ef0",
	"setting flowShift ridgelines range at 0.4": "e2f927f5f324d291",
	"setting flowShift ridgelines range at 0.85": "17ce1dab9f757ef0",
	"setting flowShift ridgelines islands at 0.15": "689b64f810e919e6",
	"setting flowShift ridgelines islands at 0.4": "ad294c994974c3a3",
	"setting flowShift ridgelines islands at 0.85": "689b64f810e919e6",
	"setting flowShift ridgelines dunes at 0.15": "fc336cdefec326a7",
	"setting flowShift ridgelines dunes at 0.4": "a59c2d491e6b0767",
	"setting flowShift ridgelines dunes at 0.85": "fc336cdefec326a7",
	"setting flowShift ridgelines crater at 0.15": "2d0acc185ad23376",
	"setting flowShift ridgelines crater at 0.4": "e67ee0f61fcc157c",
	"setting flowShift ridgelines crater at 0.85": "2d0acc185ad23376",
	"setting flowShift ridgelines valley at 0.15": "381ea8aee80be46a",
	"setting flowShift ridgelines valley at 0.4": "436092d1d876a9b3",
	"setting flowShift ridgelines valley at 0.85": "381ea8aee80be46a",
	"setting flowShift weave twill at 0.15": "250d86d809499580",
	"setting flowShift weave twill at 0.4": "64741d6320e8eaeb",
	"setting flowShift weave twill at 0.85": "250d86d809499580",
	"setting flowShift weave cane at 0.15": "29f41d610fb952bf",
	"setting flowShift weave cane at 0.4": "35d6ef96d193839e",
	"setting flowShift weave cane at 0.85": "29f41d610fb952bf",
	"setting flowShift weave hexagonal at 0.15": "fd2fb7aafe969751",
	"setting flowShift weave hexagonal at 0.4": "8aaacfba02c4c524",
	"setting flowShift weave hexagonal at 0.85": "fd2fb7aafe969751",
	"setting colorOffset weave at 0.15": "aeb51919ca6eb1cb",
	"setting colorOffset weave at 0.4": "efde4267e9b05371",
	"setting colorOffset weave at 0.85": "aeb51919ca6eb1cb",
	"setting flowShift oneLine folded at 0.15": "f7224c501df63f06",
	"setting flowShift oneLine folded at 0.4": "5566481a29346ddd",
	"setting flowShift oneLine folded at 0.85": "f7224c501df63f06",
	"setting flowShift oneLine switchback at 0.15": "10631279ca4dac0e",
	"setting flowShift oneLine switchback at 0.4": "1952afec40f3d759",
	"setting flowShift oneLine switchback at 0.85": "10631279ca4dac0e",
	"setting flowShift oneLine spiral at 0.15": "640411006a45cf1b",
	"setting flowShift oneLine spiral at 0.4": "f10c0b82ca6104b8",
	"setting flowShift oneLine spiral at 0.85": "640411006a45cf1b",
	"setting flowShift oneLine several at 0.15": "b6af30253a758846",
	"setting flowShift oneLine several at 0.4": "7d82abb8abf3cdd5",
	"setting flowShift oneLine several at 0.85": "b6af30253a758846",
	"setting colorOffset nuIndustrial at 0.15": "758523bf1988086d",
	"setting colorOffset nuIndustrial at 0.4": "524a31c3321448e9",
	"setting colorOffset nuIndustrial at 0.85": "758523bf1988086d",
	"setting flowShift sashiko at 0.15": "af8392050e051115",
	"setting flowShift sashiko at 0.4": "9f7049cb50345f00",
	"setting flowShift sashiko at 0.85": "af8392050e051115",
	"setting lineDashOffset sashiko at 0.15": "a99381b2c5af4378",
	"setting lineDashOffset sashiko at 0.4": "cf9e69915bb90e76",
	"setting lineDashOffset sashiko at 0.85": "a99381b2c5af4378",
	"setting colorOffset sashiko at 0.15": "48dfcbe66d6470a5",
	"setting colorOffset sashiko at 0.4": "3758022750308698",
	"setting colorOffset sashiko at 0.85": "48dfcbe66d6470a5",
	"setting of one in each of Sashiko's lists at 0.15": "5ec3003f29455235",
	"setting of one in each of Sashiko's lists at 0.4": "91fbb69ceb280dfd",
	"setting of one in each of Sashiko's lists at 0.85": "5ec3003f29455235",
	"setting opArt.overallStrength at 0.15": "51125675d74bda91",
	"setting opArt.overallStrength at 0.4": "89055aaa837e75f5",
	"setting opArt.overallStrength at 0.85": "51125675d74bda91",
	"setting opArt.inkShare at 0.15": "22c69950b9048c4d",
	"setting opArt.inkShare at 0.4": "573414a0e6f069b0",
	"setting opArt.inkShare at 0.85": "22c69950b9048c4d",
	"setting opArt.lights.*.strength at 0.15": "26915ccbf3a68fb0",
	"setting opArt.lights.*.strength at 0.4": "44bc0b404dd616d5",
	"setting opArt.lights.*.strength at 0.85": "26915ccbf3a68fb0",
	"setting opArt.lights.*.angle at 0.15": "b1440e378f56ca51",
	"setting opArt.lights.*.angle at 0.4": "0caec074878aae3f",
	"setting opArt.lights.*.angle at 0.85": "b1440e378f56ca51",
	"setting heat.pathCount at 0.15": "56a2514670256966",
	"setting heat.pathCount at 0.4": "f9687cfa2df6a76b",
	"setting heat.pathCount at 0.85": "56a2514670256966",
	"setting heat.bundling at 0.15": "62f28c47ab1e6a58",
	"setting heat.bundling at 0.4": "0fd46247097bfc08",
	"setting heat.bundling at 0.85": "62f28c47ab1e6a58",
	"setting heat.linger at 0.15": "d4245872cc403926",
	"setting heat.linger at 0.4": "1df950c6c4e0ba5a",
	"setting heat.linger at 0.85": "d4245872cc403926",
	"setting heat.strayShare at 0.15": "51a477422117159b",
	"setting heat.strayShare at 0.4": "4244594d606a6cf9",
	"setting heat.strayShare at 0.85": "51a477422117159b",
	"setting heat.swell at 0.15": "ffb9a85462cbf5c4",
	"setting heat.swell at 0.4": "c87f325b83189266",
	"setting heat.swell at 0.85": "ffb9a85462cbf5c4",
	"setting heat.pulseStrength at 0.15": "45887eec38fdefa5",
	"setting heat.pulseStrength at 0.4": "1aa8ebe9e5f4fe17",
	"setting heat.pulseStrength at 0.85": "45887eec38fdefa5",
	"setting heat.pulseCount at 0.15": "4eb97f8f6453dc8e",
	"setting heat.pulseCount at 0.4": "b2452671a87ad030",
	"setting heat.pulseCount at 0.85": "4eb97f8f6453dc8e",
	"setting heat.reach at 0.15": "c8d01b46e72ef962",
	"setting heat.reach at 0.4": "223b74fc9d7aea64",
	"setting heat.reach at 0.85": "c8d01b46e72ef962",
	"setting heat.exposure at 0.15": "a04238e4968b42ad",
	"setting heat.exposure at 0.4": "cca8a9ae6c897b7d",
	"setting heat.exposure at 0.85": "a04238e4968b42ad",
	"setting heat.contrast at 0.15": "b8552bc1abf68c1d",
	"setting heat.contrast at 0.4": "02ea5900e160cc73",
	"setting heat.contrast at 0.85": "b8552bc1abf68c1d",
	"setting heat.glowStrength at 0.15": "9742d9a2dcea6bf4",
	"setting heat.glowStrength at 0.4": "ee0c4175a884eb35",
	"setting heat.glowStrength at 0.85": "9742d9a2dcea6bf4",
	"setting heat.glowReach at 0.15": "2ad6c03546bbc0cd",
	"setting heat.glowReach at 0.4": "f6f0bb7264d28fc0",
	"setting heat.glowReach at 0.85": "2ad6c03546bbc0cd",
	"setting heat.grounds.*.strength at 0.15": "b2673e5b125ecd0d",
	"setting heat.grounds.*.strength at 0.4": "23ed78c712d74c23",
	"setting heat.grounds.*.strength at 0.85": "b2673e5b125ecd0d",
	"setting heat.grounds.*.steps at 0.15": "4aad2ad1b13be85b",
	"setting heat.grounds.*.steps at 0.4": "b1b60bfe974e5970",
	"setting heat.grounds.*.steps at 0.85": "4aad2ad1b13be85b",
	"setting heat.grounds.*.cellSize at 0.15": "1d5dde72561c3651",
	"setting heat.grounds.*.cellSize at 0.4": "204e505fbe3d4507",
	"setting heat.grounds.*.cellSize at 0.85": "1d5dde72561c3651",
	"setting heat.grounds.*.cellGap at 0.15": "6ed985432c07fe00",
	"setting heat.grounds.*.cellGap at 0.4": "8fbd9699c0776e1f",
	"setting heat.grounds.*.cellGap at 0.85": "6ed985432c07fe00",
	"setting heat.specks.*.count at 0.15": "443c350be88670e3",
	"setting heat.specks.*.count at 0.4": "e52651db65935192",
	"setting heat.specks.*.count at 0.85": "443c350be88670e3",
	"setting heat.specks.*.size at 0.15": "de031840fc611fab",
	"setting heat.specks.*.size at 0.4": "685c922e6dcb5465",
	"setting heat.specks.*.size at 0.85": "de031840fc611fab",
	"setting heat.specks.*.variation at 0.15": "4397c5a596139543",
	"setting heat.specks.*.variation at 0.4": "5bfc10aacc548b20",
	"setting heat.specks.*.variation at 0.85": "4397c5a596139543",
	"setting heat.specks.*.spread at 0.15": "35c8fc08f40bae78",
	"setting heat.specks.*.spread at 0.4": "e903b78c8136a766",
	"setting heat.specks.*.spread at 0.85": "35c8fc08f40bae78",
	"setting heat.specks.*.twinkle at 0.15": "2f9844bb8f4381bd",
	"setting heat.specks.*.twinkle at 0.4": "73d7cc4ace9f869d",
	"setting heat.specks.*.twinkle at 0.85": "2f9844bb8f4381bd",
	"setting ridgelines.spread at 0.15": "e240358ae0c9617f",
	"setting ridgelines.spread at 0.4": "bf7a12293044792c",
	"setting ridgelines.spread at 0.85": "e240358ae0c9617f",
	"setting ridgelines.landShift at 0.15": "ef2ec775887986c6",
	"setting ridgelines.landShift at 0.4": "49bd8532255db796",
	"setting ridgelines.landShift at 0.85": "ef2ec775887986c6",
	"setting ridgelines.likeness at 0.15": "978f7ac6dca744d5",
	"setting ridgelines.likeness at 0.4": "9ed6c616a88b34cb",
	"setting ridgelines.likeness at 0.85": "978f7ac6dca744d5",
	"setting ridgelines.sharpness at 0.15": "01e298dc2f6cdb8e",
	"setting ridgelines.sharpness at 0.4": "177bbb66cdcea90d",
	"setting ridgelines.sharpness at 0.85": "01e298dc2f6cdb8e",
	"setting ridgelines.winding at 0.15": "f8097d410550d794",
	"setting ridgelines.winding at 0.4": "7c0ebff0bce900c5",
	"setting ridgelines.winding at 0.85": "f8097d410550d794",
	"setting ridgelines.tremble at 0.15": "95283a9f8c16b72b",
	"setting ridgelines.tremble at 0.4": "7d771a6806f7a1b1",
	"setting ridgelines.tremble at 0.85": "95283a9f8c16b72b",
	"setting ridgelines.depth at 0.15": "623d8bfaa5b42b8b",
	"setting ridgelines.depth at 0.4": "cd371e0871b041fa",
	"setting ridgelines.depth at 0.85": "623d8bfaa5b42b8b",
	"setting ridgelines.horizonCurve at 0.15": "a65bbf0af43d260c",
	"setting ridgelines.horizonCurve at 0.4": "de1b1eed5f1792d6",
	"setting ridgelines.horizonCurve at 0.85": "a65bbf0af43d260c",
	"setting ridgelines.roomAbove at 0.15": "04960888811016bf",
	"setting ridgelines.roomAbove at 0.4": "95b518fd17a63b9f",
	"setting ridgelines.roomAbove at 0.85": "04960888811016bf",
	"setting ridgelines.roomBelow at 0.15": "505fc69e91340467",
	"setting ridgelines.roomBelow at 0.4": "637c22e3de2bce8d",
	"setting ridgelines.roomBelow at 0.85": "505fc69e91340467",
	"setting ridgelines.roomBeside at 0.15": "a31699630dd8650b",
	"setting ridgelines.roomBeside at 0.4": "f60e89466cf1aa3d",
	"setting ridgelines.roomBeside at 0.85": "a31699630dd8650b",
	"setting ridgelines.peakLine at 0.15": "fd3567b3bef18d8d",
	"setting ridgelines.peakLine at 0.4": "ff09323831c2d0b3",
	"setting ridgelines.peakLine at 0.85": "fd3567b3bef18d8d",
	"setting ridgelines.peakBands.*.from at 0.15": "182f062b96239186",
	"setting ridgelines.peakBands.*.from at 0.4": "ad18738db5baed1c",
	"setting ridgelines.peakBands.*.from at 0.85": "182f062b96239186",
	"setting ridgelines.peakBands.*.tone at 0.15": "269b2b2e05c49696",
	"setting ridgelines.peakBands.*.tone at 0.4": "f5d99594a42cff04",
	"setting ridgelines.peakBands.*.tone at 0.85": "269b2b2e05c49696",
	"setting ridgelines.lights.*.strength at 0.15": "97aeab67e3ea7516",
	"setting ridgelines.lights.*.strength at 0.4": "033dcacbe9191565",
	"setting ridgelines.lights.*.strength at 0.85": "97aeab67e3ea7516",
	"setting ridgelines.lights.*.tint at 0.15": "e7cbc9b5aea22135",
	"setting ridgelines.lights.*.tint at 0.4": "ab6d2da1c49ba717",
	"setting ridgelines.lights.*.tint at 0.85": "e7cbc9b5aea22135",
	"setting ridgelines.lights.*.tone at 0.15": "148fdbbab897ea8f",
	"setting ridgelines.lights.*.tone at 0.4": "c2e39cad04badc49",
	"setting ridgelines.lights.*.tone at 0.85": "148fdbbab897ea8f",
	"setting ridgelines.haze at 0.15": "0a546d2087e0b634",
	"setting ridgelines.haze at 0.4": "1b433999c9aa2e2f",
	"setting ridgelines.haze at 0.85": "0a546d2087e0b634",
	"setting ridgelines.skyLight at 0.15": "d69624be398bd250",
	"setting ridgelines.skyLight at 0.4": "d6a9c2ae35e74bdb",
	"setting ridgelines.skyLight at 0.85": "d69624be398bd250",
	"setting ridgelines.widthGrowth at 0.15": "396b7e9329ab01cd",
	"setting ridgelines.widthGrowth at 0.4": "0fa7a346f79d47ba",
	"setting ridgelines.widthGrowth at 0.85": "396b7e9329ab01cd",
	"setting ridgelines.crossLineCount at 0.15": "785ec8b133a84ea2",
	"setting ridgelines.crossLineCount at 0.4": "de3ec9291832a37d",
	"setting ridgelines.crossLineCount at 0.85": "785ec8b133a84ea2",
	"setting ridgelines.glowStrength at 0.15": "131e59bbeb8dd949",
	"setting ridgelines.glowStrength at 0.4": "b0848b7a873e640e",
	"setting ridgelines.glowStrength at 0.85": "131e59bbeb8dd949",
	"setting ridgelines.glowReach at 0.15": "b1a229d0ce9bbf54",
	"setting ridgelines.glowReach at 0.4": "9e52b55ae17a2ad4",
	"setting ridgelines.glowReach at 0.85": "b1a229d0ce9bbf54",
	"setting dither.strength at 0.15": "7afe266d9329c292",
	"setting dither.strength at 0.4": "9f5132dda6bf5eee",
	"setting dither.strength at 0.85": "7afe266d9329c292",
	"setting dither.shrink at 0.15": "05e7e449d41bc093",
	"setting dither.shrink at 0.4": "217a1e3343ff109c",
	"setting dither.shrink at 0.85": "05e7e449d41bc093",
	"setting dither.glitch at 0.15": "f249e05593e2ded0",
	"setting dither.glitch at 0.4": "c386fcbb701e8cb1",
	"setting dither.glitch at 0.85": "f249e05593e2ded0",
	"setting dither.scale at 0.15": "4ea86f4841c117b9",
	"setting dither.scale at 0.4": "23524ce1a25bed3b",
	"setting dither.scale at 0.85": "4ea86f4841c117b9",
	"setting dither.brightness at 0.15": "c758e15160489004",
	"setting dither.brightness at 0.4": "c0fa2f7d2fd6ee77",
	"setting dither.brightness at 0.85": "c758e15160489004",
	"setting dither.contrast at 0.15": "834dcde9c4d4b199",
	"setting dither.contrast at 0.4": "3775e52cf8eeae01",
	"setting dither.contrast at 0.85": "834dcde9c4d4b199",
	"setting dither.warp at 0.15": "8facd1d800da6e78",
	"setting dither.warp at 0.4": "6b6f127398e4c058",
	"setting dither.warp at 0.85": "8facd1d800da6e78",
	"setting dither.edgeFade at 0.15": "da8a82cc69fc5156",
	"setting dither.edgeFade at 0.4": "72af5e7fccb2d3f3",
	"setting dither.edgeFade at 0.85": "da8a82cc69fc5156",
	"setting dither.glowStrength at 0.15": "a2613a0878a68bec",
	"setting dither.glowStrength at 0.4": "f7c3f5d055bff5fc",
	"setting dither.glowStrength at 0.85": "a2613a0878a68bec",
	"setting dither.glowReach at 0.15": "9b7e46fd0d6669a1",
	"setting dither.glowReach at 0.4": "048d7b43d31de828",
	"setting dither.glowReach at 0.85": "9b7e46fd0d6669a1",
	"setting truchet.swell at 0.15": "6aec20a7494fb1f6",
	"setting truchet.swell at 0.4": "501139602ea66fcf",
	"setting truchet.swell at 0.85": "6aec20a7494fb1f6",
	"setting truchet.swellScale at 0.15": "05792c3fd56d99bf",
	"setting truchet.swellScale at 0.4": "123541bd68d9b152",
	"setting truchet.swellScale at 0.85": "05792c3fd56d99bf",
	"setting nuIndustrial.fullness at 0.15": "05c4ea95959ab152",
	"setting nuIndustrial.fullness at 0.4": "589efd9a96573274",
	"setting nuIndustrial.fullness at 0.85": "05c4ea95959ab152",
	"setting nuIndustrial.markKinds at 0.15": "05c4ea95959ab152",
	"setting nuIndustrial.markKinds at 0.4": "30317ee23c614cc9",
	"setting nuIndustrial.markKinds at 0.85": "05c4ea95959ab152",
	"setting nuIndustrial.accentShare at 0.15": "05c4ea95959ab152",
	"setting nuIndustrial.accentShare at 0.4": "89d8dff84cd7ae64",
	"setting nuIndustrial.accentShare at 0.85": "05c4ea95959ab152",
	"setting nuIndustrial.finePrint at 0.15": "fb06ca3eabf49583",
	"setting nuIndustrial.finePrint at 0.4": "f054b047ff891da8",
	"setting nuIndustrial.finePrint at 0.85": "fb06ca3eabf49583",
	"setting nuIndustrial.cornerSize at 0.15": "0b8222c538438f75",
	"setting nuIndustrial.cornerSize at 0.4": "1eb4a1eb6d3ab2ca",
	"setting nuIndustrial.cornerSize at 0.85": "0b8222c538438f75",
	"setting nuIndustrial.iconShare at 0.15": "05c4ea95959ab152",
	"setting nuIndustrial.iconShare at 0.4": "81a7a7aca1f4ae8e",
	"setting nuIndustrial.iconShare at 0.85": "05c4ea95959ab152",
	"setting nuIndustrial.codeShare at 0.15": "3663a0c5f5c157db",
	"setting nuIndustrial.codeShare at 0.4": "656ea8980b1216db",
	"setting nuIndustrial.codeShare at 0.85": "3663a0c5f5c157db",
	"setting nuIndustrial.gaugeShare at 0.15": "b7ef3411f293ee80",
	"setting nuIndustrial.gaugeShare at 0.4": "f0145cbb34bb8c19",
	"setting nuIndustrial.gaugeShare at 0.85": "b7ef3411f293ee80",
	"setting nuIndustrial.textureShare at 0.15": "05c4ea95959ab152",
	"setting nuIndustrial.textureShare at 0.4": "eacf0dbdff7dcc6b",
	"setting nuIndustrial.textureShare at 0.85": "05c4ea95959ab152",
	"setting nuIndustrial.letteringShare at 0.15": "05c4ea95959ab152",
	"setting nuIndustrial.letteringShare at 0.4": "a4eaca3b0aa67d5f",
	"setting nuIndustrial.letteringShare at 0.85": "05c4ea95959ab152",
	"setting nuIndustrial.heroes.*.take at 0.15": "cd9700b3ce84477b",
	"setting nuIndustrial.heroes.*.take at 0.4": "26ef89503740b27e",
	"setting nuIndustrial.heroes.*.take at 0.85": "cd9700b3ce84477b",
	"setting nuIndustrial.heroes.*.size at 0.15": "c8eaca6b8413c818",
	"setting nuIndustrial.heroes.*.size at 0.4": "7d88c313820634ab",
	"setting nuIndustrial.heroes.*.size at 0.85": "c8eaca6b8413c818",
	"setting nuIndustrial.heroes.*.x at 0.15": "c6ef1176cef0749d",
	"setting nuIndustrial.heroes.*.x at 0.4": "0312b7da4abd95d0",
	"setting nuIndustrial.heroes.*.x at 0.85": "c6ef1176cef0749d",
	"setting nuIndustrial.heroes.*.y at 0.15": "ebd2db39d2826047",
	"setting nuIndustrial.heroes.*.y at 0.4": "509ab29b23245b18",
	"setting nuIndustrial.heroes.*.y at 0.85": "ebd2db39d2826047",
	"setting nuIndustrial.heroes.*.turn at 0.15": "083e1fe2a35cc867",
	"setting nuIndustrial.heroes.*.turn at 0.4": "26e2115297502cfb",
	"setting nuIndustrial.heroes.*.turn at 0.85": "083e1fe2a35cc867",
	"setting nuIndustrial.heroes.*.grooveDepth at 0.15": "5d8146caf1003d61",
	"setting nuIndustrial.heroes.*.grooveDepth at 0.4": "a4f6fe7ab92b9615",
	"setting nuIndustrial.heroes.*.grooveDepth at 0.85": "5d8146caf1003d61",
	"setting nuIndustrial.grids.*.step at 0.15": "0c38fe5e45489aea",
	"setting nuIndustrial.grids.*.step at 0.4": "a332e7c72fd8d0e2",
	"setting nuIndustrial.grids.*.step at 0.85": "0c38fe5e45489aea",
	"setting nuIndustrial.grids.*.size at 0.15": "3ff5adfc773ee48e",
	"setting nuIndustrial.grids.*.size at 0.4": "709990db001f5f1a",
	"setting nuIndustrial.grids.*.size at 0.85": "3ff5adfc773ee48e",
	"setting nuIndustrial.grids.*.strength at 0.15": "301417446e70c720",
	"setting nuIndustrial.grids.*.strength at 0.4": "c6b2000fd9412c8f",
	"setting nuIndustrial.grids.*.strength at 0.85": "301417446e70c720",
	"setting botanical.growth at 0.15": "bc0d12a79fc55050",
	"setting botanical.growth at 0.4": "0252586668a4c1a0",
	"setting botanical.growth at 0.85": "bc0d12a79fc55050",
	"setting botanical.breeze at 0.15": "d2c72337871bec3c",
	"setting botanical.breeze at 0.4": "bb37423b9b605ba6",
	"setting botanical.breeze at 0.85": "d2c72337871bec3c",
	"setting botanical.detail at 0.15": "f51c63875c073540",
	"setting botanical.detail at 0.4": "e354fb132d06bfbb",
	"setting botanical.detail at 0.85": "f51c63875c073540",
	"setting botanical.shadows.*.strength at 0.15": "46210c4a0be54fe6",
	"setting botanical.shadows.*.strength at 0.4": "4cbecf1beda0400f",
	"setting botanical.shadows.*.strength at 0.85": "46210c4a0be54fe6",
	"setting sashiko.stitchLength at 0.15": "ab17a50a23f55481",
	"setting sashiko.stitchLength at 0.4": "ac49a739d85d02a4",
	"setting sashiko.stitchLength at 0.85": "ab17a50a23f55481",
	"setting sashiko.stitchGap at 0.15": "ddca4f308517df72",
	"setting sashiko.stitchGap at 0.4": "07eb17c89ba95119",
	"setting sashiko.stitchGap at 0.85": "ddca4f308517df72",
	"setting sashiko.meetingGap at 0.15": "f92fa03af8507fb7",
	"setting sashiko.meetingGap at 0.4": "962e44246a5a517d",
	"setting sashiko.meetingGap at 0.85": "f92fa03af8507fb7",
	"setting sashiko.strandCount at 0.15": "9b3f577bcf6f9a15",
	"setting sashiko.strandCount at 0.4": "a806106eccff3c15",
	"setting sashiko.strandCount at 0.85": "9b3f577bcf6f9a15",
	"setting sashiko.lengthVariation at 0.15": "3fd27529768d65bb",
	"setting sashiko.lengthVariation at 0.4": "ac87c9a5f9d550d7",
	"setting sashiko.lengthVariation at 0.85": "3fd27529768d65bb",
	"setting sashiko.wobble at 0.15": "00367a5306b235b8",
	"setting sashiko.wobble at 0.4": "11ed81334b7d71ea",
	"setting sashiko.wobble at 0.85": "00367a5306b235b8",
	"setting sashiko.slack at 0.15": "910f5b0c02ec1266",
	"setting sashiko.slack at 0.4": "68c54b33a30322ad",
	"setting sashiko.slack at 0.85": "910f5b0c02ec1266",
	"setting sashiko.relief at 0.15": "f2039f69e390f07c",
	"setting sashiko.relief at 0.4": "87693bca495669c2",
	"setting sashiko.relief at 0.85": "f2039f69e390f07c",
	"setting sashiko.hems.*.rowCount at 0.15": "9b3f577bcf6f9a15",
	"setting sashiko.hems.*.rowCount at 0.4": "7e6dd84e62c79e19",
	"setting sashiko.hems.*.rowCount at 0.85": "9b3f577bcf6f9a15",
	"setting sashiko.hems.*.inset at 0.15": "b114f5b52d85e087",
	"setting sashiko.hems.*.inset at 0.4": "084f8b8638896461",
	"setting sashiko.hems.*.inset at 0.85": "b114f5b52d85e087",
	"setting sashiko.hems.*.spacing at 0.15": "2585074e5b18f8f2",
	"setting sashiko.hems.*.spacing at 0.4": "a1fc05bb5c8564d2",
	"setting sashiko.hems.*.spacing at 0.85": "2585074e5b18f8f2",
	"setting sashiko.hems.*.stitchScale at 0.15": "4187c74d2c93aa0c",
	"setting sashiko.hems.*.stitchScale at 0.4": "bb75138c7294c578",
	"setting sashiko.hems.*.stitchScale at 0.85": "4187c74d2c93aa0c",
	"setting sashiko.hems.*.threadOffset at 0.15": "e58630c0a6ac6e0f",
	"setting sashiko.hems.*.threadOffset at 0.4": "9b3f577bcf6f9a15",
	"setting sashiko.hems.*.threadOffset at 0.85": "e58630c0a6ac6e0f",
	"setting sashiko.chalkStrength at 0.15": "e0d03e797a5aeb89",
	"setting sashiko.chalkStrength at 0.4": "8e029db8e976efd6",
	"setting sashiko.chalkStrength at 0.85": "e0d03e797a5aeb89",
	"setting sashiko.unpickedShare at 0.15": "3b56c7155310f7ae",
	"setting sashiko.unpickedShare at 0.4": "3608667faa212edf",
	"setting sashiko.unpickedShare at 0.85": "3b56c7155310f7ae",
	"setting sashiko.patchCount at 0.15": "6b4e624e90d561d1",
	"setting sashiko.patchCount at 0.4": "5ffdaa828c1c5371",
	"setting sashiko.patchCount at 0.85": "6b4e624e90d561d1",
	"setting sashiko.patchVariation at 0.15": "e408890d6619bb7f",
	"setting sashiko.patchVariation at 0.4": "7fb30fc5b699f59f",
	"setting sashiko.patchVariation at 0.85": "e408890d6619bb7f",
	"setting sashiko.crookedness at 0.15": "8ce57b40de59625d",
	"setting sashiko.crookedness at 0.4": "1b8b63411b32f0eb",
	"setting sashiko.crookedness at 0.85": "8ce57b40de59625d",
	"setting sashiko.seams.*.inset at 0.15": "bcbeb20cd7eac946",
	"setting sashiko.seams.*.inset at 0.4": "6fd0622cda549052",
	"setting sashiko.seams.*.inset at 0.85": "bcbeb20cd7eac946",
	"setting sashiko.seams.*.stitchScale at 0.15": "44fbcc61fe89464b",
	"setting sashiko.seams.*.stitchScale at 0.4": "3e46a3c5c9c4c07f",
	"setting sashiko.seams.*.stitchScale at 0.85": "44fbcc61fe89464b",
	"setting sashiko.seams.*.threadOffset at 0.15": "339bc72cdb42732e",
	"setting sashiko.seams.*.threadOffset at 0.4": "9b3f577bcf6f9a15",
	"setting sashiko.seams.*.threadOffset at 0.85": "339bc72cdb42732e",
	"setting sashiko.mends.*.count at 0.15": "eac7a950ac5b2b48",
	"setting sashiko.mends.*.count at 0.4": "f8ef09e1cdf6041a",
	"setting sashiko.mends.*.count at 0.85": "eac7a950ac5b2b48",
	"setting sashiko.mends.*.size at 0.15": "d40fa9420200d704",
	"setting sashiko.mends.*.size at 0.4": "a95a2a294bed6ad2",
	"setting sashiko.mends.*.size at 0.85": "d40fa9420200d704",
	"setting sashiko.mends.*.frayLength at 0.15": "544fb07ce0261f86",
	"setting sashiko.mends.*.frayLength at 0.4": "7fc2f960ffcee88e",
	"setting sashiko.mends.*.frayLength at 0.85": "544fb07ce0261f86",
	"setting sashiko.motifCount at 0.15": "9b3f577bcf6f9a15",
	"setting sashiko.motifCount at 0.4": "2280dd102a8c7d55",
	"setting sashiko.motifCount at 0.85": "9b3f577bcf6f9a15",
	"setting sashiko.turnedShare at 0.15": "9b3f577bcf6f9a15",
	"setting sashiko.turnedShare at 0.4": "9038b20f42680166",
	"setting sashiko.turnedShare at 0.85": "9b3f577bcf6f9a15",
	"setting sashiko.shadeVariation at 0.15": "10966bb96eba55d0",
	"setting sashiko.shadeVariation at 0.4": "e09c13eadd370548",
	"setting sashiko.shadeVariation at 0.85": "10966bb96eba55d0",
	"setting sashiko.accentShare at 0.15": "9b3f577bcf6f9a15",
	"setting sashiko.accentShare at 0.4": "968d957e33c1ce67",
	"setting sashiko.accentShare at 0.85": "9b3f577bcf6f9a15",
	"setting sashiko.stripes.*.share at 0.15": "9b3f577bcf6f9a15",
	"setting sashiko.stripes.*.share at 0.4": "4921db3ea364c771",
	"setting sashiko.stripes.*.share at 0.85": "9b3f577bcf6f9a15",
	"setting sashiko.stripes.*.spacing at 0.15": "0860f1c67c0d6a79",
	"setting sashiko.stripes.*.spacing at 0.4": "a0ac8d5da16af8bc",
	"setting sashiko.stripes.*.spacing at 0.85": "0860f1c67c0d6a79",
	"setting sashiko.stripes.*.thickness at 0.15": "306402f3627819e7",
	"setting sashiko.stripes.*.thickness at 0.4": "d186fd7db9f9c553",
	"setting sashiko.stripes.*.thickness at 0.85": "306402f3627819e7",
	"setting sashiko.weaveStrength at 0.15": "a0ebb10a37c31a3b",
	"setting sashiko.weaveStrength at 0.4": "fc7eed4e4081c87a",
	"setting sashiko.weaveStrength at 0.85": "a0ebb10a37c31a3b",
	"setting sashiko.fadeStrength at 0.15": "8b7b96cb22ef2d7c",
	"setting sashiko.fadeStrength at 0.4": "7053d60b82cbc445",
	"setting sashiko.fadeStrength at 0.85": "8b7b96cb22ef2d7c",
	"setting city.fullness at 0.15": "ba77bf8c91c98d5b",
	"setting city.fullness at 0.4": "52b25d8db8e02d31",
	"setting city.fullness at 0.85": "ba77bf8c91c98d5b",
	"setting city.blockSize at 0.15": "fbb5d6ab5c42f768",
	"setting city.blockSize at 0.4": "532802d39954ce8d",
	"setting city.blockSize at 0.85": "fbb5d6ab5c42f768",
	"setting city.streetWidth at 0.15": "98adfb43e08165ad",
	"setting city.streetWidth at 0.4": "e79ba64d9b29bcda",
	"setting city.streetWidth at 0.85": "98adfb43e08165ad",
	"setting city.greenery at 0.15": "32cbf72d41ea8c51",
	"setting city.greenery at 0.4": "e9f4d34f4c3593d0",
	"setting city.greenery at 0.85": "32cbf72d41ea8c51",
	"setting city.detail at 0.15": "290c59a273ae930f",
	"setting city.detail at 0.4": "13020d01d9872555",
	"setting city.detail at 0.85": "290c59a273ae930f",
	"setting city.hour at 0.15": "efcf4f42778686f6",
	"setting city.hour at 0.4": "78669d3bcfc8be42",
	"setting city.hour at 0.85": "efcf4f42778686f6",
	"setting city.shadowStrength at 0.15": "5db8ae7d4cfe0eab",
	"setting city.shadowStrength at 0.4": "f05fd55d399ea70a",
	"setting city.shadowStrength at 0.85": "5db8ae7d4cfe0eab",
	"setting city.contrast at 0.15": "657a14e0e486ce63",
	"setting city.contrast at 0.4": "8f0fdb54b65307a4",
	"setting city.contrast at 0.85": "657a14e0e486ce63",
	"setting city.tilt at 0.15": "15c551e871018233",
	"setting city.tilt at 0.4": "ffad6d6b07e3813d",
	"setting city.tilt at 0.85": "15c551e871018233",
	"setting weave.overCount at 0.15": "d864f8928bacc0eb",
	"setting weave.overCount at 0.4": "e5247b1a6ce811fd",
	"setting weave.overCount at 0.85": "d864f8928bacc0eb",
	"setting weave.underCount at 0.15": "b6eb83a4f05c8040",
	"setting weave.underCount at 0.4": "90f241c21d6a6389",
	"setting weave.underCount at 0.85": "b6eb83a4f05c8040",
	"setting weave.twillStep at 0.15": "198988e4c0171df5",
	"setting weave.twillStep at 0.4": "9fae78ebbaff576c",
	"setting weave.twillStep at 0.85": "198988e4c0171df5",
	"setting weave.turnEvery at 0.15": "8abc633d9d129986",
	"setting weave.turnEvery at 0.4": "759aae8b597a91db",
	"setting weave.turnEvery at 0.85": "8abc633d9d129986",
	"setting weave.weftScale at 0.15": "863703a62662de61",
	"setting weave.weftScale at 0.4": "e756bde41af557d0",
	"setting weave.weftScale at 0.85": "50d2829dde176773",
	"setting weave.warpRun at 0.15": "11b89cf90f3bd836",
	"setting weave.warpRun at 0.4": "83740da83a38f019",
	"setting weave.warpRun at 0.85": "11b89cf90f3bd836",
	"setting weave.weftRun at 0.15": "11a7535c7bfbc2b3",
	"setting weave.weftRun at 0.4": "fbce86bab83e695f",
	"setting weave.weftRun at 0.85": "11a7535c7bfbc2b3",
	"setting weave.endRoundness at 0.15": "79cbfbb258b7291b",
	"setting weave.endRoundness at 0.4": "6a40677b977ded20",
	"setting weave.endRoundness at 0.85": "79cbfbb258b7291b",
	"setting weave.depth at 0.15": "e83c0ccb8e520d3d",
	"setting weave.depth at 0.4": "63a33a9a251ca4a5",
	"setting weave.depth at 0.85": "e83c0ccb8e520d3d",
	"setting weave.depthReach at 0.15": "09a1c580557a8c00",
	"setting weave.depthReach at 0.4": "ff686a5a2f7aafb7",
	"setting weave.depthReach at 0.85": "09a1c580557a8c00",
	"setting weave.roundness at 0.15": "2cbf3fee7a5196b9",
	"setting weave.roundness at 0.4": "8bc9d397b8877a2f",
	"setting weave.roundness at 0.85": "2cbf3fee7a5196b9",
	"setting weave.gloss at 0.15": "514e6f36c1e02ac5",
	"setting weave.gloss at 0.4": "732d290f66220503",
	"setting weave.gloss at 0.85": "514e6f36c1e02ac5",
	"setting weave.fiberCount at 0.15": "b6aa8a5bcb1fd349",
	"setting weave.fiberCount at 0.4": "f27c805d4f880f1f",
	"setting weave.fiberCount at 0.85": "b6aa8a5bcb1fd349",
	"setting weave.finishes.*.share at 0.15": "f2fca266db4fe3cd",
	"setting weave.finishes.*.share at 0.4": "d739b020e292a8fd",
	"setting weave.finishes.*.share at 0.85": "f2fca266db4fe3cd",
	"setting weave.finishes.*.widthShare at 0.15": "9e0eb1350b677511",
	"setting weave.finishes.*.widthShare at 0.4": "3f704e5a94cad94a",
	"setting weave.finishes.*.widthShare at 0.85": "9e0eb1350b677511",
	"setting weave.finishes.*.stray at 0.15": "79f90fc63e65737f",
	"setting weave.finishes.*.stray at 0.4": "2c205bd498606001",
	"setting weave.finishes.*.stray at 0.85": "79f90fc63e65737f",
	"setting weave.finishes.*.endRoundness at 0.15": "744be822106be545",
	"setting weave.finishes.*.endRoundness at 0.4": "5eddb65c3e0479a0",
	"setting weave.finishes.*.endRoundness at 0.85": "744be822106be545",
	"setting weave.finishes.*.roundness at 0.15": "aabbec8491b76eb9",
	"setting weave.finishes.*.roundness at 0.4": "e397f5c8dd00efb8",
	"setting weave.finishes.*.roundness at 0.85": "aabbec8491b76eb9",
	"setting weave.finishes.*.gloss at 0.15": "7d5e4ed15d6187bb",
	"setting weave.finishes.*.gloss at 0.4": "81cd2920ca84c08f",
	"setting weave.finishes.*.gloss at 0.85": "7d5e4ed15d6187bb",
	"setting weave.finishes.*.fiberCount at 0.15": "b3905cb9d7abbaf9",
	"setting weave.finishes.*.fiberCount at 0.4": "74bc64e8182d8717",
	"setting weave.finishes.*.fiberCount at 0.85": "b3905cb9d7abbaf9",
	"setting weave.streaks.*.share at 0.15": "4f1a71f579b3d0a7",
	"setting weave.streaks.*.share at 0.4": "0296f3e128e8915b",
	"setting weave.streaks.*.share at 0.85": "4f1a71f579b3d0a7",
	"setting weave.streaks.*.length at 0.15": "ecd73fe63cc20f4f",
	"setting weave.streaks.*.length at 0.4": "b7544f97c4471d94",
	"setting weave.streaks.*.length at 0.85": "ecd73fe63cc20f4f",
	"setting weave.streaks.*.spacing at 0.15": "ab87bc9470876744",
	"setting weave.streaks.*.spacing at 0.4": "aa9837ba42bb2389",
	"setting weave.streaks.*.spacing at 0.85": "ab87bc9470876744",
	"setting weave.streaks.*.softness at 0.15": "ecbe34d3e1e34090",
	"setting weave.streaks.*.softness at 0.4": "3f3d832b88912ad9",
	"setting weave.streaks.*.softness at 0.85": "ecbe34d3e1e34090",
	"setting weave.streaks.*.speed at 0.15": "9fae78ebbaff576c",
	"setting weave.streaks.*.speed at 0.4": "64a4e5fff093e450",
	"setting weave.streaks.*.speed at 0.85": "9fae78ebbaff576c",
	"setting weave.shines.*.strength at 0.15": "1617938dd9869420",
	"setting weave.shines.*.strength at 0.4": "b290fa2b73a120f3",
	"setting weave.shines.*.strength at 0.85": "1617938dd9869420",
	"setting weave.shines.*.width at 0.15": "cfb336db3fc23abe",
	"setting weave.shines.*.width at 0.4": "7c397813906c438b",
	"setting weave.shines.*.width at 0.85": "8e06149ee5a568c1",
	"setting weave.shines.*.angle at 0.15": "bfca4cb0eddf5380",
	"setting weave.shines.*.angle at 0.4": "1a777f0c98dc277f",
	"setting weave.shines.*.angle at 0.85": "bfca4cb0eddf5380",
	"setting weave.shines.*.place at 0.15": "ebae0d4b98d61e9e",
	"setting weave.shines.*.place at 0.4": "5aac4d132b0bf4d9",
	"setting weave.shines.*.place at 0.85": "ebae0d4b98d61e9e",
	"setting oneLine.thickness at 0.15": "ed5886dd31b29542",
	"setting oneLine.thickness at 0.4": "22498b0ddc57fc97",
	"setting oneLine.thickness at 0.85": "ed5886dd31b29542",
	"setting oneLine.endDots.*.size at 0.15": "22d4370102b519e2",
	"setting oneLine.endDots.*.size at 0.4": "fb4768dd22ddfe9a",
	"setting oneLine.endDots.*.size at 0.85": "22d4370102b519e2",
	"setting oneLine.roundness at 0.15": "959507a1b72c5ca6",
	"setting oneLine.roundness at 0.4": "2f8f22b1314932e6",
	"setting oneLine.roundness at 0.85": "959507a1b72c5ca6",
	"setting oneLine.zigzag at 0.15": "e9e0d5eded931bee",
	"setting oneLine.zigzag at 0.4": "6cd9883a91af86ff",
	"setting oneLine.zigzag at 0.85": "e9e0d5eded931bee",
	"setting oneLine.inset at 0.15": "8c10dd50485a6caf",
	"setting oneLine.inset at 0.4": "3265b30ade7d084a",
	"setting oneLine.inset at 0.85": "8c10dd50485a6caf",
	"setting oneLine.drawnShare at 0.15": "15ca53b30b24667e",
	"setting oneLine.drawnShare at 0.4": "0b5c1c468d1e6afb",
	"setting oneLine.drawnShare at 0.85": "15ca53b30b24667e",
	"setting oneLine.drawShift at 0.15": "acb1d5349048e12e",
	"setting oneLine.drawShift at 0.4": "9b6492dd75bdcb24",
	"setting oneLine.drawShift at 0.85": "acb1d5349048e12e",
	"setting oneLine.colorRuns at 0.15": "c7b8c9d9a3974c87",
	"setting oneLine.colorRuns at 0.4": "fae06100a91aaa4f",
	"setting oneLine.colorRuns at 0.85": "c7b8c9d9a3974c87",
	"setting oneLine.pulses.*.strength at 0.15": "53f3b119bf9f8d1f",
	"setting oneLine.pulses.*.strength at 0.4": "67939127b57c1320",
	"setting oneLine.pulses.*.strength at 0.85": "53f3b119bf9f8d1f",
	"setting oneLine.pulses.*.count at 0.15": "0d6f642d8e120eab",
	"setting oneLine.pulses.*.count at 0.4": "fdae24ac0a3605a7",
	"setting oneLine.pulses.*.count at 0.85": "0d6f642d8e120eab",
	"setting oneLine.pulses.*.length at 0.15": "705369a9e7560723",
	"setting oneLine.pulses.*.length at 0.4": "55537f7a40abacb5",
	"setting oneLine.pulses.*.length at 0.85": "705369a9e7560723",
	"setting oneLine.glows.*.strength at 0.15": "7d7911749d625d35",
	"setting oneLine.glows.*.strength at 0.4": "e18a293b11985b86",
	"setting oneLine.glows.*.strength at 0.85": "7d7911749d625d35",
	"setting oneLine.glows.*.reach at 0.15": "8361879d39f47950",
	"setting oneLine.glows.*.reach at 0.4": "9f4ddf586a7e95fe",
	"setting oneLine.glows.*.reach at 0.85": "8361879d39f47950",
	"setting oneLine.sways.*.strength at 0.15": "970287b0ae295e39",
	"setting oneLine.sways.*.strength at 0.4": "98568659c44f34f9",
	"setting oneLine.sways.*.strength at 0.85": "970287b0ae295e39",
	"setting oneLine.sways.*.scale at 0.15": "48e046182a722bd8",
	"setting oneLine.sways.*.scale at 0.4": "dab0fd94af218da6",
	"setting oneLine.sways.*.scale at 0.85": "48e046182a722bd8",
	"setting oneLine.nib at 0.15": "33fe153c68a1df3c",
	"setting oneLine.nib at 0.4": "f48c47cd9869d1cc",
	"setting oneLine.nib at 0.85": "33fe153c68a1df3c",
	"setting oneLine.swells.*.strength at 0.15": "c871188e5ee65223",
	"setting oneLine.swells.*.strength at 0.4": "d59e0b77532ad976",
	"setting oneLine.swells.*.strength at 0.85": "c871188e5ee65223",
	"setting oneLine.swells.*.spacing at 0.15": "7c14263b52db6f94",
	"setting oneLine.swells.*.spacing at 0.4": "a6dd1e34d6a28a5c",
	"setting oneLine.swells.*.spacing at 0.85": "7c14263b52db6f94",
	"setting oneLine.evenWidth at 0.15": "1b181dd8e4995bbf",
	"setting oneLine.evenWidth at 0.4": "3135cc61d045b1a2",
	"setting oneLine.evenWidth at 0.85": "1b181dd8e4995bbf",
	"setting guilloche.relief at 0.15": "4089aa6bb91dbac5",
	"setting guilloche.relief at 0.4": "f920b1ad3ca7e55f",
	"setting guilloche.relief at 0.85": "4089aa6bb91dbac5",
	"setting guilloche.swell at 0.15": "dab56d62b9618719",
	"setting guilloche.swell at 0.4": "4a85c5725ec76918",
	"setting guilloche.swell at 0.85": "dab56d62b9618719",
	"setting guilloche.shines.*.strength at 0.15": "5ed1607952ae107b",
	"setting guilloche.shines.*.strength at 0.4": "7a80025e0cf85180",
	"setting guilloche.shines.*.strength at 0.85": "5ed1607952ae107b",
	"setting guilloche.shines.*.width at 0.15": "b900c26949f8085e",
	"setting guilloche.shines.*.width at 0.4": "a022616c8b1bddae",
	"setting guilloche.shines.*.width at 0.85": "b900c26949f8085e",
	"setting guilloche.shines.*.angle at 0.15": "09980ca7cd9ac9f5",
	"setting guilloche.shines.*.angle at 0.4": "7040efcca825720e",
	"setting guilloche.shines.*.angle at 0.85": "09980ca7cd9ac9f5",
	"setting guilloche.shines.*.place at 0.15": "ef73035a87622bcc",
	"setting guilloche.shines.*.place at 0.4": "0563d12e47bee2d5",
	"setting guilloche.shines.*.place at 0.85": "ef73035a87622bcc",
	"setting engraving.lineStrength at 0.15": "d4f80059541b014b",
	"setting engraving.lineStrength at 0.4": "0b3e1c5d91af61de",
	"setting engraving.lineStrength at 0.85": "d4f80059541b014b",
	"setting engraving.bend at 0.15": "935a9267ddbce3e2",
	"setting engraving.bend at 0.4": "fb7386674b75a193",
	"setting engraving.bend at 0.85": "935a9267ddbce3e2",
	"setting engraving.outlineStrength at 0.15": "df02e6f4d3bacb67",
	"setting engraving.outlineStrength at 0.4": "5d013c27ac81b228",
	"setting engraving.outlineStrength at 0.85": "df02e6f4d3bacb67",
	"setting engraving.flicks at 0.15": "2db78e651054ecf3",
	"setting engraving.flicks at 0.4": "8d929b40877457a9",
	"setting engraving.flicks at 0.85": "2db78e651054ecf3",
	"setting engraving.handStrength at 0.15": "f36e4492638925b7",
	"setting engraving.handStrength at 0.4": "0f0bad99b0afe945",
	"setting engraving.handStrength at 0.85": "f36e4492638925b7",
	"setting engraving.contrast at 0.15": "b1a8723b1f58d16a",
	"setting engraving.contrast at 0.4": "ea01862dd2032889",
	"setting engraving.contrast at 0.85": "b1a8723b1f58d16a",
	"setting engraving.brightness at 0.15": "ef64a501d398f32c",
	"setting engraving.brightness at 0.4": "d6c022f1c9c71b33",
	"setting engraving.brightness at 0.85": "ef64a501d398f32c",
	"setting engraving.shadowStrength at 0.15": "235c6c63d5daf2b4",
	"setting engraving.shadowStrength at 0.4": "43b5038017496c93",
	"setting engraving.shadowStrength at 0.85": "235c6c63d5daf2b4",
	"setting engraving.horizon at 0.15": "1bfb3df83895d47c",
	"setting engraving.horizon at 0.4": "88e79d112ca45b1e",
	"setting engraving.horizon at 0.85": "1bfb3df83895d47c",
	"setting weave.warpStripes strandCount at 0.15": "3ffb40a9c9282b0d",
	"setting weave.warpStripes strandCount at 0.4": "fb0606ed7745d188",
	"setting weave.warpStripes strandCount at 0.85": "3ffb40a9c9282b0d",
	"setting weave.warpStripes widthScale at 0.15": "8d1a1994db3d6bcb",
	"setting weave.warpStripes widthScale at 0.4": "17716312b1bff691",
	"setting weave.warpStripes widthScale at 0.85": "8d1a1994db3d6bcb",
	"setting weave.warpStripes finish.roundness at 0.15": "bd7132db9af1fd1e",
	"setting weave.warpStripes finish.roundness at 0.4": "b7b32faf04337365",
	"setting weave.warpStripes finish.roundness at 0.85": "bd7132db9af1fd1e",
	"setting weave.warpStripes finish.gloss at 0.15": "7506501aafa9fa8b",
	"setting weave.warpStripes finish.gloss at 0.4": "a52bcc7235925b4f",
	"setting weave.warpStripes finish.gloss at 0.85": "7506501aafa9fa8b",
	"setting weave.warpStripes finish.fiberCount at 0.15": "2752b9510a231bff",
	"setting weave.warpStripes finish.fiberCount at 0.4": "32de660ca5bfbabc",
	"setting weave.warpStripes finish.fiberCount at 0.85": "2752b9510a231bff",
	"setting weave.areas strandCount at 0.15": "cd0a4872b02881a9",
	"setting weave.areas strandCount at 0.4": "6a2228dcce466f3d",
	"setting weave.areas strandCount at 0.85": "cd0a4872b02881a9",
	"setting weave.areas spacing at 0.15": "df3699cf554161f7",
	"setting weave.areas spacing at 0.4": "9dc4f405e12ee675",
	"setting weave.areas spacing at 0.85": "df3699cf554161f7",
	"setting weave.areas offset at 0.15": "bcf9c874075cf009",
	"setting weave.areas offset at 0.4": "a9c169d8b1bdab7c",
	"setting weave.areas offset at 0.85": "bcf9c874075cf009",
	"setting weave.areas overCount at 0.15": "3ffb40a9c9282b0d",
	"setting weave.areas overCount at 0.4": "944f83af4a559e42",
	"setting weave.areas overCount at 0.85": "3ffb40a9c9282b0d",
	"setting weave.areas underCount at 0.15": "3ffb40a9c9282b0d",
	"setting weave.areas underCount at 0.4": "4597fc41e318a0fb",
	"setting weave.areas underCount at 0.85": "3ffb40a9c9282b0d",
	"setting weave.areas turnEvery at 0.15": "3ffb40a9c9282b0d",
	"setting weave.areas turnEvery at 0.4": "960ad6d174311bc8",
	"setting weave.areas turnEvery at 0.85": "3ffb40a9c9282b0d",
	"setting weave.areas twillStep at 0.15": "b6544ce7fcbb521a",
	"setting weave.areas twillStep at 0.4": "f87496bedf055dc2",
	"setting weave.areas twillStep at 0.85": "b6544ce7fcbb521a",
	"setting heat.points x at 0.15": "8c4e4810e9caa0bd",
	"setting heat.points x at 0.4": "65473268566e7452",
	"setting heat.points x at 0.85": "8c4e4810e9caa0bd",
	"setting heat.points y at 0.15": "82bec3f6521240e4",
	"setting heat.points y at 0.4": "59a563961def3f7c",
	"setting heat.points y at 0.85": "82bec3f6521240e4",
	"setting heat.points pull at 0.15": "54f3be52ca776a46",
	"setting heat.points pull at 0.4": "1ee735caa8be1a49",
	"setting heat.points pull at 0.85": "54f3be52ca776a46",
	"flowShift engraving spheres at 0.15": "8921ff417641ca98",
	"flowShift engraving spheres at 0.4": "9d5fe9b9e8704097",
	"flowShift engraving spheres at 0.85": "8921ff417641ca98",
	"flowShift engraving drapery at 0.15": "f44f6f777f42a9fb",
	"flowShift engraving drapery at 0.4": "426f1e36ba1dc0d3",
	"flowShift engraving drapery at 0.85": "f44f6f777f42a9fb",
	"flowShift engraving shells at 0.15": "8921ff417641ca98",
	"flowShift engraving shells at 0.4": "9d5fe9b9e8704097",
	"flowShift engraving shells at 0.85": "8921ff417641ca98",
	"flowShift engraving knots at 0.15": "f92ad2c198bd53ea",
	"flowShift engraving knots at 0.4": "b4f9618a00183502",
	"flowShift engraving knots at 0.85": "f92ad2c198bd53ea",
	"flowShift engraving rings at 0.15": "f92ad2c198bd53ea",
	"flowShift engraving rings at 0.4": "b4f9618a00183502",
	"flowShift engraving rings at 0.85": "f92ad2c198bd53ea",
	"flowShift engraving clouds at 0.15": "18c93a07fe9a9089",
	"flowShift engraving clouds at 0.4": "828c102223a836e6",
	"flowShift engraving clouds at 0.85": "18c93a07fe9a9089",
	"flowShift engraving sea at 0.15": "2bf7b38fbb34d720",
	"flowShift engraving sea at 0.4": "0d3fde15c641868c",
	"flowShift engraving sea at 0.85": "2bf7b38fbb34d720",
	"setting oneLine.focuses detail at 0.15": "d6b3a24957cc901c",
	"setting oneLine.focuses detail at 0.4": "72c8c1cf120fe8a2",
	"setting oneLine.focuses detail at 0.85": "d6b3a24957cc901c",
	"setting oneLine.focuses swell at 0.15": "36a4605402b2a710",
	"setting oneLine.focuses swell at 0.4": "3534aa3330decb1c",
	"setting oneLine.focuses swell at 0.85": "36a4605402b2a710",
	"setting oneLine.focuses size at 0.15": "ac8c8f42b09f8a2c",
	"setting oneLine.focuses size at 0.4": "1d705fae26f2641d",
	"setting oneLine.focuses size at 0.85": "ac8c8f42b09f8a2c",
	"setting oneLine.focuses x at 0.15": "ab1d1794916e5c23",
	"setting oneLine.focuses x at 0.4": "9c1a97f17c636de6",
	"setting oneLine.focuses x at 0.85": "ab1d1794916e5c23",
	"setting oneLine.focuses y at 0.15": "3b163c2df1c0c05c",
	"setting oneLine.focuses y at 0.4": "58a0d832cb7ba8da",
	"setting oneLine.focuses y at 0.85": "3b163c2df1c0c05c",
	"setting oneLine.focuses turn at 0.15": "7323a089fea1e2a9",
	"setting oneLine.focuses turn at 0.4": "5d51a2309aa5f922",
	"setting oneLine.focuses turn at 0.85": "7323a089fea1e2a9",
	"setting oneLine.focuses softness at 0.15": "df888f63ca7b5cb3",
	"setting oneLine.focuses softness at 0.4": "17cf289e7b524a02",
	"setting oneLine.focuses softness at 0.85": "df888f63ca7b5cb3",
	"setting oneLine.focuses pull at 0.15": "6e513233b3d95d16",
	"setting oneLine.focuses pull at 0.4": "abbc9b9566d43dd6",
	"setting oneLine.focuses pull at 0.85": "6e513233b3d95d16",
	"setting oneLine.companions width at 0.15": "883a69d7d2d15b3b",
	"setting oneLine.companions width at 0.4": "ec8033bd796d21f8",
	"setting oneLine.companions width at 0.85": "883a69d7d2d15b3b",
	"setting oneLine.companions strength at 0.15": "c3e25357b45582ac",
	"setting oneLine.companions strength at 0.4": "80437a9dac6bd689",
	"setting oneLine.companions strength at 0.85": "c3e25357b45582ac",
	"setting engraving.forms size at 0.15": "9e81641868f25332",
	"setting engraving.forms size at 0.4": "b56109ec7c113b9a",
	"setting engraving.forms size at 0.85": "9e81641868f25332",
	"setting engraving.forms turn at 0.15": "6d0ef8c1cd58a6a1",
	"setting engraving.forms turn at 0.4": "cecb01f5a8310689",
	"setting engraving.forms turn at 0.85": "6d0ef8c1cd58a6a1",
	"setting engraving.forms tilt at 0.15": "36ac4376758b0383",
	"setting engraving.forms tilt at 0.4": "d1dd3ae244ce9df7",
	"setting engraving.forms tilt at 0.85": "36ac4376758b0383",
	"setting engraving.forms links at 0.15": "ee946151f61fad9f",
	"setting engraving.forms links at 0.4": "2daff7fce5765e86",
	"setting engraving.forms links at 0.85": "ee946151f61fad9f",
	"setting engraving.forms flatness at 0.15": "1783d5e0d78e12b6",
	"setting engraving.forms flatness at 0.4": "ef775297878b5063",
	"setting engraving.forms flatness at 0.85": "1783d5e0d78e12b6",
	"setting engraving.forms darkness at 0.15": "21fec5bcb9d0ced3",
	"setting engraving.forms darkness at 0.4": "8776a1e1b0b78e7b",
	"setting engraving.forms darkness at 0.85": "21fec5bcb9d0ced3",
	"setting engraving.forms tone at 0.15": "fbd67fa306558a97",
	"setting engraving.forms tone at 0.4": "b4c658d4ba5d0d78",
	"setting engraving.forms tone at 0.85": "fbd67fa306558a97",
	"setting engraving.forms x at 0.15": "42e5e2c673b294eb",
	"setting engraving.forms x at 0.4": "0e59eacd2f47fe4a",
	"setting engraving.forms x at 0.85": "42e5e2c673b294eb",
	"setting engraving.forms y at 0.15": "4bb4bd016d8d3e15",
	"setting engraving.forms y at 0.4": "2b734920b97bb124",
	"setting engraving.forms y at 0.85": "4bb4bd016d8d3e15",
	"setting engraving.lights strength at 0.15": "47089d0711835f80",
	"setting engraving.lights strength at 0.4": "fc803b0bdad3b64e",
	"setting engraving.lights strength at 0.85": "47089d0711835f80",
	"setting engraving.lights height at 0.15": "0e62d4a96633374c",
	"setting engraving.lights height at 0.4": "1efd38936b8b02f1",
	"setting engraving.lights height at 0.85": "0e62d4a96633374c",
	"setting engraving.lights rayStrength at 0.15": "33f7be1aea6594c8",
	"setting engraving.lights rayStrength at 0.4": "c8ac2ed48cdd3670",
	"setting engraving.lights rayStrength at 0.85": "33f7be1aea6594c8",
	"setting engraving.lights x at 0.15": "4ac67e7f2cec8c7f",
	"setting engraving.lights x at 0.4": "d9c890120744f19e",
	"setting engraving.lights x at 0.85": "4ac67e7f2cec8c7f",
	"setting engraving.lights y at 0.15": "56b20fb16ea9f23a",
	"setting engraving.lights y at 0.4": "9728f2b63fefcc37",
	"setting engraving.lights y at 0.85": "56b20fb16ea9f23a",
	"setting engraving.hatches angle at 0.15": "1cb7620091aac48c",
	"setting engraving.hatches angle at 0.4": "da625ed741d9c234",
	"setting engraving.hatches angle at 0.85": "1cb7620091aac48c",
	"setting engraving.hatches spacing at 0.15": "1d5e29bb9d8fdd28",
	"setting engraving.hatches spacing at 0.4": "8a5a861a04fd0bd3",
	"setting engraving.hatches spacing at 0.85": "1d5e29bb9d8fdd28",
	"setting engraving.hatches weight at 0.15": "baa98255c8613657",
	"setting engraving.hatches weight at 0.4": "0b1c1cbd016831dd",
	"setting engraving.hatches weight at 0.85": "baa98255c8613657",
	"setting engraving.hatches startsAt at 0.15": "967b362e5cea1b98",
	"setting engraving.hatches startsAt at 0.4": "ecc0631ae47eeefe",
	"setting engraving.hatches startsAt at 0.85": "967b362e5cea1b98",
	"setting engraving.hatches tone at 0.15": "82e5423fedb50454",
	"setting engraving.hatches tone at 0.4": "777ed9b3802283e3",
	"setting engraving.hatches tone at 0.85": "82e5423fedb50454",
	"setting engraving.hatches shiftX at 0.15": "47051bd118630ff4",
	"setting engraving.hatches shiftX at 0.4": "ce4d4c7ccd243efe",
	"setting engraving.hatches shiftX at 0.85": "47051bd118630ff4",
	"setting engraving.hatches shiftY at 0.15": "fc8694c256138c09",
	"setting engraving.hatches shiftY at 0.4": "8def6ab58117a551",
	"setting engraving.hatches shiftY at 0.85": "fc8694c256138c09",
	"setting engraving.folds size at 0.15": "d3f3608b39089864",
	"setting engraving.folds size at 0.4": "659dbf75285bd540",
	"setting engraving.folds size at 0.85": "d3f3608b39089864",
	"setting engraving.folds depth at 0.15": "4e9ca6d51a708f00",
	"setting engraving.folds depth at 0.4": "91e83402f5f282e7",
	"setting engraving.folds depth at 0.85": "4e9ca6d51a708f00",
	"setting engraving.folds angle at 0.15": "0d7964977608a7e4",
	"setting engraving.folds angle at 0.4": "6d5fa8ec614b9f19",
	"setting engraving.folds angle at 0.85": "0d7964977608a7e4",
	"setting engraving.folds wander at 0.15": "b07200510d7bf7e0",
	"setting engraving.folds wander at 0.4": "ff3f29ed5c68d544",
	"setting engraving.folds wander at 0.85": "b07200510d7bf7e0",
	"setting ridgelines.orbs angle at 0.15": "98c232b9f8be5d66",
	"setting ridgelines.orbs angle at 0.4": "ee40ceebe1b2b93c",
	"setting ridgelines.orbs angle at 0.85": "98c232b9f8be5d66",
	"setting ridgelines.orbs fillOpacity at 0.15": "105ebe242356f982",
	"setting ridgelines.orbs fillOpacity at 0.4": "363c55bdb2c658c5",
	"setting ridgelines.orbs fillOpacity at 0.85": "105ebe242356f982",
	"setting ridgelines.orbs size at 0.15": "bcfeff604bdac39c",
	"setting ridgelines.orbs size at 0.4": "2b100c66337098a6",
	"setting ridgelines.orbs size at 0.85": "bcfeff604bdac39c",
	"setting ridgelines.orbs x at 0.15": "bf1449cd4c8d9922",
	"setting ridgelines.orbs x at 0.4": "6d5475318f70a373",
	"setting ridgelines.orbs x at 0.85": "bf1449cd4c8d9922",
	"setting ridgelines.orbs y at 0.15": "6a11312f4cf6349d",
	"setting ridgelines.orbs y at 0.4": "0039f39cc3a5804f",
	"setting ridgelines.orbs y at 0.85": "6a11312f4cf6349d",
	"setting ridgelines.orbs tone at 0.15": "b09512939216fd71",
	"setting ridgelines.orbs tone at 0.4": "e1c5b96e7b469400",
	"setting ridgelines.orbs tone at 0.85": "b09512939216fd71",
	"setting ridgelines.orbs separation at 0.15": "100f10bd79555353",
	"setting ridgelines.orbs separation at 0.4": "a661a05f568cd614",
	"setting ridgelines.orbs separation at 0.85": "100f10bd79555353",
	"setting ridgelines.orbs halo at 0.15": "c82bd5584a1f32c1",
	"setting ridgelines.orbs halo at 0.4": "e666a647d73eaebe",
	"setting ridgelines.orbs halo at 0.85": "c82bd5584a1f32c1",
	"setting ridgelines.orbs shine at 0.15": "7a713167a10a0dc3",
	"setting ridgelines.orbs shine at 0.4": "d2aa2d35a6d980d7",
	"setting ridgelines.orbs shine at 0.85": "7a713167a10a0dc3",
	"setting ridgelines.orbs slopeLight at 0.15": "b22732e938b4d4d5",
	"setting ridgelines.orbs slopeLight at 0.4": "2266a6712cb8481d",
	"setting ridgelines.orbs slopeLight at 0.85": "b22732e938b4d4d5",
	"setting opArt.warps strength at 0.15": "d5f1536c27505d9c",
	"setting opArt.warps strength at 0.4": "484cb5ae13b3a754",
	"setting opArt.warps strength at 0.85": "d5f1536c27505d9c",
	"setting opArt.warps size at 0.15": "ce530e2333892c8c",
	"setting opArt.warps size at 0.4": "ac901c6b72b3713e",
	"setting opArt.warps size at 0.85": "ce530e2333892c8c",
	"setting opArt.warps angle at 0.15": "a4011100029fc2b2",
	"setting opArt.warps angle at 0.4": "981fa2a3a0ba1f18",
	"setting opArt.warps angle at 0.85": "a4011100029fc2b2",
	"setting opArt.warps waveCount at 0.15": "c07f8ff2bf413b29",
	"setting opArt.warps waveCount at 0.4": "da225172bcba48bd",
	"setting opArt.warps waveCount at 0.85": "c07f8ff2bf413b29",
	"setting opArt.warps waveShift at 0.15": "9e8442ffe4dd6937",
	"setting opArt.warps waveShift at 0.4": "6ed2e31c76a305af",
	"setting opArt.warps waveShift at 0.85": "9e8442ffe4dd6937",
	"setting opArt.warps rim at 0.15": "4ff031621b15e812",
	"setting opArt.warps rim at 0.4": "9637e4b80169350c",
	"setting opArt.warps rim at 0.85": "4ff031621b15e812",
	"setting opArt.warps accentStrength at 0.15": "53f58381e4216390",
	"setting opArt.warps accentStrength at 0.4": "d0bf7dafa42822dd",
	"setting opArt.warps accentStrength at 0.85": "53f58381e4216390",
	"setting opArt.warps tone at 0.15": "50242a0402a3c777",
	"setting opArt.warps tone at 0.4": "9be2841ab51d2426",
	"setting opArt.warps tone at 0.85": "50242a0402a3c777",
	"setting opArt.warps x at 0.15": "38c886488c4b9c62",
	"setting opArt.warps x at 0.4": "d7ade14c2c080819",
	"setting opArt.warps x at 0.85": "38c886488c4b9c62",
	"setting opArt.warps y at 0.15": "b3cadef0d3115dc4",
	"setting opArt.warps y at 0.4": "d026b9822b910121",
	"setting opArt.warps y at 0.85": "b3cadef0d3115dc4",
	"setting opArt.tunnels x y at 0.15": "6a918999fc1a66f4",
	"setting opArt.tunnels x y at 0.4": "72d5776981fab968",
	"setting opArt.tunnels x y at 0.85": "6a918999fc1a66f4",
	"setting opArt.tunnels twist and color at 0.15": "f96e294b4479d31f",
	"setting opArt.tunnels twist and color at 0.4": "d999d9fa490032d2",
	"setting opArt.tunnels twist and color at 0.85": "f96e294b4479d31f",
	"setting city.places 0 height at 0.15": "70252fbb6aeae94f",
	"setting city.places 0 height at 0.4": "96dd2a3c55f62549",
	"setting city.places 0 height at 0.85": "70252fbb6aeae94f",
	"setting city.places 0 reach at 0.15": "61156a530e49e6cc",
	"setting city.places 0 reach at 0.4": "791aa4b71da07308",
	"setting city.places 0 reach at 0.85": "61156a530e49e6cc",
	"setting city.places 0 x at 0.15": "4bfca1a13ec0c4c2",
	"setting city.places 0 x at 0.4": "c7dc92156ef4b31b",
	"setting city.places 0 x at 0.85": "4bfca1a13ec0c4c2",
	"setting city.places 0 y at 0.15": "b964770e96adeaab",
	"setting city.places 0 y at 0.4": "8f161cef8a56e45e",
	"setting city.places 0 y at 0.85": "b964770e96adeaab",
	"setting city.places 1 height at 0.15": "724e64d52ae4c1f8",
	"setting city.places 1 height at 0.4": "6719766a1cbce746",
	"setting city.places 1 height at 0.85": "724e64d52ae4c1f8",
	"setting city.places 1 x at 0.15": "db779a128c9acc8f",
	"setting city.places 1 x at 0.4": "9e96b9ea3dd19541",
	"setting city.places 1 x at 0.85": "db779a128c9acc8f",
	"setting city.places 1 y at 0.15": "59c84ffa26456448",
	"setting city.places 1 y at 0.4": "82e0d885fbec9626",
	"setting city.places 1 y at 0.85": "59c84ffa26456448",
	"setting city.places 2 reach at 0.15": "7314528a1a9c03ac",
	"setting city.places 2 reach at 0.4": "a18cd21c6dc92806",
	"setting city.places 2 reach at 0.85": "7314528a1a9c03ac",
	"setting city.places 2 x at 0.15": "0c6f4a958909fbe2",
	"setting city.places 2 x at 0.4": "46117ef976bf55e3",
	"setting city.places 2 x at 0.85": "0c6f4a958909fbe2",
	"setting city.places 2 y at 0.15": "a5ee55ac8ea6ca57",
	"setting city.places 2 y at 0.4": "1c2cdbd75bd4d5b6",
	"setting city.places 2 y at 0.85": "a5ee55ac8ea6ca57",
	"setting city.places 3 reach at 0.15": "d189d136ce0ca801",
	"setting city.places 3 reach at 0.4": "f77a1efc06fc41b1",
	"setting city.places 3 reach at 0.85": "d189d136ce0ca801",
	"setting city.places 3 x at 0.15": "32cbf72d41ea8c51",
	"setting city.places 3 x at 0.4": "c904310047f1b453",
	"setting city.places 3 x at 0.85": "32cbf72d41ea8c51",
	"setting city.places 3 y at 0.15": "32cbf72d41ea8c51",
	"setting city.places 3 y at 0.4": "3b3e64fadbce6d32",
	"setting city.places 3 y at 0.85": "32cbf72d41ea8c51",
	"setting city.trees share at 0.15": "32cbf72d41ea8c51",
	"setting city.trees share at 0.4": "1286410397353c4f",
	"setting city.trees share at 0.85": "32cbf72d41ea8c51",
	"setting city.trees size at 0.15": "b8c2499c1afa1350",
	"setting city.trees size at 0.4": "a9fe8203b5722e2f",
	"setting city.trees size at 0.85": "b8c2499c1afa1350",
	"setting city.traffic amount at 0.15": "1f7da1870a5d6797",
	"setting city.traffic amount at 0.4": "2854f3f2a29866ea",
	"setting city.traffic amount at 0.85": "1f7da1870a5d6797",
	"setting city.lights amount at 0.15": "8fda1e178a499820",
	"setting city.lights amount at 0.4": "03ab74345a1669e5",
	"setting city.lights amount at 0.85": "8fda1e178a499820",
	"setting city.clouds amount at 0.15": "dbe79cee34feda85",
	"setting city.clouds amount at 0.4": "7c6e442b1aa81931",
	"setting city.clouds amount at 0.85": "dbe79cee34feda85",
	"setting city.clouds size at 0.15": "2bc13e71df4db3a9",
	"setting city.clouds size at 0.4": "a8ff75a0f769dc06",
	"setting city.clouds size at 0.85": "2bc13e71df4db3a9",
	"setting city.colorSets share at 0.15": "b7dab61f0ae1922f",
	"setting city.colorSets share at 0.4": "87c8c43c238d2d25",
	"setting city.colorSets share at 0.85": "b7dab61f0ae1922f",
	"flowShift and a day of city metropolis at 0.15": "62f672c6fae891b5",
	"flowShift and a day of city metropolis at 0.4": "4928e242d394c43d",
	"flowShift and a day of city metropolis at 0.85": "62f672c6fae891b5",
	"flowShift and a day of city blocks at 0.15": "c900bf3fd041248a",
	"flowShift and a day of city blocks at 0.4": "dabf5bea87b3c8c5",
	"flowShift and a day of city blocks at 0.85": "c900bf3fd041248a",
	"flowShift and a day of city oldTown at 0.15": "1b9f06bec535323b",
	"flowShift and a day of city oldTown at 0.4": "cf0a75e5e4e81bdb",
	"flowShift and a day of city oldTown at 0.85": "1b9f06bec535323b",
	"flowShift opArt checks at 0.15": "d70ae768383fdb27",
	"flowShift opArt checks at 0.4": "ffd801abaf9a05f7",
	"flowShift opArt checks at 0.85": "d70ae768383fdb27",
	"flowShift opArt stripes at 0.15": "2a333d6906beff6b",
	"flowShift opArt stripes at 0.4": "00e2853bb16afa72",
	"flowShift opArt stripes at 0.85": "2a333d6906beff6b",
	"flowShift opArt dots at 0.15": "e7767c696f312e0c",
	"flowShift opArt dots at 0.4": "d33aac929bbfbdfb",
	"flowShift opArt dots at 0.85": "e7767c696f312e0c",
	"flowShift opArt cubes at 0.15": "178e2a7f9eac9c44",
	"flowShift opArt cubes at 0.4": "d99092a078e29a50",
	"flowShift opArt cubes at 0.85": "178e2a7f9eac9c44",
	"flowShift opArt tunnel at 0.15": "22889d19ab1aafd2",
	"flowShift opArt tunnel at 0.4": "afb249ea1d019af3",
	"flowShift opArt tunnel at 0.85": "22889d19ab1aafd2",
	"setting guilloche.rosettes size at 0.15": "ea0f5147537f0708",
	"setting guilloche.rosettes size at 0.4": "222f12dbca63f534",
	"setting guilloche.rosettes size at 0.85": "ea0f5147537f0708",
	"setting guilloche.rosettes petalCount at 0.15": "f0d8b521023fa906",
	"setting guilloche.rosettes petalCount at 0.4": "85b454cd67b7b4da",
	"setting guilloche.rosettes petalCount at 0.85": "f0d8b521023fa906",
	"setting guilloche.rosettes petalDepth at 0.15": "3dbd9688a624b585",
	"setting guilloche.rosettes petalDepth at 0.4": "4f72b39634bdb549",
	"setting guilloche.rosettes petalDepth at 0.85": "3dbd9688a624b585",
	"setting guilloche.rosettes hole at 0.15": "4bb2d2ccbdd8fc54",
	"setting guilloche.rosettes hole at 0.4": "8695ef9077b5a374",
	"setting guilloche.rosettes hole at 0.85": "4bb2d2ccbdd8fc54",
	"setting guilloche.rosettes turn at 0.15": "97425b85d626a808",
	"setting guilloche.rosettes turn at 0.4": "9108b8caaea22e8f",
	"setting guilloche.rosettes turn at 0.85": "97425b85d626a808",
	"setting guilloche.rosettes stretch at 0.15": "ba4d2db0cbd3da28",
	"setting guilloche.rosettes stretch at 0.4": "e42dc02c53134281",
	"setting guilloche.rosettes stretch at 0.85": "ba4d2db0cbd3da28",
	"setting guilloche.rosettes strength at 0.15": "728fea196676fd92",
	"setting guilloche.rosettes strength at 0.4": "ca09c846353a001f",
	"setting guilloche.rosettes strength at 0.85": "728fea196676fd92",
	"setting guilloche.rosettes density at 0.15": "77e9a0c0be38428a",
	"setting guilloche.rosettes density at 0.4": "a56aca1b3e49c815",
	"setting guilloche.rosettes density at 0.85": "77e9a0c0be38428a",
	"setting guilloche.rosettes lineScale at 0.15": "2b86a46d1cead4df",
	"setting guilloche.rosettes lineScale at 0.4": "a62ce9c3a0d7d006",
	"setting guilloche.rosettes lineScale at 0.85": "2b86a46d1cead4df",
	"setting guilloche.rosettes loop at 0.15": "28d35213b7b8f255",
	"setting guilloche.rosettes loop at 0.4": "0dbb0dbda05001d5",
	"setting guilloche.rosettes loop at 0.85": "28d35213b7b8f255",
	"setting guilloche.rosettes x at 0.15": "4e0a07fff7c31471",
	"setting guilloche.rosettes x at 0.4": "f667d925fddb0c6e",
	"setting guilloche.rosettes x at 0.85": "4e0a07fff7c31471",
	"setting guilloche.rosettes y at 0.15": "61a1c1870c7e9b30",
	"setting guilloche.rosettes y at 0.4": "441b6c45a8bdaddf",
	"setting guilloche.rosettes y at 0.85": "61a1c1870c7e9b30",
	"setting guilloche.ribbons width at 0.15": "56fa1ece99cf8b6e",
	"setting guilloche.ribbons width at 0.4": "8ae48208697b453c",
	"setting guilloche.ribbons width at 0.85": "56fa1ece99cf8b6e",
	"setting guilloche.ribbons waveLength at 0.15": "ad8a26274a6385ae",
	"setting guilloche.ribbons waveLength at 0.4": "e45b6b7384500634",
	"setting guilloche.ribbons waveLength at 0.85": "ad8a26274a6385ae",
	"setting guilloche.ribbons strength at 0.15": "ceb3f5d31beed563",
	"setting guilloche.ribbons strength at 0.4": "48d697cf951aee1d",
	"setting guilloche.ribbons strength at 0.85": "ceb3f5d31beed563",
	"setting guilloche.ribbons density at 0.15": "26a0d6e100433c0e",
	"setting guilloche.ribbons density at 0.4": "4094b0ed00cab03b",
	"setting guilloche.ribbons density at 0.85": "26a0d6e100433c0e",
	"setting guilloche.ribbons lineScale at 0.15": "830d00c0a02541ef",
	"setting guilloche.ribbons lineScale at 0.4": "3f053c887ed89901",
	"setting guilloche.ribbons lineScale at 0.85": "830d00c0a02541ef",
	"setting guilloche.ribbons loop at 0.15": "6b43f75a059c434a",
	"setting guilloche.ribbons loop at 0.4": "f47648482d9c5bad",
	"setting guilloche.ribbons loop at 0.85": "6b43f75a059c434a",
	"setting guilloche.borders width at 0.15": "08e94ed13da06bb0",
	"setting guilloche.borders width at 0.4": "b792373beb9e0801",
	"setting guilloche.borders width at 0.85": "08e94ed13da06bb0",
	"setting guilloche.borders waveLength at 0.15": "b3917dd3c7320f9d",
	"setting guilloche.borders waveLength at 0.4": "dc18e3e3af50a5d6",
	"setting guilloche.borders waveLength at 0.85": "b3917dd3c7320f9d",
	"setting guilloche.borders inset at 0.15": "571cf48d7790fb00",
	"setting guilloche.borders inset at 0.4": "814fc2f8f6fb0346",
	"setting guilloche.borders inset at 0.85": "571cf48d7790fb00",
	"setting guilloche.borders cornerRoundness at 0.15": "0b7e0a97a9c0b853",
	"setting guilloche.borders cornerRoundness at 0.4": "62e53e45e4256c29",
	"setting guilloche.borders cornerRoundness at 0.85": "0b7e0a97a9c0b853",
	"setting guilloche.borders strength at 0.15": "26513fe011f04260",
	"setting guilloche.borders strength at 0.4": "4b3e1aa9abef4ff7",
	"setting guilloche.borders strength at 0.85": "26513fe011f04260",
	"setting guilloche.borders density at 0.15": "86b71531e0c6ffb3",
	"setting guilloche.borders density at 0.4": "3b9161460c6cf793",
	"setting guilloche.borders density at 0.85": "86b71531e0c6ffb3",
	"setting guilloche.borders lineScale at 0.15": "9a0205fedd9f79d3",
	"setting guilloche.borders lineScale at 0.4": "08b1045b90b0e7f8",
	"setting guilloche.borders lineScale at 0.85": "9a0205fedd9f79d3",
	"setting guilloche.borders loop at 0.15": "e3b5a0a21415b808",
	"setting guilloche.borders loop at 0.4": "e34d871c571d0a16",
	"setting guilloche.borders loop at 0.85": "e3b5a0a21415b808",
	"setting guilloche.fields depth at 0.15": "f273be7d4e4bf531",
	"setting guilloche.fields depth at 0.4": "76dbc8a07ea68a8d",
	"setting guilloche.fields depth at 0.85": "f273be7d4e4bf531",
	"setting guilloche.fields waveLength at 0.15": "174035a7fa10a751",
	"setting guilloche.fields waveLength at 0.4": "c32b423b37672d98",
	"setting guilloche.fields waveLength at 0.85": "174035a7fa10a751",
	"setting guilloche.fields angle at 0.15": "1405b91ac8032fb5",
	"setting guilloche.fields angle at 0.4": "5b1daf57723fff18",
	"setting guilloche.fields angle at 0.85": "1405b91ac8032fb5",
	"setting guilloche.fields strength at 0.15": "96923ffb30031e43",
	"setting guilloche.fields strength at 0.4": "48e2f9f57fafc907",
	"setting guilloche.fields strength at 0.85": "96923ffb30031e43",
	"setting guilloche.fields density at 0.15": "a0eda1e0a4755e07",
	"setting guilloche.fields density at 0.4": "7acd6813255c1ca5",
	"setting guilloche.fields density at 0.85": "a0eda1e0a4755e07",
	"setting guilloche.fields lineScale at 0.15": "5fed8b1ae794bdb5",
	"setting guilloche.fields lineScale at 0.4": "2409aefe5aaf992f",
	"setting guilloche.fields lineScale at 0.85": "5fed8b1ae794bdb5",
	"setting of places in a guilloche at 0.15": "6754b2dc6c486216",
	"setting of places in a guilloche at 0.4": "435003a944121da0",
	"setting of places in a guilloche at 0.85": "6754b2dc6c486216",
	"flowShift guilloche banknote at 0.15": "bbd1f7e605dae914",
	"flowShift guilloche banknote at 0.4": "da1c84324d9afb89",
	"flowShift guilloche banknote at 0.85": "bbd1f7e605dae914",
	"flowShift guilloche medallion at 0.15": "206a97632e2bdb4b",
	"flowShift guilloche medallion at 0.4": "65a42899d026e613",
	"flowShift guilloche medallion at 0.85": "206a97632e2bdb4b",
	"flowShift guilloche certificate at 0.15": "efae2127f1ab64d2",
	"flowShift guilloche certificate at 0.4": "b0bcfd3ba16916a3",
	"flowShift guilloche certificate at 0.85": "efae2127f1ab64d2",
	"flowShift guilloche dial at 0.15": "12628afe7c5ababb",
	"flowShift guilloche dial at 0.4": "04a8db241e0826b1",
	"flowShift guilloche dial at 0.85": "12628afe7c5ababb",
	"flowShift guilloche waves at 0.15": "b1352f7cfd9be9b2",
	"flowShift guilloche waves at 0.4": "9bf8248c2285d70d",
	"flowShift guilloche waves at 0.85": "b1352f7cfd9be9b2",
	"flowShift guilloche lace at 0.15": "71c93ff8e022e11a",
	"flowShift guilloche lace at 0.4": "51359f8fc71e1848",
	"flowShift guilloche lace at 0.85": "71c93ff8e022e11a",
	"flowShift guilloche friezes at 0.15": "ecd8701200705dd6",
	"flowShift guilloche friezes at 0.4": "6bf2b8dac779188e",
	"flowShift guilloche friezes at 0.85": "ecd8701200705dd6",
	"flowShift guilloche corona at 0.15": "dd18e1fb9a84e32a",
	"flowShift guilloche corona at 0.4": "8e8f9a1ad1a31c25",
	"flowShift guilloche corona at 0.85": "dd18e1fb9a84e32a",
	"flowShift botanical trailing at 0.15": "269901ba800bd826",
	"flowShift botanical trailing at 0.4": "fe55bd26e3e68c68",
	"flowShift botanical trailing at 0.85": "269901ba800bd826",
	"growing botanical trailing at 0.15": "c32a281ab9afc24e",
	"growing botanical trailing at 0.4": "a18b3e585fb6ccfa",
	"growing botanical trailing at 0.85": "c32a281ab9afc24e",
	"flowShift botanical foliage at 0.15": "2b0d7b649478681c",
	"flowShift botanical foliage at 0.4": "0d1712030ccc3d31",
	"flowShift botanical foliage at 0.85": "2b0d7b649478681c",
	"growing botanical foliage at 0.15": "93356d890d7b8620",
	"growing botanical foliage at 0.4": "de5e5578cc8940cd",
	"growing botanical foliage at 0.85": "93356d890d7b8620",
	"flowShift botanical climbing at 0.15": "3aad2997cd58ac30",
	"flowShift botanical climbing at 0.4": "054126b66a159f5c",
	"flowShift botanical climbing at 0.85": "3aad2997cd58ac30",
	"growing botanical climbing at 0.15": "87064f8e7623d46f",
	"growing botanical climbing at 0.4": "4cf9f0bc36407b12",
	"growing botanical climbing at 0.85": "87064f8e7623d46f",
	"flowShift botanical scattered at 0.15": "a87694eef2f27357",
	"flowShift botanical scattered at 0.4": "9f9568bc62846602",
	"flowShift botanical scattered at 0.85": "a87694eef2f27357",
	"growing botanical scattered at 0.15": "6a1603f2d0ab52b7",
	"growing botanical scattered at 0.4": "0e70857186c2ed87",
	"growing botanical scattered at 0.85": "6a1603f2d0ab52b7",
	"flowShift botanical meadow at 0.15": "225dffe009ae9878",
	"flowShift botanical meadow at 0.4": "666ef0772a861f21",
	"flowShift botanical meadow at 0.85": "225dffe009ae9878",
	"growing botanical meadow at 0.15": "8e4c82711837d59a",
	"growing botanical meadow at 0.4": "61833c934286377f",
	"growing botanical meadow at 0.85": "8e4c82711837d59a",
	"flowShift botanical wreath at 0.15": "5768e962ca818858",
	"flowShift botanical wreath at 0.4": "80db81c522a1b19f",
	"flowShift botanical wreath at 0.85": "5768e962ca818858",
	"growing botanical wreath at 0.15": "40cf19336dd7782c",
	"growing botanical wreath at 0.4": "7472f00d597512ba",
	"growing botanical wreath at 0.85": "40cf19336dd7782c",
	"flowShift botanical border at 0.15": "d97a7cee0a46d4b8",
	"flowShift botanical border at 0.4": "372e4260eb72a3aa",
	"flowShift botanical border at 0.85": "d97a7cee0a46d4b8",
	"growing botanical border at 0.15": "94e21e0f759fd379",
	"growing botanical border at 0.4": "2bb6d8d7beebb8a2",
	"growing botanical border at 0.85": "94e21e0f759fd379",
	"flowShift botanical pressed at 0.15": "384aca513e3df9d2",
	"flowShift botanical pressed at 0.4": "b96095eedf8b8541",
	"flowShift botanical pressed at 0.85": "384aca513e3df9d2",
	"growing botanical pressed at 0.15": "098e3a21632042d5",
	"growing botanical pressed at 0.4": "22fa828c69687efa",
	"growing botanical pressed at 0.85": "098e3a21632042d5",
	"setting ridgelines.landforms height at 0.15": "e516b75ef3265519",
	"setting ridgelines.landforms height at 0.4": "76479e738ff5c3b6",
	"setting ridgelines.landforms height at 0.85": "e516b75ef3265519",
	"setting ridgelines.landforms width at 0.15": "0f1c9eb5901b539f",
	"setting ridgelines.landforms width at 0.4": "7119501090bb2f9c",
	"setting ridgelines.landforms width at 0.85": "0f1c9eb5901b539f",
	"setting ridgelines.landforms x at 0.15": "f50a49147634aaab",
	"setting ridgelines.landforms x at 0.4": "34dfbe039e41a859",
	"setting ridgelines.landforms x at 0.85": "f50a49147634aaab",
	"setting ridgelines.landforms y at 0.15": "f38f243fbc09f583",
	"setting ridgelines.landforms y at 0.4": "cba915d885514649",
	"setting ridgelines.landforms y at 0.85": "f38f243fbc09f583",
	"flowShift ridgelines massif with peaks and valleys at 0.15": "670253151702fe59",
	"flowShift ridgelines massif with peaks and valleys at 0.4": "10b323f2c963eb99",
	"flowShift ridgelines massif with peaks and valleys at 0.85": "670253151702fe59",
	"flowShift ridgelines range with peaks and valleys at 0.15": "067df3d4094ffd2a",
	"flowShift ridgelines range with peaks and valleys at 0.4": "5716fbb06d8c7e99",
	"flowShift ridgelines range with peaks and valleys at 0.85": "067df3d4094ffd2a",
	"flowShift ridgelines islands with peaks and valleys at 0.15": "0b6e1d10b0002561",
	"flowShift ridgelines islands with peaks and valleys at 0.4": "cbf68af1dfbf38af",
	"flowShift ridgelines islands with peaks and valleys at 0.85": "0b6e1d10b0002561",
	"setting flowShift ridgelines waves at 0.15": "a79613a1403e9459",
	"setting flowShift ridgelines waves at 0.4": "621aed3103497dfc",
	"setting flowShift ridgelines waves at 0.85": "a79613a1403e9459",
	"setting ridgelines.inStepAt at 0.15": "93acc24458df86b2",
	"setting ridgelines.inStepAt at 0.4": "af11d4c10c21a457",
	"setting ridgelines.inStepAt at 0.85": "93acc24458df86b2",
	"setting ridgelines.backWidth at 0.15": "f470454698beaebf",
	"setting ridgelines.backWidth at 0.4": "885264ce4bb9f96f",
	"setting ridgelines.backWidth at 0.85": "f470454698beaebf",
	"setting ridgelines.waves height at 0.15": "dc47818f4492c708",
	"setting ridgelines.waves height at 0.4": "e70af43b195a804e",
	"setting ridgelines.waves height at 0.85": "dc47818f4492c708",
	"setting ridgelines.waves length at 0.15": "2019fd3ae263d658",
	"setting ridgelines.waves length at 0.4": "28c44d160c4a3e55",
	"setting ridgelines.waves length at 0.85": "2019fd3ae263d658",
	"setting ridgelines.waves angle at 0.15": "1bbce7e5b5dc126b",
	"setting ridgelines.waves angle at 0.4": "ed9f1f5b285e8208",
	"setting ridgelines.waves angle at 0.85": "1bbce7e5b5dc126b",
	"setting ridgelines.waves x at 0.15": "40802907f53f5b6f",
	"setting ridgelines.waves x at 0.4": "c391a7639a7efe19",
	"setting ridgelines.waves x at 0.85": "40802907f53f5b6f",
	"setting ridgelines.waves y at 0.15": "b126ccd12b2661c0",
	"setting ridgelines.waves y at 0.4": "f146a659579d11f9",
	"setting ridgelines.waves y at 0.85": "b126ccd12b2661c0",
	"setting ridgelines.waves width at 0.15": "acccec973f1b8d3d",
	"setting ridgelines.waves width at 0.4": "219a6306f8e58a38",
	"setting ridgelines.waves width at 0.85": "acccec973f1b8d3d",
	"setting ridgelines.waves depth at 0.15": "e36248090de05cd9",
	"setting ridgelines.waves depth at 0.4": "96fd6bbd3ecf5ac3",
	"setting ridgelines.waves depth at 0.85": "e36248090de05cd9",
	"setting ridgelines.waves place at 0.15": "f9ffe038e2a0e2d6",
	"setting ridgelines.waves place at 0.4": "25d2636bcdc20a0c",
	"setting ridgelines.waves place at 0.85": "f9ffe038e2a0e2d6",
	"setting ridgelines.rims width at 0.15": "f1e986f85dc0ea8c",
	"setting ridgelines.rims width at 0.4": "4a3d5a21a016fa1c",
	"setting ridgelines.rims width at 0.85": "f1e986f85dc0ea8c",
	"setting ridgelines.rims offset at 0.15": "d2b97b439025ddf5",
	"setting ridgelines.rims offset at 0.4": "4b29a7710e228474",
	"setting ridgelines.rims offset at 0.85": "d2b97b439025ddf5",
	"setting ridgelines.rims drop at 0.15": "0a94fd70ce5e2716",
	"setting ridgelines.rims drop at 0.4": "ec941974ade816df",
	"setting ridgelines.rims drop at 0.85": "0a94fd70ce5e2716",
	"setting ridgelines.rims tone at 0.15": "0ad0cab998305da4",
	"setting ridgelines.rims tone at 0.4": "602cb738e05b1aae",
	"setting ridgelines.rims tone at 0.85": "0ad0cab998305da4",
	"setting ridgelines.rims opacity at 0.15": "f5da39645e2e8df7",
	"setting ridgelines.rims opacity at 0.4": "6cf098c8a29c015b",
	"setting ridgelines.rims opacity at 0.85": "f5da39645e2e8df7",
	"setting ridgelines.landforms waveShare at 0.15": "5ed1be4fb02f3f41",
	"setting ridgelines.landforms waveShare at 0.4": "6279094fea076b34",
	"setting ridgelines.landforms waveShare at 0.85": "5ed1be4fb02f3f41",
	"connection straight flowing at 0.15": "4a2cb431928daeed",
	"connection straight flowing at 0.4": "b96629f8f0573fd8",
	"connection straight flowing at 0.85": "4a2cb431928daeed",
	"connection curved flowing at 0.15": "c4c2452d085d58ed",
	"connection curved flowing at 0.4": "c7345b83c3422da0",
	"connection curved flowing at 0.85": "c4c2452d085d58ed",
	"connection wavy flowing at 0.15": "cd1fe5a768ed4e9f",
	"connection wavy flowing at 0.4": "f4bfbab90c052870",
	"connection wavy flowing at 0.85": "cd1fe5a768ed4e9f",
	"connection wandering flowing at 0.15": "fc947ccb7200f21b",
	"connection wandering flowing at 0.4": "2ad8aa5657d722be",
	"connection wandering flowing at 0.85": "fc947ccb7200f21b",
	"setting heat.connections bend at 0.15": "0b188b215a022555",
	"setting heat.connections bend at 0.4": "6202afd0888e03ad",
	"setting heat.connections bend at 0.85": "0b188b215a022555",
	"setting heat.connections waveCount at 0.15": "f377d9b171f8a68b",
	"setting heat.connections waveCount at 0.4": "1e9acbc8b8cd68f1",
	"setting heat.connections waveCount at 0.85": "f377d9b171f8a68b",
	"setting heat.connections pathCount at 0.15": "af0bd6b97f6bed89",
	"setting heat.connections pathCount at 0.4": "48b5dfce483281ca",
	"setting heat.connections pathCount at 0.85": "af0bd6b97f6bed89",
	"setting heat.connections fan at 0.15": "051c052f984ce8ac",
	"setting heat.connections fan at 0.4": "e1c9f924926d5f51",
	"setting heat.connections fan at 0.85": "051c052f984ce8ac",
	"setting heat.connections pulseStrength at 0.15": "1334738859287d5f",
	"setting heat.connections pulseStrength at 0.4": "c144f4de9793330f",
	"setting heat.connections pulseStrength at 0.85": "1334738859287d5f",
	"setting heat.connections pulseCount at 0.15": "12a2595668e4a0f1",
	"setting heat.connections pulseCount at 0.4": "9f227b2a02de230a",
	"setting heat.connections pulseCount at 0.85": "12a2595668e4a0f1",
	"setting heat.connections sway at 0.15": "c01cfa2078a0a0c4",
	"setting heat.connections sway at 0.4": "2853968a6b64c298",
	"setting heat.connections sway at 0.85": "c01cfa2078a0a0c4",
	"example prism at 0.15": "e68714c504b854ee",
	"example prism at 0.4": "1d6eedabe5a337db",
	"example prism at 0.85": "b6df990f3165e3ec",
	"example vortex at 0.15": "7d5201a31e9f2b8e",
	"example vortex at 0.4": "44bd95de25038c96",
	"example vortex at 0.85": "deac9209a61ab7b0",
	"example swell at 0.15": "73d82da941f3d3c7",
	"example swell at 0.4": "69513b79cf5421d3",
	"example swell at 0.85": "73d82da941f3d3c7",
	"example portal at 0.15": "13e5629ddd88d019",
	"example portal at 0.4": "541d977108447dcd",
	"example portal at 0.85": "8f314e00bace3609",
	"example ember at 0.15": "a33dffc914ca8895",
	"example ember at 0.4": "d9a6b7a961dd7040",
	"example ember at 0.85": "2efa0ab43b96858a",
	"example circuit at 0.15": "89b4dc45ad923d33",
	"example circuit at 0.4": "0142295f841e18e4",
	"example circuit at 0.85": "e2da1c41fe7b7bd7",
	"example dust at 0.15": "be3c53204f4bce2b",
	"example dust at 0.4": "47bb27f064fcc25a",
	"example dust at 0.85": "0ccb9d5184e6a55b",
	"example silk at 0.15": "40de09fa9345e7bb",
	"example silk at 0.4": "6e2171179fe2dd52",
	"example silk at 0.85": "d65f6a08a1d73191",
	"example wildfire at 0.15": "0f2d7e434edc5140",
	"example wildfire at 0.4": "4dbb6465809e27bc",
	"example wildfire at 0.85": "e5657f2261ed4548",
	"example canyon at 0.15": "3846bd7b8c044173",
	"example canyon at 0.4": "69b262570765c61a",
	"example canyon at 0.85": "93e8c7e3309aa530",
	"example highlands at 0.15": "b831170b13d83677",
	"example highlands at 0.4": "2d1c634ac1488770",
	"example highlands at 0.85": "89c66003f60b9454",
	"example moonrise at 0.15": "0c653eaa9b60443f",
	"example moonrise at 0.4": "6eb522caca094730",
	"example moonrise at 0.85": "5c17dccb4c2adb23",
	"example transit at 0.15": "771f2dbf334852db",
	"example transit at 0.4": "65dfba91f285070e",
	"example transit at 0.85": "58d62f9863f4b7b5",
	"example planets at 0.15": "f392bb00dfa0aaee",
	"example planets at 0.4": "9e37aa86e473cd1a",
	"example planets at 0.85": "874235f69d456446",
	"example ripples at 0.15": "98805f42925a5e61",
	"example ripples at 0.4": "20e798897ab8569d",
	"example ripples at 0.85": "e429178eaabae8a1",
	"example spiral at 0.15": "cb0bbf449c08216b",
	"example spiral at 0.4": "ca017a4ab0373037",
	"example spiral at 0.85": "dda0457cb69f9389",
	"example conveyor at 0.15": "51918bd0694bf3f4",
	"example conveyor at 0.4": "4bec2595cbfaea9c",
	"example conveyor at 0.85": "c6e4ba48b12e05e6",
	"example dial at 0.15": "81bb3ec5c64e23ef",
	"example dial at 0.4": "862637c3ae413620",
	"example dial at 0.85": "4e53ef40cb8be13d",
	"example rotor at 0.15": "a63544315754db14",
	"example rotor at 0.4": "f93988a17d50533b",
	"example rotor at 0.85": "eb6974fa6aa8406f",
	"example goldwork at 0.15": "64f0f62bd5a66e7c",
	"example goldwork at 0.4": "0f1dd325313b455d",
	"example goldwork at 0.85": "4650b406cce92671",
	"example mending at 0.15": "16368e770a6975dc",
	"example mending at 0.4": "0ce1cb604257d88b",
	"example mending at 0.85": "b0424c7d1ff9c40e",
	"example needle at 0.15": "f06e30b43ac05441",
	"example needle at 0.4": "372d92d71a5a2903",
	"example needle at 0.85": "ff14cbf477d29ae8",
	"example fireflies at 0.15": "713a6d45f9f4bada",
	"example fireflies at 0.4": "84eded905c548da5",
	"example fireflies at 0.85": "f3cecebb60df2634",
	"example loom at 0.15": "cdfca77f13e79f94",
	"example loom at 0.4": "700493af9b33431f",
	"example loom at 0.85": "b36b52247a6e8840",
	"example ribbons at 0.15": "721d42309e083da3",
	"example ribbons at 0.4": "8e879380a6083f8e",
	"example ribbons at 0.85": "7d703fd2230cfa6f",
	"example courier at 0.15": "8829f09f1be12175",
	"example courier at 0.4": "1f22f7f438df1769",
	"example courier at 0.85": "7e559b1eabb8c08f",
	"example dune at 0.15": "7636e9d557251171",
	"example dune at 0.4": "b4ac80a99055ec64",
	"example dune at 0.85": "54b309b1d238371f",
	"example unwind at 0.15": "fd7ae9188cafccd5",
	"example unwind at 0.4": "b9eca44515539560",
	"example unwind at 0.85": "6255f0f81dc0ae17",
	"kind pixelLand at 0.15": "577d058c0b79ee05",
	"kind pixelLand at 0.4": "905063fc9d8d2785",
	"kind pixelLand at 0.85": "577d058c0b79ee05",
	"setting pixelLand.hour at 0.15": "377d1b168bc6eefe",
	"setting pixelLand.hour at 0.4": "d112a7dae39c4069",
	"setting pixelLand.hour at 0.85": "377d1b168bc6eefe",
	"setting pixelLand.dayShift at 0.15": "3975bb50d225200c",
	"setting pixelLand.dayShift at 0.4": "d711472b4f227000",
	"setting pixelLand.dayShift at 0.85": "3975bb50d225200c",
	"setting pixelLand.starAmount at 0.15": "68d2a7ce84ab02a2",
	"setting pixelLand.starAmount at 0.4": "02668d53fde44e71",
	"setting pixelLand.starAmount at 0.85": "68d2a7ce84ab02a2",
	"setting pixelLand.cloudDecks.*.cover at 0.15": "0dd7cd726e7e5b5c",
	"setting pixelLand.cloudDecks.*.cover at 0.4": "272fbe287ad0164d",
	"setting pixelLand.cloudDecks.*.cover at 0.85": "0dd7cd726e7e5b5c",
	"setting pixelLand.cloudDecks.*.layering at 0.15": "a4af2bf4511e43a4",
	"setting pixelLand.cloudDecks.*.layering at 0.4": "c6e50b39cca0c558",
	"setting pixelLand.cloudDecks.*.layering at 0.85": "a4af2bf4511e43a4",
	"setting pixelLand.mist at 0.15": "3759fc3f668e6a32",
	"setting pixelLand.mist at 0.4": "78830d2005cb548e",
	"setting pixelLand.mist at 0.85": "3759fc3f668e6a32",
	"setting pixelLand.hazeColor at 0.15": "98ce550e24d01293",
	"setting pixelLand.hazeColor at 0.4": "58165b2e652f48bd",
	"setting pixelLand.hazeColor at 0.85": "98ce550e24d01293",
	"setting pixelLand.falls.*.amount at 0.15": "68d2a7ce84ab02a2",
	"setting pixelLand.falls.*.amount at 0.4": "adf3721a1ec58f1b",
	"setting pixelLand.falls.*.amount at 0.85": "68d2a7ce84ab02a2",
	"setting pixelLand.snowCover at 0.15": "90f77b18cab8c41e",
	"setting pixelLand.snowCover at 0.4": "31272e744f624ca2",
	"setting pixelLand.snowCover at 0.85": "90f77b18cab8c41e",
	"setting pixelLand.horizon at 0.15": "34a7feec7720b6f8",
	"setting pixelLand.horizon at 0.4": "afc409b6abeee9a7",
	"setting pixelLand.horizon at 0.85": "34a7feec7720b6f8",
	"setting pixelLand.growth at 0.15": "68d2a7ce84ab02a2",
	"setting pixelLand.growth at 0.4": "3b9b54445ebc3cc5",
	"setting pixelLand.growth at 0.85": "68d2a7ce84ab02a2",
	"setting pixelLand.waterStir at 0.15": "430db6d066727528",
	"setting pixelLand.waterStir at 0.4": "6261912f4fe1d2f2",
	"setting pixelLand.waterStir at 0.85": "430db6d066727528",
	"setting pixelLand.clearness at 0.15": "4edc043ecb91b043",
	"setting pixelLand.clearness at 0.4": "a3bdcd343a0f5a32",
	"setting pixelLand.clearness at 0.85": "4edc043ecb91b043",
	"setting pixelLand.rockColor at 0.15": "1926c72910dd0107",
	"setting pixelLand.rockColor at 0.4": "67f53550a133dbe9",
	"setting pixelLand.rockColor at 0.85": "1926c72910dd0107",
	"setting pixelLand.treeColor at 0.15": "efa008aac8c61bf0",
	"setting pixelLand.treeColor at 0.4": "8c36df3b689c34e2",
	"setting pixelLand.treeColor at 0.85": "efa008aac8c61bf0",
	"setting pixelLand.groundColor at 0.15": "8292cd4e0d6af416",
	"setting pixelLand.groundColor at 0.4": "22a9b2b304ac5f9f",
	"setting pixelLand.groundColor at 0.85": "8292cd4e0d6af416",
	"setting pixelLand.waterColor at 0.15": "a4083a91329286cd",
	"setting pixelLand.waterColor at 0.4": "e1bd599faf949881",
	"setting pixelLand.waterColor at 0.85": "a4083a91329286cd",
	"setting pixelLand.things size of s1 at 0.15": "5bc084f60aaa8fff",
	"setting pixelLand.things size of s1 at 0.4": "cadd4b3477b2063c",
	"setting pixelLand.things size of s1 at 0.85": "5bc084f60aaa8fff",
	"setting pixelLand.things people of b1 at 0.15": "68d2a7ce84ab02a2",
	"setting pixelLand.things people of b1 at 0.4": "ea18f8849c4bebdf",
	"setting pixelLand.things people of b1 at 0.85": "68d2a7ce84ab02a2",
	"setting pixelLand.things moss of t1 at 0.15": "68d2a7ce84ab02a2",
	"setting pixelLand.things moss of t1 at 0.4": "d6473d686cfa59f4",
	"setting pixelLand.things moss of t1 at 0.85": "68d2a7ce84ab02a2",
	"setting pixelLand.things flowers.*.amount of u1 at 0.15": "68d2a7ce84ab02a2",
	"setting pixelLand.things flowers.*.amount of u1 at 0.4": "774fa33e512802e9",
	"setting pixelLand.things flowers.*.amount of u1 at 0.85": "68d2a7ce84ab02a2",
	"setting pixelLand.things flowers.*.color of u1 at 0.15": "5e8574111e15ebc3",
	"setting pixelLand.things flowers.*.color of u1 at 0.4": "b49b4c547740b0e7",
	"setting pixelLand.things flowers.*.color of u1 at 0.85": "5e8574111e15ebc3",
	"setting pixelLand.things treeColor of r1 at 0.15": "da64f711364b7327",
	"setting pixelLand.things treeColor of r1 at 0.4": "7ef2f30caf862bdf",
	"setting pixelLand.things treeColor of r1 at 0.85": "da64f711364b7327",
	"setting pixelLand.things groundColor of t1 at 0.15": "f79ddead84f343bb",
	"setting pixelLand.things groundColor of t1 at 0.4": "8c4d9b62fb6f23e9",
	"setting pixelLand.things groundColor of t1 at 0.85": "f79ddead84f343bb",
	"setting pixelLand.things groundColor of w1 at 0.15": "1a7ec563a5d05d6e",
	"setting pixelLand.things groundColor of w1 at 0.4": "542758671529d904",
	"setting pixelLand.things groundColor of w1 at 0.85": "1a7ec563a5d05d6e",
	"setting pixelLand.things groundColor of h1 at 0.15": "015d88bf22ef7f95",
	"setting pixelLand.things groundColor of h1 at 0.4": "173602de05a96eac",
	"setting pixelLand.things groundColor of h1 at 0.85": "015d88bf22ef7f95",
	"setting pixelLand.things rockColor of r1 at 0.15": "90d9081731f13e9f",
	"setting pixelLand.things rockColor of r1 at 0.4": "41a26aa9fc7e749c",
	"setting pixelLand.things rockColor of r1 at 0.85": "90d9081731f13e9f",
	"setting pixelLand.things color of b1 at 0.15": "71e9c637b67f75e4",
	"setting pixelLand.things color of b1 at 0.4": "8c63bab0b33ec029",
	"setting pixelLand.things color of b1 at 0.85": "71e9c637b67f75e4",
	"setting pixelLand.things x of s1 at 0.15": "dd0393c15d9add1e",
	"setting pixelLand.things x of s1 at 0.4": "8e9f65834206f236",
	"setting pixelLand.things x of s1 at 0.85": "dd0393c15d9add1e",
	"setting pixelLand.things y of s1 at 0.15": "aa73afc4595e0286",
	"setting pixelLand.things y of s1 at 0.4": "f9e3de9dba3a2fd3",
	"setting pixelLand.things y of s1 at 0.85": "aa73afc4595e0286",
	"flowShift and a day of pixelLand lake at 0.15": "01105cec459e5472",
	"flowShift and a day of pixelLand lake at 0.4": "5fa7ed4e19bdd12c",
	"flowShift and a day of pixelLand lake at 0.85": "01105cec459e5472",
	"flowShift and a day of pixelLand alpine at 0.15": "6cab7ed9d8d79cad",
	"flowShift and a day of pixelLand alpine at 0.4": "4771b5a79a74be58",
	"flowShift and a day of pixelLand alpine at 0.85": "6cab7ed9d8d79cad",
	"flowShift and a day of pixelLand shore at 0.15": "7963c38d277a8e9c",
	"flowShift and a day of pixelLand shore at 0.4": "ace6ff38505ab64d",
	"flowShift and a day of pixelLand shore at 0.85": "7963c38d277a8e9c",
	"flowShift and a day of pixelLand forest at 0.15": "d61257109dc29aeb",
	"flowShift and a day of pixelLand forest at 0.4": "f87ed55d99f0ed87",
	"flowShift and a day of pixelLand forest at 0.85": "d61257109dc29aeb",
	"flowShift and a day of pixelLand islands at 0.15": "452aa4585db716c1",
	"flowShift and a day of pixelLand islands at 0.4": "6a90eada024cad81",
	"flowShift and a day of pixelLand islands at 0.85": "452aa4585db716c1",
	"flowShift and a day of pixelLand desert at 0.15": "fccbb737e8762460",
	"flowShift and a day of pixelLand desert at 0.4": "3c951ba960f573f7",
	"flowShift and a day of pixelLand desert at 0.85": "fccbb737e8762460",
	"flowShift and a day of pixelLand city at 0.15": "e1c057ad00f344b3",
	"flowShift and a day of pixelLand city at 0.4": "eac983179539252b",
	"flowShift and a day of pixelLand city at 0.85": "e1c057ad00f344b3",
	"kind spectrogram at 0.15": "ebd328ed1162b42b",
	"kind spectrogram at 0.4": "cdd1150823e31d80",
	"kind spectrogram at 0.85": "ebd328ed1162b42b",
	"setting spectrogram.roundSize at 0.15": "a3c498ffad616b24",
	"setting spectrogram.roundSize at 0.4": "79d86d1f6b99296f",
	"setting spectrogram.roundSize at 0.85": "a3c498ffad616b24",
	"setting spectrogram.holeSize at 0.15": "8a262fcce5bf4f35",
	"setting spectrogram.holeSize at 0.4": "6318027c13e162f4",
	"setting spectrogram.holeSize at 0.85": "8a262fcce5bf4f35",
	"setting spectrogram.pitchStretch at 0.15": "ce19aeba9ef958e4",
	"setting spectrogram.pitchStretch at 0.4": "93f359d3af0c3a76",
	"setting spectrogram.pitchStretch at 0.85": "ce19aeba9ef958e4",
	"setting spectrogram.contrast at 0.15": "d8745481a8b9115e",
	"setting spectrogram.contrast at 0.4": "b2521c9bef730304",
	"setting spectrogram.contrast at 0.85": "d8745481a8b9115e",
	"setting spectrogram.brightness at 0.15": "a5be32f38920eb1e",
	"setting spectrogram.brightness at 0.4": "c762bc8193781955",
	"setting spectrogram.brightness at 0.85": "a5be32f38920eb1e",
	"setting spectrogram.glowStrength at 0.15": "bfd92b151493f0ca",
	"setting spectrogram.glowStrength at 0.4": "c4e9d858ded9d2b9",
	"setting spectrogram.glowStrength at 0.85": "bfd92b151493f0ca",
	"setting spectrogram.frayStrength at 0.15": "94a111f6d7529137",
	"setting spectrogram.frayStrength at 0.4": "966db2bb9cca6117",
	"setting spectrogram.frayStrength at 0.85": "94a111f6d7529137",
	"setting spectrogram.tailLength at 0.15": "f32fdd84dcc2a9e9",
	"setting spectrogram.tailLength at 0.4": "d4a4ed5f3557bcbc",
	"setting spectrogram.tailLength at 0.85": "f32fdd84dcc2a9e9",
	"setting spectrogram.noiseStrength at 0.15": "d95a98408ebdf3aa",
	"setting spectrogram.noiseStrength at 0.4": "199bdaa1836815cc",
	"setting spectrogram.noiseStrength at 0.85": "d95a98408ebdf3aa",
	"setting spectrogram.sweeps.*.at at 0.15": "aee9a4af0a721751",
	"setting spectrogram.sweeps.*.at at 0.4": "2086bcd5119449d6",
	"setting spectrogram.sweeps.*.at at 0.85": "aee9a4af0a721751",
	"setting spectrogram.sweeps.*.fade at 0.15": "e83c130de1249b2e",
	"setting spectrogram.sweeps.*.fade at 0.4": "114183ab263408e7",
	"setting spectrogram.sweeps.*.fade at 0.85": "e83c130de1249b2e",
	"setting spectrogram.sweeps.*.strength at 0.15": "f350f52042e6150d",
	"setting spectrogram.sweeps.*.strength at 0.4": "1ff30986f67da9b3",
	"setting spectrogram.sweeps.*.strength at 0.85": "f350f52042e6150d",
	"flowShift spectrogram straight at 0.15": "d169aced4a3690a7",
	"flowShift spectrogram straight at 0.4": "d428f54174474ccc",
	"flowShift spectrogram straight at 0.85": "d169aced4a3690a7",
	"sweep spectrogram straight at 0.15": "33c70768ba957cb2",
	"sweep spectrogram straight at 0.4": "cb8e1ef9efad1d31",
	"sweep spectrogram straight at 0.85": "33c70768ba957cb2",
	"flowShift spectrogram round at 0.15": "7be2b2723f55b17b",
	"flowShift spectrogram round at 0.4": "818c6857cc54483e",
	"flowShift spectrogram round at 0.85": "7be2b2723f55b17b",
	"sweep spectrogram round at 0.15": "e704dd3f25412805",
	"sweep spectrogram round at 0.4": "1997e576e2910ca5",
	"sweep spectrogram round at 0.85": "e704dd3f25412805",
	"setting spectrogram.voices strength at 0.15": "0475aaaf34d16ad1",
	"setting spectrogram.voices strength at 0.4": "5cca2c3c754e2b72",
	"setting spectrogram.voices strength at 0.85": "0475aaaf34d16ad1",
	"setting spectrogram.voices length at 0.15": "d82a1670159132c6",
	"setting spectrogram.voices length at 0.4": "3416e221ce83901b",
	"setting spectrogram.voices length at 0.85": "d82a1670159132c6",
	"setting spectrogram.voices bend at 0.15": "84b45031cd544980",
	"setting spectrogram.voices bend at 0.4": "2c850f441d4a0058",
	"setting spectrogram.voices bend at 0.85": "84b45031cd544980",
	"setting spectrogram.voices reach at 0.15": "c36977bb9568b86c",
	"setting spectrogram.voices reach at 0.4": "c1930eee26a39240",
	"setting spectrogram.voices reach at 0.85": "c36977bb9568b86c",
	"setting spectrogram.voices breath at 0.15": "51e134695b7371f9",
	"setting spectrogram.voices breath at 0.4": "08925c08cb46f67a",
	"setting spectrogram.voices breath at 0.85": "51e134695b7371f9",
	"setting spectrogram.voices echoFade at 0.15": "54744f8711d7f10e",
	"setting spectrogram.voices echoFade at 0.4": "7fc4b2818e89a772",
	"setting spectrogram.voices echoFade at 0.85": "54744f8711d7f10e",
	"setting spectrogram.voices resonance at 0.15": "8a320e1cd57df3f9",
	"setting spectrogram.voices resonance at 0.4": "22372080a5ad3931",
	"setting spectrogram.voices resonance at 0.85": "8a320e1cd57df3f9",
	"setting spectrogram.voices wobble at 0.15": "cdd5effa171f00b1",
	"setting spectrogram.voices wobble at 0.4": "13989a0354d595b5",
	"setting spectrogram.voices wobble at 0.85": "cdd5effa171f00b1",
	"setting spectrogram.voices wobblePace at 0.15": "8816e8e174b71c9a",
	"setting spectrogram.voices wobblePace at 0.4": "2b166435f5a78a02",
	"setting spectrogram.voices wobblePace at 0.85": "8816e8e174b71c9a",
	"setting spectrogram.voices thickness at 0.15": "f93d40fce30d5652",
	"setting spectrogram.voices thickness at 0.4": "9b90477c3eaf6426",
	"setting spectrogram.voices thickness at 0.85": "f93d40fce30d5652",
	"setting spectrogram.voices repeatGap at 0.15": "4aee77ca7e34f088",
	"setting spectrogram.voices repeatGap at 0.4": "2058054e5b1c468d",
	"setting spectrogram.voices repeatGap at 0.85": "4aee77ca7e34f088",
	"setting spectrogram.voices x at 0.15": "e546160a56e9458b",
	"setting spectrogram.voices x at 0.4": "7b23f599fb9088b6",
	"setting spectrogram.voices x at 0.85": "e546160a56e9458b",
	"setting spectrogram.voices y at 0.15": "9c1022aa81a79648",
	"setting spectrogram.voices y at 0.4": "a3b4af926430d0d6",
	"setting spectrogram.voices y at 0.85": "9c1022aa81a79648",
	"kind scanlines at 0.15": "e3698f1e57d2569e",
	"kind scanlines at 0.4": "1fc187baa619e2b9",
	"kind scanlines at 0.85": "e3698f1e57d2569e",
	"setting scanlines.fringeDrop at 0.15": "2ace6d9cdf269d98",
	"setting scanlines.fringeDrop at 0.4": "bce39bc5a425b1cb",
	"setting scanlines.fringeDrop at 0.85": "2ace6d9cdf269d98",
	"setting scanlines.strokeWidth at 0.15": "e6159339dfa2559f",
	"setting scanlines.strokeWidth at 0.4": "774986f17f2681b0",
	"setting scanlines.strokeWidth at 0.85": "e6159339dfa2559f",
	"setting scanlines.strokeLength at 0.15": "b8ee28a15e8658fc",
	"setting scanlines.strokeLength at 0.4": "b916762c88b895f9",
	"setting scanlines.strokeLength at 0.85": "b8ee28a15e8658fc",
	"setting scanlines.swell at 0.15": "5612b53a29bbf835",
	"setting scanlines.swell at 0.4": "2d6d7762acfdbf37",
	"setting scanlines.swell at 0.85": "5612b53a29bbf835",
	"setting scanlines.cellWidth at 0.15": "ab7c7ad5256e8514",
	"setting scanlines.cellWidth at 0.4": "c2c322769ff71e72",
	"setting scanlines.cellWidth at 0.85": "ab7c7ad5256e8514",
	"setting scanlines.stagger at 0.15": "c1ad20105bd848cf",
	"setting scanlines.stagger at 0.4": "2f702f595c81545a",
	"setting scanlines.stagger at 0.85": "c1ad20105bd848cf",
	"setting scanlines.brightness at 0.15": "4fd6587d246bd46e",
	"setting scanlines.brightness at 0.4": "a11798ac8b2ede37",
	"setting scanlines.brightness at 0.85": "4fd6587d246bd46e",
	"setting scanlines.contrast at 0.15": "b8032075c22106db",
	"setting scanlines.contrast at 0.4": "1c07ea9ae0f3635b",
	"setting scanlines.contrast at 0.85": "b8032075c22106db",
	"setting scanlines.screenGlow at 0.15": "8804a21918fb3f21",
	"setting scanlines.screenGlow at 0.4": "7e82265f69a5abb9",
	"setting scanlines.screenGlow at 0.85": "8804a21918fb3f21",
	"setting scanlines.heat at 0.15": "fc37e570787e63ef",
	"setting scanlines.heat at 0.4": "afeacd00967ec534",
	"setting scanlines.heat at 0.85": "fc37e570787e63ef",
	"setting scanlines.tipFade at 0.15": "59138018c832e33b",
	"setting scanlines.tipFade at 0.4": "88efa5fed891414e",
	"setting scanlines.tipFade at 0.85": "59138018c832e33b",
	"setting scanlines.halo at 0.15": "7b88c8b0a6cd4927",
	"setting scanlines.halo at 0.4": "fa228d59e455cd6f",
	"setting scanlines.halo at 0.85": "7b88c8b0a6cd4927",
	"setting scanlines.edgeFade at 0.15": "f0c2028283f87b89",
	"setting scanlines.edgeFade at 0.4": "a1edcc7f64c1b980",
	"setting scanlines.edgeFade at 0.85": "f0c2028283f87b89",
	"setting scanlines.bulge at 0.15": "dcdcc5fcbcfc389e",
	"setting scanlines.bulge at 0.4": "ddaa777d9a2d99f6",
	"setting scanlines.bulge at 0.85": "dcdcc5fcbcfc389e",
	"setting scanlines.ditherStrength at 0.15": "496512c8c32a679d",
	"setting scanlines.ditherStrength at 0.4": "59ebba4c41516dd5",
	"setting scanlines.ditherStrength at 0.85": "496512c8c32a679d",
	"setting scanlines.softness at 0.15": "b57b17c5bebb113f",
	"setting scanlines.softness at 0.4": "f3cf8416e490c81e",
	"setting scanlines.softness at 0.85": "b57b17c5bebb113f",
	"setting scanlines.noiseStrength at 0.15": "232dfd986ff55832",
	"setting scanlines.noiseStrength at 0.4": "d20a76ecbc9205c7",
	"setting scanlines.noiseStrength at 0.85": "232dfd986ff55832",
	"setting scanlines.flickerStrength at 0.15": "068bb9b9b783d565",
	"setting scanlines.flickerStrength at 0.4": "3f4b42c479a7589f",
	"setting scanlines.flickerStrength at 0.85": "068bb9b9b783d565",
	"setting scanlines.rollShift at 0.15": "290b536f6c0b9442",
	"setting scanlines.rollShift at 0.4": "bd79097dc467e490",
	"setting scanlines.rollShift at 0.85": "290b536f6c0b9442",
	"setting scanlines.faultShift at 0.15": "0a571613e149d052",
	"setting scanlines.faultShift at 0.4": "22b1cf397166d45e",
	"setting scanlines.faultShift at 0.85": "0a571613e149d052",
	"setting scanlines.flickerShift at 0.15": "4ca5ecd07014abc9",
	"setting scanlines.flickerShift at 0.4": "fce9c9731b98bbf2",
	"setting scanlines.flickerShift at 0.85": "4ca5ecd07014abc9",
	"flowShift scanlines sun at 0.15": "78b01756bf07ca42",
	"flowShift scanlines sun at 0.4": "a2a212af64301539",
	"flowShift scanlines sun at 0.85": "78b01756bf07ca42",
	"flowShift scanlines moon at 0.15": "582b9f768fc4d05a",
	"flowShift scanlines moon at 0.4": "aeeeb7e30cf58e9b",
	"flowShift scanlines moon at 0.85": "582b9f768fc4d05a",
	"flowShift scanlines ball at 0.15": "dfb66eee9d87c00b",
	"flowShift scanlines ball at 0.4": "2f9cadae373afd2d",
	"flowShift scanlines ball at 0.85": "dfb66eee9d87c00b",
	"flowShift scanlines ring at 0.15": "739aa3b3dba23f26",
	"flowShift scanlines ring at 0.4": "13f2eff905c7c9e5",
	"flowShift scanlines ring at 0.85": "739aa3b3dba23f26",
	"flowShift scanlines globe at 0.15": "d894f8e2d1c566a6",
	"flowShift scanlines globe at 0.4": "a0e6731fe532f28e",
	"flowShift scanlines globe at 0.85": "d894f8e2d1c566a6",
	"flowShift scanlines cross at 0.15": "062bc061befa96f4",
	"flowShift scanlines cross at 0.4": "2621ee1271a5df36",
	"flowShift scanlines cross at 0.85": "062bc061befa96f4",
	"flowShift scanlines polygon at 0.15": "058b43d2863bc998",
	"flowShift scanlines polygon at 0.4": "9bf2011b82d7bd21",
	"flowShift scanlines polygon at 0.85": "058b43d2863bc998",
	"flowShift scanlines star at 0.15": "2a9c9d934d379a05",
	"flowShift scanlines star at 0.4": "30f3415596d9c01f",
	"flowShift scanlines star at 0.85": "2a9c9d934d379a05",
	"flowShift scanlines heart at 0.15": "1a8470ca0c98f614",
	"flowShift scanlines heart at 0.4": "42965e843d970f8f",
	"flowShift scanlines heart at 0.85": "1a8470ca0c98f614",
	"flowShift scanlines letter at 0.15": "2fb59c4766b85e5d",
	"flowShift scanlines letter at 0.4": "e602393e834a9ccf",
	"flowShift scanlines letter at 0.85": "2fb59c4766b85e5d",
	"flowShift scanlines spiral at 0.15": "13b2fc91ffec28db",
	"flowShift scanlines spiral at 0.4": "7e0231f31864330b",
	"flowShift scanlines spiral at 0.85": "13b2fc91ffec28db",
	"flowShift scanlines tunnel at 0.15": "db553513d9707704",
	"flowShift scanlines tunnel at 0.4": "4ac5160190a1d7e1",
	"flowShift scanlines tunnel at 0.85": "db553513d9707704",
	"flowShift scanlines boxes at 0.15": "e6c58b09ff9c64d6",
	"flowShift scanlines boxes at 0.4": "b26bdb69f48e5923",
	"flowShift scanlines boxes at 0.85": "e6c58b09ff9c64d6",
	"flowShift scanlines floor at 0.15": "70ffffd25beb0c07",
	"flowShift scanlines floor at 0.4": "79b2017976b369e8",
	"flowShift scanlines floor at 0.85": "70ffffd25beb0c07",
	"flowShift scanlines hills at 0.15": "0ddbd0e95c16b196",
	"flowShift scanlines hills at 0.4": "f9edfde9e76eba1f",
	"flowShift scanlines hills at 0.85": "0ddbd0e95c16b196",
	"flowShift scanlines trace at 0.15": "3358711d2c5c22f7",
	"flowShift scanlines trace at 0.4": "7957966369562ed3",
	"flowShift scanlines trace at 0.85": "3358711d2c5c22f7",
	"flowShift scanlines waves at 0.15": "74aaa78cb742b9b2",
	"flowShift scanlines waves at 0.4": "5924b2aadb695282",
	"flowShift scanlines waves at 0.85": "74aaa78cb742b9b2",
	"flowShift scanlines ramp at 0.15": "21ed24320bdd099e",
	"flowShift scanlines ramp at 0.4": "98cf2611eca1ca22",
	"flowShift scanlines ramp at 0.85": "21ed24320bdd099e",
	"flowShift scanlines bars at 0.15": "f5d1d19c46ba3899",
	"flowShift scanlines bars at 0.4": "d1243ad84cfb0142",
	"flowShift scanlines bars at 0.85": "f5d1d19c46ba3899",
	"flowShift scanlines slashes at 0.15": "1cfc8453a859ac1a",
	"flowShift scanlines slashes at 0.4": "c02b0cbf41e8ec0f",
	"flowShift scanlines slashes at 0.85": "1cfc8453a859ac1a",
	"flowShift scanlines stars at 0.15": "01a537fa02e52339",
	"flowShift scanlines stars at 0.4": "b985d610e9fd6eb8",
	"flowShift scanlines stars at 0.85": "01a537fa02e52339",
	"flowShift scanlines clock at 0.15": "87bc4fe6cefc35cc",
	"flowShift scanlines clock at 0.4": "2aa65ffe21db9e3c",
	"flowShift scanlines clock at 0.85": "87bc4fe6cefc35cc",
	"flowShift scanlines grid at 0.15": "135c604baae3afce",
	"flowShift scanlines grid at 0.4": "1db4cec5984615fc",
	"flowShift scanlines grid at 0.85": "135c604baae3afce",
	"everything that passes over scanlines at 0.15": "295e724d6c942218",
	"everything that passes over scanlines at 0.4": "b4cea1bddc299045",
	"everything that passes over scanlines at 0.85": "295e724d6c942218",
	"setting scanlines.pictures size at 0.15": "8a15977208eef426",
	"setting scanlines.pictures size at 0.4": "18fef0ac24f5b6bd",
	"setting scanlines.pictures size at 0.85": "8a15977208eef426",
	"setting scanlines.pictures thickness, number 1 at 0.15": "fc7328d247fc8c1e",
	"setting scanlines.pictures thickness at 0.15": "ebd239496946ec2a",
	"setting scanlines.pictures thickness, number 1 at 0.4": "eaaca26038b855af",
	"setting scanlines.pictures thickness at 0.4": "db3ccbf2f10fc3ee",
	"setting scanlines.pictures thickness, number 1 at 0.85": "fc7328d247fc8c1e",
	"setting scanlines.pictures thickness at 0.85": "ebd239496946ec2a",
	"setting scanlines.pictures angle, number 1 at 0.15": "3b0b8d115f5882a7",
	"setting scanlines.pictures angle at 0.15": "9dfc6d6dd8e88ad9",
	"setting scanlines.pictures angle, number 1 at 0.4": "1f84a21f99c01ffe",
	"setting scanlines.pictures angle at 0.4": "07e0898965fbf3d9",
	"setting scanlines.pictures angle, number 1 at 0.85": "3b0b8d115f5882a7",
	"setting scanlines.pictures angle at 0.85": "9dfc6d6dd8e88ad9",
	"setting scanlines.pictures strength at 0.15": "b718f01326dd3f91",
	"setting scanlines.pictures strength at 0.4": "7d646d67d675038d",
	"setting scanlines.pictures strength at 0.85": "b718f01326dd3f91",
	"setting scanlines.pictures fade at 0.15": "afe4b11116534dae",
	"setting scanlines.pictures fade at 0.4": "f5066b20adaa3e67",
	"setting scanlines.pictures fade at 0.85": "afe4b11116534dae",
	"setting scanlines.pictures stretch at 0.15": "61c68a91735a7ba6",
	"setting scanlines.pictures stretch at 0.4": "51be4adb861c8c26",
	"setting scanlines.pictures stretch at 0.85": "61c68a91735a7ba6",
	"setting scanlines.pictures x at 0.15": "4e633b9941f016b3",
	"setting scanlines.pictures x at 0.4": "30c08852e2bf6cc5",
	"setting scanlines.pictures x at 0.85": "4e633b9941f016b3",
	"setting scanlines.pictures y at 0.15": "fb51d147e57aa4fe",
	"setting scanlines.pictures y at 0.4": "ef5ad2796c73354d",
	"setting scanlines.pictures y at 0.85": "fb51d147e57aa4fe",
	"setting scanlines.strokes x at 0.15": "5ed4453382c3515b",
	"setting scanlines.strokes x at 0.4": "c514891e18c21452",
	"setting scanlines.strokes x at 0.85": "5ed4453382c3515b",
	"setting scanlines.strokes width at 0.15": "b67cc40d499fc87a",
	"setting scanlines.strokes width at 0.4": "0b59b244ddc80891",
	"setting scanlines.strokes width at 0.85": "b67cc40d499fc87a",
	"setting scanlines.strokes drop at 0.15": "861180b70c4e4949",
	"setting scanlines.strokes drop at 0.4": "5509c43348963bec",
	"setting scanlines.strokes drop at 0.85": "861180b70c4e4949",
	"setting scanlines.strokes strength at 0.15": "ea99920250a3ffe2",
	"setting scanlines.strokes strength at 0.4": "0daaf2c87d11ba03",
	"setting scanlines.strokes strength at 0.85": "ea99920250a3ffe2",
	"setting scanlines.bands y at 0.15": "2dc5eddb826a24e3",
	"setting scanlines.bands y at 0.4": "798d67a5b3db8c9a",
	"setting scanlines.bands y at 0.85": "2dc5eddb826a24e3",
	"setting scanlines.bands height at 0.15": "ace150fd9264a4ab",
	"setting scanlines.bands height at 0.4": "1c5098712699f356",
	"setting scanlines.bands height at 0.85": "ace150fd9264a4ab",
	"setting scanlines.bands strength at 0.15": "271bfddcbdf8e844",
	"setting scanlines.bands strength at 0.4": "6fb9bbf5f707c123",
	"setting scanlines.bands strength at 0.85": "271bfddcbdf8e844",
	"setting scanlines.faults y at 0.15": "dbd8c6b970e46c23",
	"setting scanlines.faults y at 0.4": "22b1cf397166d45e",
	"setting scanlines.faults y at 0.85": "dbd8c6b970e46c23",
	"setting scanlines.faults height at 0.15": "c04d622b25b20f0d",
	"setting scanlines.faults height at 0.4": "1577da5c40be98b3",
	"setting scanlines.faults height at 0.85": "c04d622b25b20f0d",
	"setting scanlines.faults slide at 0.15": "6a0545493675c1bc",
	"setting scanlines.faults slide at 0.4": "3f0568eed2685ffe",
	"setting scanlines.faults slide at 0.85": "6a0545493675c1bc",
	"setting scanlines.faults tear at 0.15": "c0f3f3bed9fdadfa",
	"setting scanlines.faults tear at 0.4": "94fa0fa632bc7a22",
	"setting scanlines.faults tear at 0.85": "c0f3f3bed9fdadfa",
	"setting scanlines.ghosts strength at 0.15": "8dda79159e801a81",
	"setting scanlines.ghosts strength at 0.4": "dea68dc6ef449d68",
	"setting scanlines.ghosts strength at 0.85": "8dda79159e801a81",
	"setting scanlines.ghosts x at 0.15": "0f4903c869e0d4ef",
	"setting scanlines.ghosts x at 0.4": "963f7fbf6c95f2ab",
	"setting scanlines.ghosts x at 0.85": "0f4903c869e0d4ef",
	"setting scanlines.ghosts y at 0.15": "031a22d0aac0dd4d",
	"setting scanlines.ghosts y at 0.4": "a8bdb0104b4758ab",
	"setting scanlines.ghosts y at 0.85": "031a22d0aac0dd4d",
	"setting scanlines.ghosts lag at 0.15": "8448947c120005f4",
	"setting scanlines.ghosts lag at 0.4": "0a61e483da87fa89",
	"setting scanlines.ghosts lag at 0.85": "8448947c120005f4",
	"kind growth at 0.15": "a67b2cc5b6ecf1f5",
	"kind growth at 0.4": "4120c6041071f23f",
	"kind growth at 0.85": "a67b2cc5b6ecf1f5",
	"setting growth.bedSize at 0.15": "0e23ccc075509f4d",
	"setting growth.bedSize at 0.4": "7c5a573435a41767",
	"setting growth.bedSize at 0.85": "0e23ccc075509f4d",
	"setting growth.asideShare at 0.15": "d798845a1513351e",
	"setting growth.asideShare at 0.4": "f03c3f5d99a5b813",
	"setting growth.asideShare at 0.85": "d798845a1513351e",
	"setting growth.slantShare at 0.15": "6a65126e8bd645f1",
	"setting growth.slantShare at 0.4": "ee5ac58947290fbb",
	"setting growth.slantShare at 0.85": "6a65126e8bd645f1",
	"setting growth.grown at 0.15": "d798845a1513351e",
	"setting growth.grown at 0.4": "dac8c0c44e9a3dd1",
	"setting growth.grown at 0.85": "d798845a1513351e",
	"setting growth.rodAmount at 0.15": "5de7962526fdaaab",
	"setting growth.rodAmount at 0.4": "c4fb64e956d337c7",
	"setting growth.rodAmount at 0.85": "5de7962526fdaaab",
	"setting growth.colorStray at 0.15": "caf6d52c492b7e98",
	"setting growth.colorStray at 0.4": "e05bec2c297c38f6",
	"setting growth.colorStray at 0.85": "caf6d52c492b7e98",
	"setting growth.calmShare at 0.15": "20f31080f4b3b82b",
	"setting growth.calmShare at 0.4": "feeea57757ff2269",
	"setting growth.calmShare at 0.85": "20f31080f4b3b82b",
	"setting growth.glintStrength at 0.15": "2b2a41ab7ca3b154",
	"setting growth.glintStrength at 0.4": "91878bd8ab2219e9",
	"setting growth.glintStrength at 0.85": "2b2a41ab7ca3b154",
	"setting growth.glintLength at 0.15": "8343952945409528",
	"setting growth.glintLength at 0.4": "816167441b57be1c",
	"setting growth.glintLength at 0.85": "8343952945409528",
	"setting growth.bedStray at 0.15": "422ad8389691df27",
	"setting growth.bedStray at 0.4": "a766f174b89987e3",
	"setting growth.bedStray at 0.85": "422ad8389691df27",
	"setting growth.flatness at 0.15": "bcea5fb48b163e5a",
	"setting growth.flatness at 0.4": "47d4d4b251da8cfe",
	"setting growth.flatness at 0.85": "bcea5fb48b163e5a",
	"setting growth.gradientHold at 0.15": "7fc297e4b788ce54",
	"setting growth.gradientHold at 0.4": "f0875a897a63b9df",
	"setting growth.gradientHold at 0.85": "7fc297e4b788ce54",
	"setting growth.gradientTilt at 0.15": "0d5d6cfed2497707",
	"setting growth.gradientTilt at 0.4": "6c926082cc4cda06",
	"setting growth.gradientTilt at 0.85": "0d5d6cfed2497707",
	"kind splitColor at 0.15": "f6437ae4dde65b65",
	"kind splitColor at 0.4": "541fde1f19db709d",
	"kind splitColor at 0.85": "f6437ae4dde65b65",
	"setting split.finerBy at 0.15": "90b2174ac054a0e9",
	"setting split.finerBy at 0.4": "ab96ee83340c4236",
	"setting split.finerBy at 0.85": "90b2174ac054a0e9",
	"setting split.smallerBy at 0.15": "52f90590bbb6acb2",
	"setting split.smallerBy at 0.4": "0883c0a53a4188ae",
	"setting split.smallerBy at 0.85": "52f90590bbb6acb2",
	"setting split.distance at 0.15": "f0abc4479aa350fa",
	"setting split.distance at 0.4": "c61f01e7345e5ba9",
	"setting split.distance at 0.85": "f0abc4479aa350fa",
	"setting split.angle at 0.15": "6226fbfdcb7e2d62",
	"setting split.angle at 0.4": "c65a0f0b9d89338d",
	"setting split.angle at 0.85": "6226fbfdcb7e2d62",
	"setting split.fan at 0.15": "3d0b6a95de374a01",
	"setting split.fan at 0.4": "36269ec1f5d64526",
	"setting split.fan at 0.85": "3d0b6a95de374a01",
	"setting split.twist at 0.15": "ece2c389cdb1ea65",
	"setting split.twist at 0.4": "2b510a90c49a41bc",
	"setting split.twist at 0.85": "ece2c389cdb1ea65",
	"setting split.lineAngle at 0.15": "b0dde56049be243f",
	"setting split.lineAngle at 0.4": "e139043df81c6e33",
	"setting split.lineAngle at 0.85": "b0dde56049be243f",
	"setting split.lineBend at 0.15": "c2527a80399a7448",
	"setting split.lineBend at 0.4": "385b591efe07200f",
	"setting split.lineBend at 0.85": "c2527a80399a7448",
	"setting split.angularity at 0.15": "c10188300fce07b3",
	"setting split.angularity at 0.4": "6c67d6fdc85e0b68",
	"setting split.angularity at 0.85": "c10188300fce07b3",
	"setting split.cornerCount at 0.15": "95a352375998e5b8",
	"setting split.cornerCount at 0.4": "1537093b27f1e639",
	"setting split.cornerCount at 0.85": "95a352375998e5b8",
	"setting split.crowding at 0.15": "b7744773169fdbda",
	"setting split.crowding at 0.4": "698322175b6dfa58",
	"setting split.crowding at 0.85": "b7744773169fdbda",
	"setting split.raggedness at 0.15": "8f3054d590f3acb4",
	"setting split.raggedness at 0.4": "641b6199f631a6d1",
	"setting split.raggedness at 0.85": "8f3054d590f3acb4",
	"setting split.wring at 0.15": "ffab13277e53ce7b",
	"setting split.wring at 0.4": "25fd8b9dc87b800a",
	"setting split.wring at 0.85": "ffab13277e53ce7b",
	"setting split.rippleDepth at 0.15": "9c44589cd506a909",
	"setting split.rippleDepth at 0.4": "865f5849ad3c0cd7",
	"setting split.rippleDepth at 0.85": "9c44589cd506a909",
	"setting split.rippleCount at 0.15": "1dded03707da6927",
	"setting split.rippleCount at 0.4": "7e3457f585dbb880",
	"setting split.rippleCount at 0.85": "1dded03707da6927",
	"setting split.slipDistance at 0.15": "c254e13b18941bc0",
	"setting split.slipDistance at 0.4": "4f699dccdc353475",
	"setting split.slipDistance at 0.85": "c254e13b18941bc0",
	"setting split.slipCount at 0.15": "e2ac3e42ad5bf620",
	"setting split.slipCount at 0.4": "6eb159ec4ea76927",
	"setting split.slipCount at 0.85": "e2ac3e42ad5bf620",
	"setting split.turnLag at 0.15": "ca7fdbbba355cedd",
	"setting split.turnLag at 0.4": "ad851730a9b2f251",
	"setting split.turnLag at 0.85": "ca7fdbbba355cedd",
	"setting split.looseShare at 0.15": "b43d098fb3d5c996",
	"setting split.looseShare at 0.4": "705555ab3fbb335a",
	"setting split.looseShare at 0.85": "b43d098fb3d5c996",
	"setting split.looseAngle at 0.15": "680defa1b8802c35",
	"setting split.looseAngle at 0.4": "fb6376932ee97b76",
	"setting split.looseAngle at 0.85": "680defa1b8802c35",
	"setting split.looseReach at 0.15": "58edb95e7d0db917",
	"setting split.looseReach at 0.4": "0d919cc1daaac146",
	"setting split.looseReach at 0.85": "58edb95e7d0db917",
	"setting split.looseGather at 0.15": "ba7722a82aa55dde",
	"setting split.looseGather at 0.4": "5488d1d7a29195e1",
	"setting split.looseGather at 0.85": "ba7722a82aa55dde",
	"setting split.pieceLength at 0.15": "9e8767a182b56924",
	"setting split.pieceLength at 0.4": "72652637e0bbad53",
	"setting split.pieceLength at 0.85": "9e8767a182b56924",
	"setting split.pieceSpin at 0.15": "06bc3f2650e0fc1c",
	"setting split.pieceSpin at 0.4": "c6fff79c4149aa0d",
	"setting split.pieceSpin at 0.85": "06bc3f2650e0fc1c",
	"setting split.pieceLoss at 0.15": "319c0fcd1430b7e4",
	"setting split.pieceLoss at 0.4": "e283d45cd220d000",
	"setting split.pieceLoss at 0.85": "319c0fcd1430b7e4",
	"setting split.figures size at 0.15": "7f20c7bd884102a0",
	"setting split.figures size at 0.4": "b712197c38b19f29",
	"setting split.figures size at 0.85": "7f20c7bd884102a0",
	"setting split.figures turn at 0.15": "d5cec8ea38cbf8f7",
	"setting split.figures turn at 0.4": "2e07af1469e778dc",
	"setting split.figures turn at 0.85": "d5cec8ea38cbf8f7",
	"setting split.figures tilt at 0.15": "b2163a7bcbaec355",
	"setting split.figures tilt at 0.4": "d5026d428a837226",
	"setting split.figures tilt at 0.85": "b2163a7bcbaec355",
	"setting split.figures angle at 0.15": "54d085f67ec9fe8e",
	"setting split.figures angle at 0.4": "f0694ebcb871732e",
	"setting split.figures angle at 0.85": "54d085f67ec9fe8e",
	"setting split.figures lineScale at 0.15": "032aae499ebf8cd5",
	"setting split.figures lineScale at 0.4": "7747de5aa8abd2e7",
	"setting split.figures lineScale at 0.85": "032aae499ebf8cd5",
	"setting split.figures x at 0.15": "2e4442c057a031fc",
	"setting split.figures x at 0.4": "b87caff87f4530a8",
	"setting split.figures x at 0.85": "2e4442c057a031fc",
	"setting split.figures y at 0.15": "51f97f5f9a4fc284",
	"setting split.figures y at 0.4": "26489b1fa2df66a9",
	"setting split.figures y at 0.85": "51f97f5f9a4fc284",
	"kind lightBars at 0.15": "3d6f877507ae3e1b",
	"kind lightBars at 0.4": "46e9242111d602aa",
	"kind lightBars at 0.85": "3d6f877507ae3e1b",
	"setting lightBars.length at 0.15": "7ffaff4f58821694",
	"setting lightBars.length at 0.4": "56e7815b30f0a365",
	"setting lightBars.length at 0.85": "7ffaff4f58821694",
	"setting lightBars.width at 0.15": "576d22117ef5ff68",
	"setting lightBars.width at 0.4": "3a385d033a75d1f5",
	"setting lightBars.width at 0.85": "576d22117ef5ff68",
	"setting lightBars.spread at 0.15": "197df22d19ec93d7",
	"setting lightBars.spread at 0.4": "3e3e82f06a5e2f73",
	"setting lightBars.spread at 0.85": "197df22d19ec93d7",
	"setting lightBars.brightness at 0.15": "44d55f4a1a15aaab",
	"setting lightBars.brightness at 0.4": "ac9e9734e1fe83c2",
	"setting lightBars.brightness at 0.85": "44d55f4a1a15aaab",
	"setting lightBars.colorSpan at 0.15": "4d3e06c8d07ee731",
	"setting lightBars.colorSpan at 0.4": "b0ebb52bfb7bd329",
	"setting lightBars.colorSpan at 0.85": "4d3e06c8d07ee731",
	"setting lightBars.slide at 0.15": "00a1887b1c82e47a",
	"setting lightBars.slide at 0.4": "14db3a8a7821af66",
	"setting lightBars.slide at 0.85": "00a1887b1c82e47a",
	"setting lightBars.darkShare at 0.15": "bd557aa1f44a2143",
	"setting lightBars.darkShare at 0.4": "854b7a22eea32d16",
	"setting lightBars.darkShare at 0.85": "bd557aa1f44a2143",
	"setting lightBars.sideFade at 0.15": "e40d427adf4e0310",
	"setting lightBars.sideFade at 0.4": "2535fc90036de59e",
	"setting lightBars.sideFade at 0.85": "e40d427adf4e0310",
	"setting lightBars.endFade at 0.15": "c10af436f00b071b",
	"setting lightBars.endFade at 0.4": "0a753ff276534983",
	"setting lightBars.endFade at 0.85": "c10af436f00b071b",
	"setting lightBars.edgeStrength at 0.15": "73f3cac0905988a7",
	"setting lightBars.edgeStrength at 0.4": "51132889adc43eac",
	"setting lightBars.edgeStrength at 0.85": "73f3cac0905988a7",
	"setting lightBars.twist at 0.15": "fabdf9192edeb5f8",
	"setting lightBars.twist at 0.4": "5ee40da15de636e9",
	"setting lightBars.twist at 0.85": "fabdf9192edeb5f8",
	"setting lightBars.climb at 0.15": "c119678a1841917a",
	"setting lightBars.climb at 0.4": "ff93a9f9270c0ff2",
	"setting lightBars.climb at 0.85": "c119678a1841917a",
	"setting lightBars.waveDepth at 0.15": "bc0899bfd815f984",
	"setting lightBars.waveDepth at 0.4": "8be95eb9dbefbdf4",
	"setting lightBars.waveDepth at 0.85": "bc0899bfd815f984",
	"setting lightBars.waveCount at 0.15": "82f15102182add07",
	"setting lightBars.waveCount at 0.4": "63144cc58f6206b6",
	"setting lightBars.waveCount at 0.85": "82f15102182add07",
	"setting lightBars.stagger at 0.15": "22d1f533f69d7496",
	"setting lightBars.stagger at 0.4": "fa9588941bd4eab9",
	"setting lightBars.stagger at 0.85": "22d1f533f69d7496",
	"setting lightBars.taper at 0.15": "8d841a3ad2ee715a",
	"setting lightBars.taper at 0.4": "05139dd5e5d2dccc",
	"setting lightBars.taper at 0.85": "8d841a3ad2ee715a",
	"setting lightBars.cutShare at 0.15": "a616b5436ae40349",
	"setting lightBars.cutShare at 0.4": "c030e78871fa4d12",
	"setting lightBars.cutShare at 0.85": "a616b5436ae40349",
	"setting lightBars.cutStep at 0.15": "f43b282c31d81fb1",
	"setting lightBars.cutStep at 0.4": "e9905ef319c4857c",
	"setting lightBars.cutStep at 0.85": "f43b282c31d81fb1",
	"setting lightBars.grainStrength at 0.15": "98110acf3d9e44af",
	"setting lightBars.grainStrength at 0.4": "a52727f9f13ef13a",
	"setting lightBars.grainStrength at 0.85": "98110acf3d9e44af",
	"setting lightBars.grainSize at 0.15": "d4b16055456ae494",
	"setting lightBars.grainSize at 0.4": "0b4ecc6427c5ff2d",
	"setting lightBars.grainSize at 0.85": "d4b16055456ae494",
	"setting lightBars.rows length at 0.15": "0244502ac5fa6587",
	"setting lightBars.rows length at 0.4": "ea3abd52401cf572",
	"setting lightBars.rows length at 0.85": "0244502ac5fa6587",
	"setting lightBars.rows width at 0.15": "21154ee6466980ab",
	"setting lightBars.rows width at 0.4": "0b60084deff9f49d",
	"setting lightBars.rows width at 0.85": "21154ee6466980ab",
	"setting lightBars.rows spread at 0.15": "0eb2b6ac05618301",
	"setting lightBars.rows spread at 0.4": "6044188df1b718bf",
	"setting lightBars.rows spread at 0.85": "0eb2b6ac05618301",
	"setting lightBars.rows angle at 0.15": "f0b871ac843324d1",
	"setting lightBars.rows angle at 0.4": "ea85dd4b27165e51",
	"setting lightBars.rows angle at 0.85": "f0b871ac843324d1",
	"setting lightBars.rows strength at 0.15": "d9dc29500a217502",
	"setting lightBars.rows strength at 0.4": "8ae565b6e3f11707",
	"setting lightBars.rows strength at 0.85": "d9dc29500a217502",
	"setting lightBars.rows colorShift at 0.15": "b26d870267fa40f0",
	"setting lightBars.rows colorShift at 0.4": "e9313e7d58638b85",
	"setting lightBars.rows colorShift at 0.85": "b26d870267fa40f0",
	"setting lightBars.rows countScale at 0.15": "8ec924aff2335dde",
	"setting lightBars.rows countScale at 0.4": "bba64163541a3b16",
	"setting lightBars.rows countScale at 0.85": "8ec924aff2335dde",
	"setting lightBars.rows inset at 0.15": "b2a98e66c2a3d4f5",
	"setting lightBars.rows inset at 0.4": "59836589bfe00066",
	"setting lightBars.rows inset at 0.85": "b2a98e66c2a3d4f5",
	"setting lightBars.rows x at 0.15": "5945a60beb53f529",
	"setting lightBars.rows x at 0.4": "064bedef4f673015",
	"setting lightBars.rows x at 0.85": "5945a60beb53f529",
	"setting lightBars.rows y at 0.15": "03c59ea64f41ac16",
	"setting lightBars.rows y at 0.4": "665055a2976a4f86",
	"setting lightBars.rows y at 0.85": "03c59ea64f41ac16",
	"kind glassLights at 0.15": "bc698a8ec0188216",
	"kind glassLights at 0.4": "601b3456ed0e8a10",
	"kind glassLights at 0.85": "bc698a8ec0188216",
	"setting glassLights.scale at 0.15": "a479e71b78902173",
	"setting glassLights.scale at 0.4": "62569e6c54bea8d3",
	"setting glassLights.scale at 0.85": "a479e71b78902173",
	"setting glassLights.brightness at 0.15": "e38a553222045986",
	"setting glassLights.brightness at 0.4": "1a3e0159ba6aab61",
	"setting glassLights.brightness at 0.85": "e38a553222045986",
	"setting glassLights.rimWidth at 0.15": "2da065e4ea4f1e23",
	"setting glassLights.rimWidth at 0.4": "400dfb18f5589a5e",
	"setting glassLights.rimWidth at 0.85": "2da065e4ea4f1e23",
	"setting glassLights.litShare at 0.15": "9f7dfe18b8e8a01f",
	"setting glassLights.litShare at 0.4": "75d5be5ba877dabf",
	"setting glassLights.litShare at 0.85": "9f7dfe18b8e8a01f",
	"setting glassLights.split at 0.15": "606dcbe30c8cb82e",
	"setting glassLights.split at 0.4": "6bf8bd75a442af21",
	"setting glassLights.split at 0.85": "606dcbe30c8cb82e",
	"setting glassLights.filmBands at 0.15": "59054c2925c8dabd",
	"setting glassLights.filmBands at 0.4": "d20490951c95fb2f",
	"setting glassLights.filmBands at 0.85": "59054c2925c8dabd",
	"setting glassLights.film at 0.15": "31aefc87612099c7",
	"setting glassLights.film at 0.4": "80b645097221555f",
	"setting glassLights.film at 0.85": "31aefc87612099c7",
	"setting glassLights.echoStrength at 0.15": "bbd880827e023082",
	"setting glassLights.echoStrength at 0.4": "edae42722f265c5e",
	"setting glassLights.echoStrength at 0.85": "bbd880827e023082",
	"setting glassLights.lopsided at 0.15": "d13fe8f0aeafcc1b",
	"setting glassLights.lopsided at 0.4": "814764048257f310",
	"setting glassLights.lopsided at 0.85": "d13fe8f0aeafcc1b",
	"setting glassLights.glow at 0.15": "3fa683c93eb9348e",
	"setting glassLights.glow at 0.4": "741521ab94a6905f",
	"setting glassLights.glow at 0.85": "3fa683c93eb9348e",
	"setting glassLights.sparkAmount at 0.15": "50778f86afcae3f2",
	"setting glassLights.sparkAmount at 0.4": "b65e5173f3124e4a",
	"setting glassLights.sparkAmount at 0.85": "50778f86afcae3f2",
	"setting glassLights.hazeStrength at 0.15": "821823908d1f7814",
	"setting glassLights.hazeStrength at 0.4": "542e5b74030f0c93",
	"setting glassLights.hazeStrength at 0.85": "821823908d1f7814",
	"setting glassLights.squash at 0.15": "2a3a028bf261b503",
	"setting glassLights.squash at 0.4": "3316f2ace5137031",
	"setting glassLights.squash at 0.85": "2a3a028bf261b503",
	"setting glassLights.angularity at 0.15": "73f7c13b9f76bfcb",
	"setting glassLights.angularity at 0.4": "e1ab7988f54880a1",
	"setting glassLights.angularity at 0.85": "73f7c13b9f76bfcb",
	"setting glassLights.wobbleDepth at 0.15": "4f38268415dadc76",
	"setting glassLights.wobbleDepth at 0.4": "4b41f31ef8435179",
	"setting glassLights.wobbleDepth at 0.85": "4f38268415dadc76",
	"setting glassLights.swirl at 0.15": "b8169c4ff59ea0ab",
	"setting glassLights.swirl at 0.4": "9e43f3b0a1878625",
	"setting glassLights.swirl at 0.85": "b8169c4ff59ea0ab",
	"setting glassLights.trailStep at 0.15": "e9e3328314f4a483",
	"setting glassLights.trailStep at 0.4": "c65255accc262588",
	"setting glassLights.trailStep at 0.85": "e9e3328314f4a483",
	"setting glassLights.drift at 0.15": "f8b87b338549bb38",
	"setting glassLights.drift at 0.4": "38f539bb8c6fcd27",
	"setting glassLights.drift at 0.85": "f8b87b338549bb38",
	"setting glassLights.grainStrength at 0.15": "816c0faa4074f7c0",
	"setting glassLights.grainStrength at 0.4": "13720aec0c6ddc56",
	"setting glassLights.grainStrength at 0.85": "816c0faa4074f7c0",
	"setting glassLights.grainSize at 0.15": "9d3415067d9b892e",
	"setting glassLights.grainSize at 0.4": "3d92f71ae6e6e863",
	"setting glassLights.grainSize at 0.85": "9d3415067d9b892e",
	"setting glassLights.pieces size at 0.15": "7fb01e09bdea5bf8",
	"setting glassLights.pieces size at 0.4": "c5b1d3e17036019f",
	"setting glassLights.pieces size at 0.85": "7fb01e09bdea5bf8",
	"setting glassLights.pieces strength at 0.15": "d1c02dbd05b7cf9c",
	"setting glassLights.pieces strength at 0.4": "ceb817bdeb2a6484",
	"setting glassLights.pieces strength at 0.85": "d1c02dbd05b7cf9c",
	"setting glassLights.pieces film at 0.15": "69cf6fda2c1df935",
	"setting glassLights.pieces film at 0.4": "828ad028f8f1bb74",
	"setting glassLights.pieces film at 0.85": "69cf6fda2c1df935",
	"setting glassLights.pieces angle at 0.15": "4ae54512eaf4ac8b",
	"setting glassLights.pieces angle at 0.4": "7fb4163662d5f6d4",
	"setting glassLights.pieces angle at 0.85": "4ae54512eaf4ac8b",
	"setting glassLights.pieces colorShift at 0.15": "36b4610a14f810f1",
	"setting glassLights.pieces colorShift at 0.4": "68c51c7b1866b4ba",
	"setting glassLights.pieces colorShift at 0.85": "36b4610a14f810f1",
	"setting glassLights.pieces rim at 0.15": "e8c9b84ec9614783",
	"setting glassLights.pieces rim at 0.4": "1710aca25d176784",
	"setting glassLights.pieces rim at 0.85": "e8c9b84ec9614783",
	"setting glassLights.pieces x at 0.15": "ba230ec4ddcba1f4",
	"setting glassLights.pieces x at 0.4": "47e75518368d1690",
	"setting glassLights.pieces x at 0.85": "ba230ec4ddcba1f4",
	"setting glassLights.pieces y at 0.15": "ae80c95d8031b15e",
	"setting glassLights.pieces y at 0.4": "7a3c708458ac6bc7",
	"setting glassLights.pieces y at 0.85": "ae80c95d8031b15e",
	"setting glassLights.turn at 0.15": "927869571958aa5a",
	"setting glassLights.turn at 0.4": "cb2c6d6ec7a40468",
	"setting glassLights.turn at 0.85": "927869571958aa5a",
	"setting glassLights.pieces turn at 0.15": "67539dd8b7449782",
	"setting glassLights.pieces turn at 0.4": "02ba3ccf3b3126ff",
	"setting glassLights.pieces turn at 0.85": "67539dd8b7449782",
	"kind ascii at 0.15": "841636505afe9d1b",
	"kind ascii at 0.4": "4a9e49a7c55e5d5b",
	"kind ascii at 0.85": "841636505afe9d1b",
	"setting ascii.characterScale at 0.15": "6cf172bbf71ba8c6",
	"setting ascii.characterScale at 0.4": "62aaa59d836c8844",
	"setting ascii.characterScale at 0.85": "6cf172bbf71ba8c6",
	"setting ascii.letterSpacing at 0.15": "5b5f91a7475797ff",
	"setting ascii.letterSpacing at 0.4": "1ac1c8a4809bf9b8",
	"setting ascii.letterSpacing at 0.85": "5b5f91a7475797ff",
	"setting ascii.lineSpacing at 0.15": "35a0a4902065a1ba",
	"setting ascii.lineSpacing at 0.4": "e0a83793d09ee0f8",
	"setting ascii.lineSpacing at 0.85": "35a0a4902065a1ba",
	"setting ascii.swell at 0.15": "913347dbeb783174",
	"setting ascii.swell at 0.4": "96fe1b8f2ceaedf5",
	"setting ascii.swell at 0.85": "913347dbeb783174",
	"setting ascii.unrest at 0.15": "f192f2ef6628757e",
	"setting ascii.unrest at 0.4": "548b5816820c3c99",
	"setting ascii.unrest at 0.85": "f192f2ef6628757e",
	"setting ascii.contrast at 0.15": "d2b3f76c5f40917e",
	"setting ascii.contrast at 0.4": "4372ee220e102166",
	"setting ascii.contrast at 0.85": "d2b3f76c5f40917e",
	"setting ascii.brightness at 0.15": "a4cc39f7fa8d62ef",
	"setting ascii.brightness at 0.4": "e3f17dc35f2b1237",
	"setting ascii.brightness at 0.85": "a4cc39f7fa8d62ef",
	"setting ascii.fade at 0.15": "4f5e62960f3324ee",
	"setting ascii.fade at 0.4": "3926599337a2b48c",
	"setting ascii.fade at 0.85": "4f5e62960f3324ee",
	"setting ascii.backlight at 0.15": "554b1c6d7c9cd536",
	"setting ascii.backlight at 0.4": "40bd484d46759ab7",
	"setting ascii.backlight at 0.85": "554b1c6d7c9cd536",
	"setting ascii.glowStrength at 0.15": "76f984e6ee619b53",
	"setting ascii.glowStrength at 0.4": "9c250ed76cfa692c",
	"setting ascii.glowStrength at 0.85": "76f984e6ee619b53",
	"setting ascii.glowReach at 0.15": "f3ebf8bc0a213553",
	"setting ascii.glowReach at 0.4": "939cfe89044811fc",
	"setting ascii.glowReach at 0.85": "f3ebf8bc0a213553",
	"setting ascii.edgeStrength at 0.15": "a6c185db3810c481",
	"setting ascii.edgeStrength at 0.4": "0945bf57c989bcec",
	"setting ascii.edgeStrength at 0.85": "a6c185db3810c481",
	"setting ascii.dust at 0.15": "08dd4e47c0a661c4",
	"setting ascii.dust at 0.4": "6de6b5c54518a76e",
	"setting ascii.dust at 0.85": "08dd4e47c0a661c4",
	"setting ascii.loss at 0.15": "a6c1d9e3ab8b6d83",
	"setting ascii.loss at 0.4": "d23189129559ed5e",
	"setting ascii.loss at 0.85": "a6c1d9e3ab8b6d83",
	"setting ascii.glitch at 0.15": "ff499b0e7fd17bef",
	"setting ascii.glitch at 0.4": "db5f4f259ac78a72",
	"setting ascii.glitch at 0.85": "ff499b0e7fd17bef",
	"setting ascii.wave at 0.15": "b20e268be081a08b",
	"setting ascii.wave at 0.4": "0e94ec8600d2194e",
	"setting ascii.wave at 0.85": "b20e268be081a08b",
	"setting ascii.twist at 0.15": "09a6b586d100ee3d",
	"setting ascii.twist at 0.4": "8a1394ed7a44b0ae",
	"setting ascii.twist at 0.85": "09a6b586d100ee3d",
	"setting ascii.bulge at 0.15": "3f5581d207f2e722",
	"setting ascii.bulge at 0.4": "7e0b0816c683760a",
	"setting ascii.bulge at 0.85": "3f5581d207f2e722",
	"setting ascii.scenes size at 0.15": "5dd676386eb74352",
	"setting ascii.scenes size at 0.4": "2db8c735a2ae6042",
	"setting ascii.scenes size at 0.85": "5dd676386eb74352",
	"setting ascii.scenes strength at 0.15": "846452999afc3581",
	"setting ascii.scenes strength at 0.4": "598705a78d525e4c",
	"setting ascii.scenes strength at 0.85": "846452999afc3581",
	"setting ascii.scenes angle at 0.15": "851380b4d5c433de",
	"setting ascii.scenes angle at 0.4": "369ecd69fb680b35",
	"setting ascii.scenes angle at 0.85": "851380b4d5c433de",
	"setting ascii.scenes x at 0.15": "43fa00fa23cd78fd",
	"setting ascii.scenes x at 0.4": "ea7a159852c9931a",
	"setting ascii.scenes x at 0.85": "43fa00fa23cd78fd",
	"setting ascii.scenes y at 0.15": "f1ec2b492e03d22e",
	"setting ascii.scenes y at 0.4": "36f312f7059d3b2f",
	"setting ascii.scenes y at 0.85": "f1ec2b492e03d22e",
	"kind readouts at 0.15": "156858e66f5611e7",
	"kind readouts at 0.4": "9a44e0c6d2c3018f",
	"kind readouts at 0.85": "156858e66f5611e7",
	"setting readouts.detail at 0.15": "c73213c9a3d3b5a8",
	"setting readouts.detail at 0.4": "526ed4d6fee2e1a3",
	"setting readouts.detail at 0.85": "c73213c9a3d3b5a8",
	"setting readouts.zoom at 0.15": "fd7b5abc1cf4df50",
	"setting readouts.zoom at 0.4": "ec5c473790cc869e",
	"setting readouts.zoom at 0.85": "fd7b5abc1cf4df50",
	"setting readouts.accentShare at 0.15": "73eea491d16de641",
	"setting readouts.accentShare at 0.4": "f31e1631da774010",
	"setting readouts.accentShare at 0.85": "73eea491d16de641",
	"setting readouts.lineWeight at 0.15": "9d23143c6115c69f",
	"setting readouts.lineWeight at 0.4": "47bbc2de9a783794",
	"setting readouts.lineWeight at 0.85": "9d23143c6115c69f",
	"setting readouts.glowStrength at 0.15": "d35a9b2dfcd6eabe",
	"setting readouts.glowStrength at 0.4": "8ef84813812a67c5",
	"setting readouts.glowStrength at 0.85": "d35a9b2dfcd6eabe",
	"setting readouts.captions at 0.15": "a3376718f3df51ab",
	"setting readouts.captions at 0.4": "4b41ba421320b2cc",
	"setting readouts.captions at 0.85": "a3376718f3df51ab",
	"setting readouts.textSize at 0.15": "ec3215b4937b7a09",
	"setting readouts.textSize at 0.4": "450ec47ffaa3f190",
	"setting readouts.textSize at 0.85": "ec3215b4937b7a09",
	"setting readouts.numberSize at 0.15": "d00960a65df106ec",
	"setting readouts.numberSize at 0.4": "f60a2dbb127a0377",
	"setting readouts.numberSize at 0.85": "d00960a65df106ec",
	"setting readouts.gap at 0.15": "26cf90070e4b907f",
	"setting readouts.gap at 0.4": "035d8d7fa213bb7d",
	"setting readouts.gap at 0.85": "26cf90070e4b907f",
	"setting readouts.padding at 0.15": "a036345ae596ae89",
	"setting readouts.padding at 0.4": "a6682a77de88f541",
	"setting readouts.padding at 0.85": "a036345ae596ae89",
	"setting readouts.gridStrength at 0.15": "2751ff96676b9028",
	"setting readouts.gridStrength at 0.4": "d9c4acf14f5071a8",
	"setting readouts.gridStrength at 0.85": "2751ff96676b9028",
	"setting readouts.mixedGrounds at 0.15": "a3376718f3df51ab",
	"setting readouts.mixedGrounds at 0.4": "274fadb86b50ede8",
	"setting readouts.mixedGrounds at 0.85": "a3376718f3df51ab",
	"setting readouts.echoStep at 0.15": "7e23f96f973073c4",
	"setting readouts.echoStep at 0.4": "50b87968cc373d0b",
	"setting readouts.echoStep at 0.85": "7e23f96f973073c4",
	"setting readouts.overlap at 0.15": "955ead6aa97834dc",
	"setting readouts.overlap at 0.4": "2bbfe277f9fb1f5b",
	"setting readouts.overlap at 0.85": "955ead6aa97834dc",
	"setting readouts.wobble at 0.15": "55016eb71c288573",
	"setting readouts.wobble at 0.4": "3d77cdde54545a75",
	"setting readouts.wobble at 0.85": "55016eb71c288573",
	"setting readouts.stepped at 0.15": "1d4bbbffe95a1368",
	"setting readouts.stepped at 0.4": "d595d4ee8c3fdc0d",
	"setting readouts.stepped at 0.85": "1d4bbbffe95a1368",
	"setting readouts.twist at 0.15": "da9bb61c97c8c6a8",
	"setting readouts.twist at 0.4": "bdaaa81c03ddf8a6",
	"setting readouts.twist at 0.85": "da9bb61c97c8c6a8",
	"setting readouts.bulge at 0.15": "b4ef790d170c6848",
	"setting readouts.bulge at 0.4": "57f20a1b58dba1ec",
	"setting readouts.bulge at 0.85": "b4ef790d170c6848",
	"setting readouts.cards width at 0.15": "020cc38623c66b44",
	"setting readouts.cards width at 0.4": "8afea8a030707b67",
	"setting readouts.cards width at 0.85": "020cc38623c66b44",
	"setting readouts.cards height at 0.15": "0040b44e10e2ecac",
	"setting readouts.cards height at 0.4": "461f079cf931a3f3",
	"setting readouts.cards height at 0.85": "0040b44e10e2ecac",
	"setting readouts.cards x at 0.15": "4b2030fdaddc9983",
	"setting readouts.cards x at 0.4": "4e49c7276fb94cde",
	"setting readouts.cards x at 0.85": "4b2030fdaddc9983",
	"setting readouts.cards y at 0.15": "85c2b484c5e4a1e5",
	"setting readouts.cards y at 0.4": "13c361bd165fd69c",
	"setting readouts.cards y at 0.85": "85c2b484c5e4a1e5",
	"kind figures at 0.15": "9f8b78ba7d7634b9",
	"kind figures at 0.4": "ff85813236e39b41",
	"kind figures at 0.85": "9f8b78ba7d7634b9",
	"setting figures.density at 0.15": "3111d7e7584e9a3c",
	"setting figures.density at 0.4": "27637ad599574997",
	"setting figures.density at 0.85": "3111d7e7584e9a3c",
	"setting figures.weight at 0.15": "299fa9b3f33fb1f1",
	"setting figures.weight at 0.4": "3673f26899241119",
	"setting figures.weight at 0.85": "299fa9b3f33fb1f1",
	"setting figures.hole at 0.15": "296ee9240d87bb4d",
	"setting figures.hole at 0.4": "fbfdf179b3404a54",
	"setting figures.hole at 0.85": "296ee9240d87bb4d",
	"setting figures.bend at 0.15": "3c13a1631064f509",
	"setting figures.bend at 0.4": "f07ce2bebf452269",
	"setting figures.bend at 0.85": "3c13a1631064f509",
	"setting figures.swell at 0.15": "3fc6436f69bc8b03",
	"setting figures.swell at 0.4": "e21b2ff094ca0d0b",
	"setting figures.swell at 0.85": "3fc6436f69bc8b03",
	"setting figures.lean at 0.15": "fa29a189271832c1",
	"setting figures.lean at 0.4": "53365a0a8cbf8f03",
	"setting figures.lean at 0.85": "fa29a189271832c1",
	"setting figures.accentShare at 0.15": "5bfaf70ad55406aa",
	"setting figures.accentShare at 0.4": "2a8f085f9af814f8",
	"setting figures.accentShare at 0.85": "5bfaf70ad55406aa",
	"setting figures.size at 0.15": "6f1a306d59c4dd2c",
	"setting figures.size at 0.4": "867f89a6fbaea4dc",
	"setting figures.size at 0.85": "6f1a306d59c4dd2c",
	"setting figures.turn at 0.15": "fd81566274ea254b",
	"setting figures.turn at 0.4": "37d835bbf90e2ff7",
	"setting figures.turn at 0.85": "fd81566274ea254b",
	"setting figures.wordSize at 0.15": "41676901999fe566",
	"setting figures.wordSize at 0.4": "05cba8251524d111",
	"setting figures.wordSize at 0.85": "41676901999fe566",
	"setting figures.letterSpacing at 0.15": "d6b14bd5dce448e7",
	"setting figures.letterSpacing at 0.4": "36da280c76482493",
	"setting figures.letterSpacing at 0.85": "d6b14bd5dce448e7",
	"setting figures.mixedFigures at 0.15": "6dfb3c666e256f5c",
	"setting figures.mixedFigures at 0.4": "33fd000917681b72",
	"setting figures.mixedFigures at 0.85": "6dfb3c666e256f5c",
	"setting figures.captions at 0.15": "6dfb3c666e256f5c",
	"setting figures.captions at 0.4": "028192a9f858acfc",
	"setting figures.captions at 0.85": "6dfb3c666e256f5c",
	"setting figures.textSize at 0.15": "74bf22dba2ba1f20",
	"setting figures.textSize at 0.4": "02f07f43d182e5b5",
	"setting figures.textSize at 0.85": "74bf22dba2ba1f20",
	"setting figures.gap at 0.15": "6735156143385235",
	"setting figures.gap at 0.4": "5c410c02406ccb3f",
	"setting figures.gap at 0.85": "6735156143385235",
	"setting figures.padding at 0.15": "6426ae3aabbdb547",
	"setting figures.padding at 0.4": "1a55ea4363ba3b8e",
	"setting figures.padding at 0.85": "6426ae3aabbdb547",
	"setting figures.mixedGrounds at 0.15": "9ea348eefcc57e79",
	"setting figures.mixedGrounds at 0.4": "d9d1b84de1fcbd83",
	"setting figures.mixedGrounds at 0.85": "9ea348eefcc57e79",
	"setting figures.sliced at 0.15": "240c7fba815b73a4",
	"setting figures.sliced at 0.4": "a36bff4945831f90",
	"setting figures.sliced at 0.85": "240c7fba815b73a4",
	"setting figures.wobble at 0.15": "0e8ebe26af2d9da1",
	"setting figures.wobble at 0.4": "57373047b4e484f7",
	"setting figures.wobble at 0.85": "0e8ebe26af2d9da1",
	"setting figures.stepped at 0.15": "cd2d7ae81bdf9501",
	"setting figures.stepped at 0.4": "b3b3066cdaa771fb",
	"setting figures.stepped at 0.85": "cd2d7ae81bdf9501",
	"setting figures.twist at 0.15": "f3e153b4d3ec65a3",
	"setting figures.twist at 0.4": "f5ce87797c3b5505",
	"setting figures.twist at 0.85": "f3e153b4d3ec65a3",
	"setting figures.bulge at 0.15": "7ce85139bb794b73",
	"setting figures.bulge at 0.4": "f8bb7273a873decb",
	"setting figures.bulge at 0.85": "7ce85139bb794b73",
	"setting figures.copyTurn at 0.15": "c26bb0788f4356bc",
	"setting figures.copyTurn at 0.4": "ef620d5cec7d908c",
	"setting figures.copyTurn at 0.85": "c26bb0788f4356bc",
	"setting figures.copyScale at 0.15": "f6d32bfc2848dfd4",
	"setting figures.copyScale at 0.4": "12ec2e8c1ff5e678",
	"setting figures.copyScale at 0.85": "f6d32bfc2848dfd4",
	"setting figures.cards size at 0.15": "e6158f3f8a969f4d",
	"setting figures.cards size at 0.4": "e3459147fff1b11f",
	"setting figures.cards size at 0.85": "e6158f3f8a969f4d",
	"setting figures.cards turn at 0.15": "b526a704f6cb05ef",
	"setting figures.cards turn at 0.4": "a2d0a8602ab162ce",
	"setting figures.cards turn at 0.85": "b526a704f6cb05ef",
	"setting figures.cards width at 0.15": "56f1f0eef74b0ac6",
	"setting figures.cards width at 0.4": "6bee8f6bdf81f978",
	"setting figures.cards width at 0.85": "56f1f0eef74b0ac6",
	"setting figures.cards height at 0.15": "3d80c0d62d50b2c1",
	"setting figures.cards height at 0.4": "965c397a91a691d5",
	"setting figures.cards height at 0.85": "3d80c0d62d50b2c1",
	"setting figures.cards x at 0.15": "ea926f204fe7b490",
	"setting figures.cards x at 0.4": "0d2a75534dbacd85",
	"setting figures.cards x at 0.85": "ea926f204fe7b490",
	"setting figures.cards y at 0.15": "4b71bc5918c83199",
	"setting figures.cards y at 0.4": "274c30e5e5c8a275",
	"setting figures.cards y at 0.85": "4b71bc5918c83199",
	"kind turing at 0.15": "b67e4fdfccaebd37",
	"kind turing at 0.4": "7b0841235782425f",
	"kind turing at 0.85": "b67e4fdfccaebd37",
	"setting turing.ink at 0.15": "c3e400998dd6fecf",
	"setting turing.ink at 0.4": "e1ca6a55e9ec3362",
	"setting turing.ink at 0.85": "c3e400998dd6fecf",
	"setting turing.bleed at 0.15": "945879c799d0b8dd",
	"setting turing.bleed at 0.4": "9f0cf6e4f6c579ee",
	"setting turing.bleed at 0.85": "945879c799d0b8dd",
	"setting turing.age at 0.15": "7e09fea491a4dc1d",
	"setting turing.age at 0.4": "2397c35f7a2feb46",
	"setting turing.age at 0.85": "7e09fea491a4dc1d",
	"setting turing.inkDrift at 0.15": "17c0d60ff5729eba",
	"setting turing.inkDrift at 0.4": "549601d46003149a",
	"setting turing.inkDrift at 0.85": "17c0d60ff5729eba",
	"setting turing.sizeDrift at 0.15": "9684886a90339290",
	"setting turing.sizeDrift at 0.4": "4e7fc72459ed7336",
	"setting turing.sizeDrift at 0.85": "9684886a90339290",
	"setting turing.courseStrength at 0.15": "8043df3f11f823ad",
	"setting turing.courseStrength at 0.4": "6dcff45145d6f0f6",
	"setting turing.courseStrength at 0.85": "8043df3f11f823ad",
	"setting turing.wander at 0.15": "ee0601a3bad1034d",
	"setting turing.wander at 0.4": "356f7f0359b0e8c3",
	"setting turing.wander at 0.85": "ee0601a3bad1034d",
	"setting turing.dotGap at 0.15": "06ada7af3efc993b",
	"setting turing.dotGap at 0.4": "b6a491e1117d2732",
	"setting turing.dotGap at 0.85": "c750308fddd9a885",
	"setting turing.hollow at 0.15": "262c1629bdbeb989",
	"setting turing.hollow at 0.4": "0200060aae1b49fe",
	"setting turing.hollow at 0.85": "262c1629bdbeb989",
	"setting turing.wear at 0.15": "1acbdff9efe8c040",
	"setting turing.wear at 0.4": "7f18362d48ffdf80",
	"setting turing.wear at 0.85": "1acbdff9efe8c040",
	"setting turing.swell at 0.15": "386fdced686c8074",
	"setting turing.swell at 0.4": "f365e6e2005ba58b",
	"setting turing.swell at 0.85": "386fdced686c8074",
	"setting turing.swellLength at 0.15": "30b74596a8c6b837",
	"setting turing.swellLength at 0.4": "230972c917be0579",
	"setting turing.swellLength at 0.85": "30b74596a8c6b837",
	"setting turing.sway at 0.15": "292e4dbfbae3ef16",
	"setting turing.sway at 0.4": "ccc8d1a20d081100",
	"setting turing.sway at 0.85": "292e4dbfbae3ef16",
	"setting turing.places size at 0.15": "b0db3352f5116bd8",
	"setting turing.places size at 0.4": "aa883d2c1b49ecea",
	"setting turing.places size at 0.85": "b0db3352f5116bd8",
	"setting turing.places strength at 0.15": "a7f5d9768482acf3",
	"setting turing.places strength at 0.4": "5e0189ae6b42cc84",
	"setting turing.places strength at 0.85": "a7f5d9768482acf3",
	"setting turing.places x at 0.15": "20e2d8c1d29f3399",
	"setting turing.places x at 0.4": "33984d2e9fd95f9f",
	"setting turing.places x at 0.85": "20e2d8c1d29f3399",
	"setting turing.places y at 0.15": "617ad3d61e0d8c63",
	"setting turing.places y at 0.4": "73680e5aa12067f2",
	"setting turing.places y at 0.85": "617ad3d61e0d8c63",
	"kind circuitBoard at 0.15": "82c45d687af24afd",
	"kind circuitBoard at 0.4": "8716bf774112356e",
	"kind circuitBoard at 0.85": "82c45d687af24afd",
	"setting circuitBoard.fullness at 0.15": "134371317f0283ae",
	"setting circuitBoard.fullness at 0.4": "6de96aae820f7f1a",
	"setting circuitBoard.fullness at 0.85": "134371317f0283ae",
	"setting circuitBoard.traceLength at 0.15": "dfca14332807c39a",
	"setting circuitBoard.traceLength at 0.4": "7f8f42dcfe990c81",
	"setting circuitBoard.traceLength at 0.85": "dfca14332807c39a",
	"setting circuitBoard.straightness at 0.15": "1879ddf2694006e4",
	"setting circuitBoard.straightness at 0.4": "7e91578cedecb44b",
	"setting circuitBoard.straightness at 0.85": "1879ddf2694006e4",
	"setting circuitBoard.togetherness at 0.15": "9d7db92d8729244a",
	"setting circuitBoard.togetherness at 0.4": "9d301f636ab2f075",
	"setting circuitBoard.togetherness at 0.85": "9d7db92d8729244a",
	"setting circuitBoard.windings at 0.15": "b89a7d30265fec73",
	"setting circuitBoard.windings at 0.4": "f687e72a57af8580",
	"setting circuitBoard.windings at 0.85": "b89a7d30265fec73",
	"setting circuitBoard.cornerRounding at 0.15": "3e8712d4390f30e6",
	"setting circuitBoard.cornerRounding at 0.4": "b609ad5ae682e089",
	"setting circuitBoard.cornerRounding at 0.85": "3e8712d4390f30e6",
	"setting circuitBoard.traceWidth at 0.15": "d7ff4c1600a277d3",
	"setting circuitBoard.traceWidth at 0.4": "2732a8f387215998",
	"setting circuitBoard.traceWidth at 0.85": "d7ff4c1600a277d3",
	"setting circuitBoard.widthVariation at 0.15": "c3968b74e6e6ba41",
	"setting circuitBoard.widthVariation at 0.4": "b0bdab9d0242fb01",
	"setting circuitBoard.widthVariation at 0.85": "c3968b74e6e6ba41",
	"setting circuitBoard.accentShare at 0.15": "9d7db92d8729244a",
	"setting circuitBoard.accentShare at 0.4": "87efeb30b79bfe04",
	"setting circuitBoard.accentShare at 0.85": "9d7db92d8729244a",
	"setting circuitBoard.padSize at 0.15": "3905333119cefb77",
	"setting circuitBoard.padSize at 0.4": "35cc1a655efe6fe3",
	"setting circuitBoard.padSize at 0.85": "3905333119cefb77",
	"setting circuitBoard.relief at 0.15": "6cb5f5077c33a68c",
	"setting circuitBoard.relief at 0.4": "8775769404eeee16",
	"setting circuitBoard.relief at 0.85": "6cb5f5077c33a68c",
	"setting circuitBoard.chipSize at 0.15": "4ade7fcf49079805",
	"setting circuitBoard.chipSize at 0.4": "5f022ae66ab202ba",
	"setting circuitBoard.chipSize at 0.85": "4ade7fcf49079805",
	"setting circuitBoard.chipDetail at 0.15": "ec60e2c882bb695e",
	"setting circuitBoard.chipDetail at 0.4": "e2b9381a253820af",
	"setting circuitBoard.chipDetail at 0.85": "ec60e2c882bb695e",
	"setting circuitBoard.partShare at 0.15": "3202d16b713a9315",
	"setting circuitBoard.partShare at 0.4": "88b1cc4842633593",
	"setting circuitBoard.partShare at 0.85": "3202d16b713a9315",
	"setting circuitBoard.viaShare at 0.15": "a652c9ceda24e5b5",
	"setting circuitBoard.viaShare at 0.4": "c5b68891b951fd3c",
	"setting circuitBoard.viaShare at 0.85": "a652c9ceda24e5b5",
	"setting circuitBoard.drawn at 0.15": "8ed39b9e3bd4f8eb",
	"setting circuitBoard.drawn at 0.4": "7f19ba76950e4958",
	"setting circuitBoard.drawn at 0.85": "8ed39b9e3bd4f8eb",
	"setting circuitBoard.lightShare at 0.15": "c8b9c9e42eeb71fa",
	"setting circuitBoard.lightShare at 0.4": "dcd574ac773a3724",
	"setting circuitBoard.lightShare at 0.85": "c8b9c9e42eeb71fa",
	"setting circuitBoard.lightLength at 0.15": "35579a8bd25e7a3c",
	"setting circuitBoard.lightLength at 0.4": "e6786efb43861626",
	"setting circuitBoard.lightLength at 0.85": "35579a8bd25e7a3c",
	"setting circuitBoard.glow at 0.15": "e2c8726ac3ef3aac",
	"setting circuitBoard.glow at 0.4": "222f1956b2191d34",
	"setting circuitBoard.glow at 0.85": "e2c8726ac3ef3aac",
	"setting circuitBoard.melt at 0.15": "631dde21c86129c6",
	"setting circuitBoard.melt at 0.4": "7d2673e2d0700a66",
	"setting circuitBoard.melt at 0.85": "631dde21c86129c6",
	"setting circuitBoard.bulge at 0.15": "d896c8a347849d17",
	"setting circuitBoard.bulge at 0.4": "1bcc3ea24ac2f470",
	"setting circuitBoard.bulge at 0.85": "d896c8a347849d17",
	"setting circuitBoard.parts size at 0.15": "1ebca4c69678bad4",
	"setting circuitBoard.parts size at 0.4": "6f21d4bb6771c704",
	"setting circuitBoard.parts size at 0.85": "1ebca4c69678bad4",
	"setting circuitBoard.parts stretch at 0.15": "349258093fbf37e6",
	"setting circuitBoard.parts stretch at 0.4": "295ddd0501610c19",
	"setting circuitBoard.parts stretch at 0.85": "349258093fbf37e6",
	"setting circuitBoard.parts x at 0.15": "38ac936957a6b3b5",
	"setting circuitBoard.parts x at 0.4": "7b02cfdff485f44b",
	"setting circuitBoard.parts x at 0.85": "38ac936957a6b3b5",
	"setting circuitBoard.parts y at 0.15": "0107841d1b6863c9",
	"setting circuitBoard.parts y at 0.4": "3a54ce0bd95a408f",
	"setting circuitBoard.parts y at 0.85": "0107841d1b6863c9",
	"kind coral at 0.15": "8725be9fe03baa59",
	"kind coral at 0.4": "311d7911524ed815",
	"kind coral at 0.85": "8725be9fe03baa59",
	"setting coral.grown at 0.15": "2efbddfb3a147769",
	"setting coral.grown at 0.4": "2c08cbe791552520",
	"setting coral.grown at 0.85": "2efbddfb3a147769",
	"setting coral.reach at 0.15": "bad22ab0cf8de35f",
	"setting coral.reach at 0.4": "0b1d323d24c99058",
	"setting coral.reach at 0.85": "bad22ab0cf8de35f",
	"setting coral.startSize at 0.15": "1e2a9730c201cc7b",
	"setting coral.startSize at 0.4": "bffc7a9280de710b",
	"setting coral.startSize at 0.85": "1e2a9730c201cc7b",
	"setting coral.inset at 0.15": "b3568c6fefccd869",
	"setting coral.inset at 0.4": "092efe2b79e2711b",
	"setting coral.inset at 0.85": "b3568c6fefccd869",
	"setting coral.growthBias at 0.15": "6f2d6dc4d95be9c0",
	"setting coral.growthBias at 0.4": "a530a8222086fb6d",
	"setting coral.growthBias at 0.85": "6f2d6dc4d95be9c0",
	"setting coral.stiffness at 0.15": "0bdc7aa9b5bfcddd",
	"setting coral.stiffness at 0.4": "f912ad29c1cc484e",
	"setting coral.stiffness at 0.85": "0bdc7aa9b5bfcddd",
	"setting coral.boxiness at 0.15": "b0244c896296d2f6",
	"setting coral.boxiness at 0.4": "c79b638502d19869",
	"setting coral.boxiness at 0.85": "b0244c896296d2f6",
	"setting coral.twist at 0.15": "ef7546b7dd3d7ef2",
	"setting coral.twist at 0.4": "30de573021be66c5",
	"setting coral.twist at 0.85": "ef7546b7dd3d7ef2",
	"setting coral.current at 0.15": "5597040358a9dea0",
	"setting coral.current at 0.4": "ba933391e6f20f1a",
	"setting coral.current at 0.85": "5597040358a9dea0",
	"setting coral.currentSize at 0.15": "585fa5dc36257e40",
	"setting coral.currentSize at 0.4": "5a2ccef102e746b2",
	"setting coral.currentSize at 0.85": "585fa5dc36257e40",
	"setting coral.fatness at 0.15": "48c9eca127eee17c",
	"setting coral.fatness at 0.4": "cedcf5bc926a78bf",
	"setting coral.fatness at 0.85": "48c9eca127eee17c",
	"setting coral.layerGap at 0.15": "d9e69a7674c98b95",
	"setting coral.layerGap at 0.4": "1ec3a36da3accff6",
	"setting coral.layerGap at 0.85": "d9e69a7674c98b95",
	"setting coral.bristleLength at 0.15": "71fc4e14cf8b819a",
	"setting coral.bristleLength at 0.4": "2b8925e5068ba15f",
	"setting coral.bristleLength at 0.85": "71fc4e14cf8b819a",
	"setting coral.bristleSpacing at 0.15": "f84d0e5c88388f46",
	"setting coral.bristleSpacing at 0.4": "1de08d2070749739",
	"setting coral.bristleSpacing at 0.85": "f84d0e5c88388f46",
	"setting coral.bristleWidth at 0.15": "e43ae7e4da4946e1",
	"setting coral.bristleWidth at 0.4": "94d7ccd339a497e5",
	"setting coral.bristleWidth at 0.85": "e43ae7e4da4946e1",
	"setting coral.relief at 0.15": "8e4298836cb46fa6",
	"setting coral.relief at 0.4": "c04902c609557e45",
	"setting coral.relief at 0.85": "8e4298836cb46fa6",
	"setting coral.ripple at 0.15": "f7ea87ea88cfa50e",
	"setting coral.ripple at 0.4": "59ad6c544b30cb02",
	"setting coral.ripple at 0.85": "f7ea87ea88cfa50e",
	"setting coral.rippleLength at 0.15": "9b9c615d6cda861d",
	"setting coral.rippleLength at 0.4": "ee30b43b1362c039",
	"setting coral.rippleLength at 0.85": "9b9c615d6cda861d",
	"setting coral.sway at 0.15": "06a1fb4308ddb7b4",
	"setting coral.sway at 0.4": "32e5fa2c789431f5",
	"setting coral.sway at 0.85": "06a1fb4308ddb7b4",
	"setting coral.pieces size at 0.15": "029de6cb6ee47f10",
	"setting coral.pieces size at 0.4": "ac488773cfbd7d27",
	"setting coral.pieces size at 0.85": "029de6cb6ee47f10",
	"setting coral.pieces turn at 0.15": "f9e9441ab458b82a",
	"setting coral.pieces turn at 0.4": "d299a4974842b079",
	"setting coral.pieces turn at 0.85": "f9e9441ab458b82a",
	"setting coral.pieces x at 0.15": "85300acfe3cb32b0",
	"setting coral.pieces x at 0.4": "ab957f2843b2f463",
	"setting coral.pieces x at 0.85": "85300acfe3cb32b0",
	"setting coral.pieces y at 0.15": "1a6687827530ebc9",
	"setting coral.pieces y at 0.4": "1bc0cf81ad934277",
	"setting coral.pieces y at 0.85": "1a6687827530ebc9",
	"setting coral.crowding at 0.15": "59f4a183f05ef4f6",
	"setting coral.crowding at 0.4": "f2122c1ebe2621b3",
	"setting coral.crowding at 0.85": "59f4a183f05ef4f6",
	"kind map at 0.15": "09ba0fbc605d2d15",
	"kind map at 0.4": "2dde1baeb158871a",
	"kind map at 0.85": "09ba0fbc605d2d15",
	"setting map.rain at 0.15": "85da61a2c98a22cc",
	"setting map.rain at 0.4": "22b55123b79b8845",
	"setting map.rain at 0.85": "85da61a2c98a22cc",
	"setting map.roughness at 0.15": "8642972c0a6efab3",
	"setting map.roughness at 0.4": "3f27e00d1f26fb05",
	"setting map.roughness at 0.85": "8642972c0a6efab3",
	"setting map.seaLevel at 0.15": "74ce977a2463e16e",
	"setting map.seaLevel at 0.4": "f5f9b849ece10d91",
	"setting map.seaLevel at 0.85": "74ce977a2463e16e",
	"setting map.terraces at 0.15": "b609a68930db725a",
	"setting map.terraces at 0.4": "b798698da090ef45",
	"setting map.terraces at 0.85": "b609a68930db725a",
	"setting map.swirl at 0.15": "22fba61e3a2d172a",
	"setting map.swirl at 0.4": "2fb4ed3b71a483e2",
	"setting map.swirl at 0.85": "22fba61e3a2d172a",
	"setting map.lift at 0.15": "507525dc9ebf0726",
	"setting map.lift at 0.4": "2e3980d5ae6f0da6",
	"setting map.lift at 0.85": "507525dc9ebf0726",
	"setting map.overprint at 0.15": "80be71de4bddbfde",
	"setting map.overprint at 0.4": "2d62318dfb058914",
	"setting map.overprint at 0.85": "80be71de4bddbfde",
	"setting map.symbols at 0.15": "8dfee81b94ac5737",
	"setting map.symbols at 0.4": "b813501e2590b29d",
	"setting map.symbols at 0.85": "8dfee81b94ac5737",
	"setting map.shading at 0.15": "92ca82b917de5f3d",
	"setting map.shading at 0.4": "9ed280ef5e5cc895",
	"setting map.shading at 0.85": "92ca82b917de5f3d",
	"setting map.heightColors at 0.15": "cd7aee440771a547",
	"setting map.heightColors at 0.4": "365239b45df4141b",
	"setting map.heightColors at 0.85": "cd7aee440771a547",
	"setting map.woods at 0.15": "ea7a4705295a7a4a",
	"setting map.woods at 0.4": "2c1b2bdfe086d9ca",
	"setting map.woods at 0.85": "ea7a4705295a7a4a",
	"setting map.rivers at 0.15": "e465f2919f0a74fb",
	"setting map.rivers at 0.4": "81e804c14dde0a25",
	"setting map.rivers at 0.85": "e465f2919f0a74fb",
	"setting map.towns at 0.15": "80be71de4bddbfde",
	"setting map.towns at 0.4": "848ab484fee1bf24",
	"setting map.towns at 0.85": "80be71de4bddbfde",
	"setting map.roads at 0.15": "80be71de4bddbfde",
	"setting map.roads at 0.4": "da6e50357de93d7b",
	"setting map.roads at 0.85": "80be71de4bddbfde",
	"setting map.railways at 0.15": "76827ecd6535f1c2",
	"setting map.railways at 0.4": "d026b57792df0a14",
	"setting map.railways at 0.85": "76827ecd6535f1c2",
	"setting map.grid at 0.15": "9d7b6a01512f2676",
	"setting map.grid at 0.4": "3aaa49777cae694b",
	"setting map.grid at 0.85": "9d7b6a01512f2676",
	"setting map.gridSpacing at 0.15": "e6d5d91d77a8962f",
	"setting map.gridSpacing at 0.4": "5a257a23b52f0650",
	"setting map.gridSpacing at 0.85": "e6d5d91d77a8962f",
	"setting map.names at 0.15": "7ab890c12f1e1253",
	"setting map.names at 0.4": "4644b5d28f59442e",
	"setting map.names at 0.85": "7ab890c12f1e1253",
	"setting map.letterSize at 0.15": "919f031f3523c8d2",
	"setting map.letterSize at 0.4": "92e99ce3dd3c83e6",
	"setting map.letterSize at 0.85": "919f031f3523c8d2",
	"setting map.travelers at 0.15": "80be71de4bddbfde",
	"setting map.travelers at 0.4": "5e41ce09bf84f3fe",
	"setting map.travelers at 0.85": "80be71de4bddbfde",
	"setting map.clouds at 0.15": "f01d5c75a46001eb",
	"setting map.clouds at 0.4": "1409cb19af89fc80",
	"setting map.clouds at 0.85": "f01d5c75a46001eb",
	"setting map.folds at 0.15": "18d1546dd7611c0a",
	"setting map.folds at 0.4": "12263db8455faeea",
	"setting map.folds at 0.85": "18d1546dd7611c0a",
	"setting map.misprint at 0.15": "6a18142b92eb1b11",
	"setting map.misprint at 0.4": "142e6e3670cabde5",
	"setting map.misprint at 0.85": "6a18142b92eb1b11",
	"setting map.pieces size at 0.15": "f0e9db33448f6d52",
	"setting map.pieces size at 0.4": "244b82122298a5fb",
	"setting map.pieces size at 0.85": "f0e9db33448f6d52",
	"setting map.pieces height at 0.15": "1d1f1fd1637640b5",
	"setting map.pieces height at 0.4": "a56c1c0a5edbde18",
	"setting map.pieces height at 0.85": "1d1f1fd1637640b5",
	"setting map.pieces x at 0.15": "7d70894f4fc64f28",
	"setting map.pieces x at 0.4": "281fecc470080bad",
	"setting map.pieces x at 0.85": "7d70894f4fc64f28",
	"setting map.pieces y at 0.15": "094a663e86425f3f",
	"setting map.pieces y at 0.4": "fa943d5497a51e8d",
	"setting map.pieces y at 0.85": "094a663e86425f3f",
	"kind flux at 0.15": "cfddec919e2eeef7",
	"kind flux at 0.4": "a9b0e77fd107114d",
	"kind flux at 0.85": "cfddec919e2eeef7",
	"setting flux.power at 0.15": "64d15f6bcaae838e",
	"setting flux.power at 0.4": "22ab0cb413088d63",
	"setting flux.power at 0.85": "64d15f6bcaae838e",
	"setting flux.burn at 0.15": "4c82009ced2d0612",
	"setting flux.burn at 0.4": "5c9bfcd622046fbc",
	"setting flux.burn at 0.85": "4c82009ced2d0612",
	"setting flux.bloom at 0.15": "6322806e4a390069",
	"setting flux.bloom at 0.4": "e4d79f19dd49cb18",
	"setting flux.bloom at 0.85": "6322806e4a390069",
	"setting flux.thickness at 0.15": "bfbd5a6a81112592",
	"setting flux.thickness at 0.4": "d802ef8b4dc6bbb8",
	"setting flux.thickness at 0.85": "bfbd5a6a81112592",
	"setting flux.wear at 0.15": "2648b6985c9947d6",
	"setting flux.wear at 0.4": "c0320847f6e23a1c",
	"setting flux.wear at 0.85": "2648b6985c9947d6",
	"setting flux.wearLength at 0.15": "05fb3e7d8743a60c",
	"setting flux.wearLength at 0.4": "2b096eff5096b812",
	"setting flux.wearLength at 0.85": "05fb3e7d8743a60c",
	"setting flux.washed at 0.15": "bcf82c9bc8dbcf68",
	"setting flux.washed at 0.4": "51801c7477cfa259",
	"setting flux.washed at 0.85": "bcf82c9bc8dbcf68",
	"setting flux.ghostStrength at 0.15": "5bb4b5207db539c5",
	"setting flux.ghostStrength at 0.4": "54ce0eb966dbf5af",
	"setting flux.ghostStrength at 0.85": "5bb4b5207db539c5",
	"setting flux.ghostShift at 0.15": "1ac927a998f5b77c",
	"setting flux.ghostShift at 0.4": "0fbedc8a99593c58",
	"setting flux.ghostShift at 0.85": "1ac927a998f5b77c",
	"setting flux.ghostAngle at 0.15": "83dae51a45f2ccea",
	"setting flux.ghostAngle at 0.4": "531ba623cdbbb2c8",
	"setting flux.ghostAngle at 0.85": "83dae51a45f2ccea",
	"setting flux.slip at 0.15": "a7b21529e74a4f27",
	"setting flux.slip at 0.4": "868aed9e5a7e9619",
	"setting flux.slip at 0.85": "a7b21529e74a4f27",
	"setting flux.windStrength at 0.15": "3da6142c383ce52b",
	"setting flux.windStrength at 0.4": "0e3df9ed2d0418c2",
	"setting flux.windStrength at 0.85": "3da6142c383ce52b",
	"setting flux.windRoughness at 0.15": "0af2db3b5af950ef",
	"setting flux.windRoughness at 0.4": "b957509d6573b136",
	"setting flux.windRoughness at 0.85": "0af2db3b5af950ef",
	"setting flux.dust at 0.15": "9a938ad34afdf9ea",
	"setting flux.dust at 0.4": "f3fd6a06c1a21443",
	"setting flux.dust at 0.85": "9a938ad34afdf9ea",
	"setting flux.twist at 0.15": "89eb6675cc7ac3a5",
	"setting flux.twist at 0.4": "5935e29e1da3d9d3",
	"setting flux.twist at 0.85": "89eb6675cc7ac3a5",
	"setting flux.parts size at 0.15": "8cbd3368c1787f62",
	"setting flux.parts size at 0.4": "bca580fa6f913c1b",
	"setting flux.parts size at 0.85": "8cbd3368c1787f62",
	"setting flux.parts strength at 0.15": "a3b96670b40a743c",
	"setting flux.parts strength at 0.4": "d35e76316f310609",
	"setting flux.parts strength at 0.85": "a3b96670b40a743c",
	"setting flux.parts angle at 0.15": "d885662574c4cc6c",
	"setting flux.parts angle at 0.4": "0ee23ad86e44910b",
	"setting flux.parts angle at 0.85": "62d61cca4e73b90f",
	"setting flux.parts spread at 0.15": "834e2c4906ee505c",
	"setting flux.parts spread at 0.4": "92617d9dca391f58",
	"setting flux.parts spread at 0.85": "6054dcb1dbc3f9da",
	"setting flux.parts bend at 0.15": "7dfea895b1bec22a",
	"setting flux.parts bend at 0.4": "1dc28ca03cae6b15",
	"setting flux.parts bend at 0.85": "7dfea895b1bec22a",
	"setting flux.parts turns at 0.15": "3da7ec2a8ccabb1c",
	"setting flux.parts turns at 0.4": "2ce5e94d1cd3bc10",
	"setting flux.parts turns at 0.85": "3da7ec2a8ccabb1c",
	"setting flux.parts hollow at 0.15": "a98e7941d0c51518",
	"setting flux.parts hollow at 0.4": "9488ffb48a6956d0",
	"setting flux.parts hollow at 0.85": "bd3197b72a6d0fa9",
	"setting flux.parts uneven at 0.15": "1b0e9e387e97593f",
	"setting flux.parts uneven at 0.4": "a11293a5656067f1",
	"setting flux.parts uneven at 0.85": "1b0e9e387e97593f",
	"setting flux.parts colorNumber at 0.15": "713c7ec8b000e3b2",
	"setting flux.parts colorNumber at 0.4": "2a9226a3775413eb",
	"setting flux.parts colorNumber at 0.85": "713c7ec8b000e3b2",
	"setting flux.parts endColorNumber at 0.15": "fd3029963e374184",
	"setting flux.parts endColorNumber at 0.4": "b66bcac26d56d39a",
	"setting flux.parts endColorNumber at 0.85": "fd3029963e374184",
	"setting flux.parts seenFrom at 0.15": "713c7ec8b000e3b2",
	"setting flux.parts seenFrom at 0.4": "8f51876c27413824",
	"setting flux.parts seenFrom at 0.85": "713c7ec8b000e3b2",
	"setting flux.parts seenTo at 0.15": "9ddaa357097fefbc",
	"setting flux.parts seenTo at 0.4": "486152c096d5e4d4",
	"setting flux.parts seenTo at 0.85": "9ddaa357097fefbc",
	"setting flux.parts x at 0.15": "279ba3ea4e904f84",
	"setting flux.parts x at 0.4": "9ddaa357097fefbc",
	"setting flux.parts x at 0.85": "853aaf752196b7cc",
	"setting flux.parts y at 0.15": "933cf1119989e47b",
	"setting flux.parts y at 0.4": "9ddaa357097fefbc",
	"setting flux.parts y at 0.85": "b440200f6a97bab3",
	"kind carved at 0.15": "a2df09d684c1dfa2",
	"kind carved at 0.4": "62a8d5e750e50028",
	"kind carved at 0.85": "a2df09d684c1dfa2",
	"setting carved.scale at 0.15": "997df539a0579f39",
	"setting carved.scale at 0.4": "b2b5d7f70686dda4",
	"setting carved.scale at 0.85": "997df539a0579f39",
	"setting carved.winding at 0.15": "fca61c46ce90b440",
	"setting carved.winding at 0.4": "a2411e7c1555ecae",
	"setting carved.winding at 0.85": "fca61c46ce90b440",
	"setting carved.bunching at 0.15": "612f21436e65ef3f",
	"setting carved.bunching at 0.4": "bcc5ae3277cb34b2",
	"setting carved.bunching at 0.85": "612f21436e65ef3f",
	"setting carved.depth at 0.15": "bee655c91eae2f66",
	"setting carved.depth at 0.4": "e00cd00204dfda76",
	"setting carved.depth at 0.85": "bee655c91eae2f66",
	"setting carved.depthGrowth at 0.15": "e21d7b5b75148223",
	"setting carved.depthGrowth at 0.4": "343c1dd95cdd2a54",
	"setting carved.depthGrowth at 0.85": "e21d7b5b75148223",
	"setting carved.fallAngle at 0.15": "b6348b5303a2d02d",
	"setting carved.fallAngle at 0.4": "dd1fd964f263f775",
	"setting carved.fallAngle at 0.85": "b6348b5303a2d02d",
	"setting carved.spread at 0.15": "4c270be213e218b3",
	"setting carved.spread at 0.4": "3b08bd09f0c96f66",
	"setting carved.spread at 0.85": "4c270be213e218b3",
	"setting carved.spreadX at 0.15": "aff0eab7f68ddb04",
	"setting carved.spreadX at 0.4": "0382351c1168c71e",
	"setting carved.spreadX at 0.85": "aff0eab7f68ddb04",
	"setting carved.spreadY at 0.15": "ddb06c60e30418d1",
	"setting carved.spreadY at 0.4": "991db58ded40832f",
	"setting carved.spreadY at 0.85": "ddb06c60e30418d1",
	"setting carved.darkness at 0.15": "9753981c6bb518a2",
	"setting carved.darkness at 0.4": "939b4a36f4ce9bdb",
	"setting carved.darkness at 0.85": "9753981c6bb518a2",
	"setting carved.shadeColor at 0.15": "b831a482f965db2a",
	"setting carved.shadeColor at 0.4": "cce570f286c5b06c",
	"setting carved.shadeColor at 0.85": "b831a482f965db2a",
	"setting carved.lightAngle at 0.15": "750b552a9f8cb487",
	"setting carved.lightAngle at 0.4": "8e45aadaf222c24e",
	"setting carved.lightAngle at 0.85": "750b552a9f8cb487",
	"setting carved.contrast at 0.15": "5eabd767822f249c",
	"setting carved.contrast at 0.4": "aab7e8ecd618859a",
	"setting carved.contrast at 0.85": "5eabd767822f249c",
	"setting carved.topShade at 0.15": "8844d14161058d9c",
	"setting carved.topShade at 0.4": "b3f48dc18329411f",
	"setting carved.topShade at 0.85": "8844d14161058d9c",
	"setting carved.rimStrength at 0.15": "a8fba7fd6babe379",
	"setting carved.rimStrength at 0.4": "2c2d74e02e4d7f9d",
	"setting carved.rimStrength at 0.85": "a8fba7fd6babe379",
	"setting carved.rimWidth at 0.15": "93d3769df1a092ed",
	"setting carved.rimWidth at 0.4": "a3693aa71eb0849f",
	"setting carved.rimWidth at 0.85": "93d3769df1a092ed",
	"setting carved.shadowStrength at 0.15": "21b20c0cd8956292",
	"setting carved.shadowStrength at 0.4": "2942814df15077d6",
	"setting carved.shadowStrength at 0.85": "21b20c0cd8956292",
	"setting carved.shadowLength at 0.15": "be4f4a6a0ec882e5",
	"setting carved.shadowLength at 0.4": "faf86fbb7cef9a5a",
	"setting carved.shadowLength at 0.85": "be4f4a6a0ec882e5",
	"setting carved.wear at 0.15": "215c7bafb8d96caf",
	"setting carved.wear at 0.4": "147fcf3e07844bfa",
	"setting carved.wear at 0.85": "215c7bafb8d96caf",
	"setting carved.wearSize at 0.15": "c0d69bd67b056003",
	"setting carved.wearSize at 0.4": "54e7544d4b61af0e",
	"setting carved.wearSize at 0.85": "c0d69bd67b056003",
	"setting carved.fade at 0.15": "014b110f6b563710",
	"setting carved.fade at 0.4": "60245a945321a1d6",
	"setting carved.fade at 0.85": "014b110f6b563710",
	"setting carved.roughness at 0.15": "08a2e66411dfcd98",
	"setting carved.roughness at 0.4": "74e1e8f3e1ed3f5a",
	"setting carved.roughness at 0.85": "08a2e66411dfcd98",
	"setting carved.paperStrength at 0.15": "c29d381c97d6cdd6",
	"setting carved.paperStrength at 0.4": "b660f136091f5652",
	"setting carved.paperStrength at 0.85": "c29d381c97d6cdd6",
	"setting carved.paperSize at 0.15": "a0019811476cef56",
	"setting carved.paperSize at 0.4": "c2c751b773b054de",
	"setting carved.paperSize at 0.85": "a0019811476cef56",
	"setting carved.sheetMargin at 0.15": "659ab7bbcb09d34d",
	"setting carved.sheetMargin at 0.4": "1cbf8dfd17d858f8",
	"setting carved.sheetMargin at 0.85": "659ab7bbcb09d34d",
	"setting carved.tornEdge at 0.15": "caa1623326abd4e9",
	"setting carved.tornEdge at 0.4": "00c1a0ded186d27d",
	"setting carved.tornEdge at 0.85": "caa1623326abd4e9",
	"setting carved.sheetColor at 0.15": "05984627b5fcf443",
	"setting carved.sheetColor at 0.4": "9d145e0805c43815",
	"setting carved.sheetColor at 0.85": "05984627b5fcf443",
	"setting carved.pillars size at 0.15": "05f84a7f27282757",
	"setting carved.pillars size at 0.4": "51095530079b2d7f",
	"setting carved.pillars size at 0.85": "05f84a7f27282757",
	"setting carved.pillars height at 0.15": "6fd5f6c9c8d00822",
	"setting carved.pillars height at 0.4": "775cb65af2b152ef",
	"setting carved.pillars height at 0.85": "6fd5f6c9c8d00822",
	"setting carved.pillars turn at 0.15": "1b5d7b008ec92ef2",
	"setting carved.pillars turn at 0.4": "33f7c35f5a188543",
	"setting carved.pillars turn at 0.85": "1b5d7b008ec92ef2",
	"setting carved.pillars colorNumber at 0.15": "1af93cf52976d721",
	"setting carved.pillars colorNumber at 0.4": "9fa6e0d3b11fedce",
	"setting carved.pillars colorNumber at 0.85": "1af93cf52976d721",
	"setting carved.pillars x at 0.15": "a11a07d8b1edae06",
	"setting carved.pillars x at 0.4": "24fa6174e139d89f",
	"setting carved.pillars x at 0.85": "a11a07d8b1edae06",
	"setting carved.pillars y at 0.15": "78f5c08011ab290d",
	"setting carved.pillars y at 0.4": "b26c19139e1bfd3e",
	"setting carved.pillars y at 0.85": "78f5c08011ab290d",
	"kind midCentury at 0.15": "15a69ad8702a2f1e",
	"kind midCentury at 0.4": "e313d0cdf5b49e6e",
	"kind midCentury at 0.85": "15a69ad8702a2f1e",
	"setting midCentury.heart at 0.15": "75de25f1714a73bc",
	"setting midCentury.heart at 0.4": "e04bfce6e72af2f4",
	"setting midCentury.heart at 0.85": "75de25f1714a73bc",
	"setting midCentury.pieces turn at 0.15": "346bd2141a6374e9",
	"setting midCentury.pieces turn at 0.4": "0417d394476a1a9f",
	"setting midCentury.pieces turn at 0.85": "346bd2141a6374e9",
	"setting midCentury.scale at 0.15": "12fa469b72968701",
	"setting midCentury.scale at 0.4": "7d2feb386a4c4be5",
	"setting midCentury.scale at 0.85": "12fa469b72968701",
	"setting midCentury.drift at 0.15": "79cca05b1a9c2bd9",
	"setting midCentury.drift at 0.4": "08fba778c552a8fc",
	"setting midCentury.drift at 0.85": "79cca05b1a9c2bd9",
	"setting midCentury.pieces size at 0.15": "39506d336c9e8cdd",
	"setting midCentury.pieces size at 0.4": "a06c75d5a8b9cee0",
	"setting midCentury.pieces size at 0.85": "39506d336c9e8cdd",
	"setting midCentury.stripAngle at 0.15": "1337d529c2945bf5",
	"setting midCentury.stripAngle at 0.4": "cf2883e6a0600101",
	"setting midCentury.stripAngle at 0.85": "1337d529c2945bf5",
	"setting midCentury.rippleCount at 0.15": "4cc9ac44c24c028a",
	"setting midCentury.rippleCount at 0.4": "abb7e68ca8cebf71",
	"setting midCentury.rippleCount at 0.85": "4cc9ac44c24c028a",
	"setting midCentury.cuts x at 0.15": "613d7f08bda56226",
	"setting midCentury.cuts x at 0.4": "c75d2dfc6d55eb03",
	"setting midCentury.cuts x at 0.85": "613d7f08bda56226",
	"setting midCentury.ripple at 0.15": "1f852b0bfb98fd6b",
	"setting midCentury.ripple at 0.4": "66624de95d46af0b",
	"setting midCentury.ripple at 0.85": "1f852b0bfb98fd6b",
	"setting midCentury.cuts slide at 0.15": "0ba10c03cc0ac438",
	"setting midCentury.cuts slide at 0.4": "a020c3f43f02f9b5",
	"setting midCentury.cuts slide at 0.85": "0ba10c03cc0ac438",
	"setting midCentury.bandTurn at 0.15": "ef2d4c147c1450d1",
	"setting midCentury.bandTurn at 0.4": "0ae2638fe3162586",
	"setting midCentury.bandTurn at 0.85": "ef2d4c147c1450d1",
	"setting midCentury.pieces x at 0.15": "382cc7120d5be3f4",
	"setting midCentury.pieces x at 0.4": "e7dc83edb7a7f040",
	"setting midCentury.pieces x at 0.85": "382cc7120d5be3f4",
	"setting midCentury.swirl at 0.15": "d7364eb8444f90e2",
	"setting midCentury.swirl at 0.4": "20d0cc098803e7d2",
	"setting midCentury.swirl at 0.85": "d7364eb8444f90e2",
	"setting midCentury.cuts y at 0.15": "605566a249dafe86",
	"setting midCentury.cuts y at 0.4": "a04cf5da3c199de7",
	"setting midCentury.cuts y at 0.85": "605566a249dafe86",
	"setting midCentury.lean at 0.15": "e0a853c022f536d1",
	"setting midCentury.lean at 0.4": "02b4979cff79ebd2",
	"setting midCentury.lean at 0.85": "e0a853c022f536d1",
	"setting midCentury.pieces bend at 0.15": "dff81fbdefd08b69",
	"setting midCentury.pieces bend at 0.4": "f16acf878203a545",
	"setting midCentury.pieces bend at 0.85": "dff81fbdefd08b69",
	"setting midCentury.stripSlide at 0.15": "14f40e942da90da4",
	"setting midCentury.stripSlide at 0.4": "8a48d962dbf52ebd",
	"setting midCentury.stripSlide at 0.85": "14f40e942da90da4",
	"setting midCentury.spread at 0.15": "473c886d3529ef75",
	"setting midCentury.spread at 0.4": "6277992b91846918",
	"setting midCentury.spread at 0.85": "473c886d3529ef75",
	"setting midCentury.sway at 0.15": "d675041d221c4bf6",
	"setting midCentury.sway at 0.4": "548f82f9df997cca",
	"setting midCentury.sway at 0.85": "d675041d221c4bf6",
	"setting midCentury.pieces proportion at 0.15": "1499cd8dd0098b82",
	"setting midCentury.pieces proportion at 0.4": "be97b50a48a428b9",
	"setting midCentury.pieces proportion at 0.85": "1499cd8dd0098b82",
	"setting midCentury.wobble at 0.15": "ec045695527fbb7f",
	"setting midCentury.wobble at 0.4": "9f414e00b4b6f865",
	"setting midCentury.wobble at 0.85": "ec045695527fbb7f",
	"setting midCentury.cuts turn at 0.15": "84e775b926ff504a",
	"setting midCentury.cuts turn at 0.4": "48f6828df4ad09fc",
	"setting midCentury.cuts turn at 0.85": "84e775b926ff504a",
	"setting midCentury.mixShare at 0.15": "c80a4fc933f6d4ca",
	"setting midCentury.mixShare at 0.4": "c39e32befd742900",
	"setting midCentury.mixShare at 0.85": "c80a4fc933f6d4ca",
	"setting midCentury.pieces y at 0.15": "b5f22006fc24fff1",
	"setting midCentury.pieces y at 0.4": "e7dc83edb7a7f040",
	"setting midCentury.pieces y at 0.85": "b5f22006fc24fff1",
	"setting petals.depth at 0.15": "cce8e9bee8223d8b",
	"setting petals.depth at 0.4": "0f500a0118a46374",
	"setting petals.depth at 0.85": "cce8e9bee8223d8b",
	"setting petals.crease at 0.15": "a7fe3d9535d38505",
	"setting petals.crease at 0.4": "df2ec3ab19b244b8",
	"setting petals.crease at 0.85": "a7fe3d9535d38505",
	"setting petals.light at 0.15": "919b5d4f32720054",
	"setting petals.light at 0.4": "8543702847ed681d",
	"setting petals.light at 0.85": "919b5d4f32720054",
	"setting petals.tideCount at 0.15": "bb17cf2764db62b7",
	"setting petals.tideCount at 0.4": "93980a523678f52b",
	"setting petals.tideCount at 0.85": "bb17cf2764db62b7",
	"setting petals.curl at 0.15": "7a9909b5b471d276",
	"setting petals.curl at 0.4": "dc0ec536fb0f75d6",
	"setting petals.curl at 0.85": "7a9909b5b471d276",
	"setting petals.bud at 0.15": "13d6a6b8fa48b21c",
	"setting petals.bud at 0.4": "36113694df893d2b",
	"setting petals.bud at 0.85": "13d6a6b8fa48b21c",
	"setting petals.width at 0.15": "9657aa99cbb2842d",
	"setting petals.width at 0.4": "26bb4bf9e26d25e6",
	"setting petals.width at 0.85": "9657aa99cbb2842d",
	"setting petals.growth at 0.15": "7b15e67d17f72c84",
	"setting petals.growth at 0.4": "b9dd239f03c495ab",
	"setting petals.growth at 0.85": "7b15e67d17f72c84",
	"setting petals.colorRounds at 0.15": "973c3be31c131df2",
	"setting petals.colorRounds at 0.4": "94b965124751b093",
	"setting petals.colorRounds at 0.85": "973c3be31c131df2",
	"setting petals.openMiddle at 0.15": "605e65257b87befe",
	"setting petals.openMiddle at 0.4": "bcadc37edf67ab30",
	"setting petals.openMiddle at 0.85": "605e65257b87befe",
	"setting petals.tide at 0.15": "fbd82fcef6a9717b",
	"setting petals.tide at 0.4": "3c08134a152d427e",
	"setting petals.tide at 0.85": "fbd82fcef6a9717b",
	"setting petals.length at 0.15": "5272315d3cddc5a1",
	"setting petals.length at 0.4": "d44948dd460f416e",
	"setting petals.length at 0.85": "5272315d3cddc5a1",
	"kind petals at 0.15": "a85b38d367f8b977",
	"kind petals at 0.4": "52b24f487502c8e7",
	"kind petals at 0.85": "a85b38d367f8b977",
	"setting petals.turnBetween at 0.15": "6fc939b9b5efbd04",
	"setting petals.turnBetween at 0.4": "eeef478167298bec",
	"setting petals.turnBetween at 0.85": "6fc939b9b5efbd04",
	"setting petals.lightAngle at 0.15": "a1305803c4c5e4ea",
	"setting petals.lightAngle at 0.4": "24d181d509af81c1",
	"setting petals.lightAngle at 0.85": "a1305803c4c5e4ea",
	"kind metro at 0.15": "7b1b903ff82078bf",
	"kind metro at 0.4": "c9cd5b4b7cb5838c",
	"kind metro at 0.85": "7b1b903ff82078bf",
	"setting metro.lineWidth at 0.15": "cdd77287202d9976",
	"setting metro.lineWidth at 0.4": "a4815366fb866b01",
	"setting metro.lineWidth at 0.85": "cdd77287202d9976",
	"setting metro.bundleGap at 0.15": "a24d5db936bae7e6",
	"setting metro.bundleGap at 0.4": "dc6bc48bf2990668",
	"setting metro.bundleGap at 0.85": "a24d5db936bae7e6",
	"setting metro.cornerRounding at 0.15": "ce57c775835474cf",
	"setting metro.cornerRounding at 0.4": "3bf2eba5379a3241",
	"setting metro.cornerRounding at 0.85": "ce57c775835474cf",
	"setting metro.styledShare at 0.15": "199d27646ff1b57e",
	"setting metro.styledShare at 0.4": "051bcfb7351cdfb5",
	"setting metro.styledShare at 0.85": "199d27646ff1b57e",
	"setting metro.stationShare at 0.15": "199d27646ff1b57e",
	"setting metro.stationShare at 0.4": "51b13d8924756a8f",
	"setting metro.stationShare at 0.85": "199d27646ff1b57e",
	"setting metro.stationSize at 0.15": "696a098e6921aec1",
	"setting metro.stationSize at 0.4": "1ee3ac7736f192d5",
	"setting metro.stationSize at 0.85": "696a098e6921aec1",
	"setting metro.interchangeSize at 0.15": "8c91f66270e03dbf",
	"setting metro.interchangeSize at 0.4": "82af31fb9986f6a2",
	"setting metro.interchangeSize at 0.85": "8c91f66270e03dbf",
	"setting metro.nameShare at 0.15": "199d27646ff1b57e",
	"setting metro.nameShare at 0.4": "8350439bafa84abb",
	"setting metro.nameShare at 0.85": "199d27646ff1b57e",
	"setting metro.nameSize at 0.15": "2004c9c3b1a83f61",
	"setting metro.nameSize at 0.4": "1adf6c6663c5c5a1",
	"setting metro.nameSize at 0.85": "2004c9c3b1a83f61",
	"setting metro.riverStrength at 0.15": "bae457a1c845b559",
	"setting metro.riverStrength at 0.4": "64e274b61fbfd9d7",
	"setting metro.riverStrength at 0.85": "bae457a1c845b559",
	"setting metro.zoneStrength at 0.15": "29ca144c3ffbc09a",
	"setting metro.zoneStrength at 0.4": "3776ef5037cdc4fc",
	"setting metro.zoneStrength at 0.85": "29ca144c3ffbc09a",
	"setting metro.trainShare at 0.15": "199d27646ff1b57e",
	"setting metro.trainShare at 0.4": "c48adab108cbb591",
	"setting metro.trainShare at 0.85": "199d27646ff1b57e",
	"setting metro.trainLength at 0.15": "b01d019da2abd6c6",
	"setting metro.trainLength at 0.4": "c814691cbf2012aa",
	"setting metro.trainLength at 0.85": "b01d019da2abd6c6",
	"setting metro.glow at 0.15": "b8646799c57f023b",
	"setting metro.glow at 0.4": "7c1768b460248cb4",
	"setting metro.glow at 0.85": "b8646799c57f023b",
	"setting metro.drawn at 0.15": "629da6f6d821e5a1",
	"setting metro.drawn at 0.4": "4f5df05197b7dab6",
	"setting metro.drawn at 0.85": "629da6f6d821e5a1",
	"setting metro.bulge at 0.15": "07cd43a8fbe5a051",
	"setting metro.bulge at 0.4": "5ee1fa32adbb78ed",
	"setting metro.bulge at 0.85": "07cd43a8fbe5a051",
	"setting metro.melt at 0.15": "04bb189fec845ab7",
	"setting metro.melt at 0.4": "27d4a15367122d08",
	"setting metro.melt at 0.85": "04bb189fec845ab7",
	"setting metro.slip at 0.15": "9794404ed5fef5d9",
	"setting metro.slip at 0.4": "f678cc605ce7e04a",
	"setting metro.slip at 0.85": "9794404ed5fef5d9",
	"setting metro.unravel at 0.15": "8fe16b529a47293f",
	"setting metro.unravel at 0.4": "850a56530fc5be98",
	"setting metro.unravel at 0.85": "8fe16b529a47293f",
	"setting metro.relief at 0.15": "d420403b52a5a358",
	"setting metro.relief at 0.4": "5c9356265824b267",
	"setting metro.relief at 0.85": "d420403b52a5a358",
	"setting metro.hubs size at 0.15": "df78dce16be61c1d",
	"setting metro.hubs size at 0.4": "2aac3f4ae6f03a91",
	"setting metro.hubs size at 0.85": "df78dce16be61c1d",
	"setting metro.lines width at 0.15": "b538e18fb273df0c",
	"setting metro.lines width at 0.4": "d2da0c0e4a17ee1b",
	"setting metro.lines width at 0.85": "b538e18fb273df0c",
};

/** How far through the loop a moving link is looked at: on no keyframe, so eases show too. */
const MOMENTS = [0.15, 0.4, 0.85];

const outAndBack = (
	moves: Record<string, [unknown, unknown]>,
	ease: TEase = "easeInOut",
	extra: object = {},
) => ({
	duration: 4,
	tracks: Object.entries(moves).map(([property, [from, to]]) => ({
		property,
		keys: [from, to, from].map((value, i) => ({
			id: `${property}${i}`,
			time: i * 2,
			value,
			ease,
			...extra,
		})),
	})),
});

const EASES: TEase[] = [
	"linear",
	"easeIn",
	"easeOut",
	"easeInOut",
	"backOut",
	"elasticOut",
	"bounceOut",
	"hold",
];

const SOLID_RED = PaintSchema.parse({ kind: "solid", color: "#ff0000" });

const DASHED = { hasLines: true, lineStyle: "dashed", lineWidth: 3 } as const;

/**
 * Moving links as they're out there: the keyframes written out, never made by a preset.
 * Every setting that takes keyframes, every ease, and every kind with what the presets move.
 */
const MOVING: [string, { pattern: Partial<TPatternSettings>; motion: object }][] = [
	...(
		[
			["size", "hexagons", { size: [40, 70] }],
			["stray", "triangles", { stray: [0.1, 0.8] }],
			["count", "waves", { count: [4, 9] }],
			["height", "peaks", { height: [0.2, 0.7] }],
			["angle", "stripes", { angle: [0, 160] }],
			["twist", "rays", { twist: [0, 1] }],
			["cellGap", "arches", { cellGap: [0, 0.3] }],
			["shadeStrength", "cubes", { shadeStrength: [0.4, 1.6] }],
			[
				"center",
				"rays",
				{
					center: [
						[0.3, 0.6],
						[0.7, 0.4],
					],
				},
			],
			["crop.zoom", "heatmap", { "crop.zoom": [1, 3] }],
			["crop.x", "contours", { "crop.x": [0, 1] }],
			["crop.y", "dither", { "crop.y": [0, 1] }],
			["crop.rotation", "cubes", { "crop.rotation": [0, 50] }],
			["margin", "squares", { margin: [0, 40] }],
			[
				"marginPaint",
				"squares",
				{
					margin: [30, 40],
					marginPaint: [SOLID_RED, { kind: "solid", color: "#0000ff" }],
				},
			],
			["lineWidth", "contours", { lineWidth: [1, 6] }],
			["lineColor", "hexagons", { lineColor: ["#ff0000", "#0000ff"] }],
			["lineOpacity", "hexagons", { lineOpacity: [0.2, 1] }],
			["lineGapScale", "truchet", { lineGapScale: [1, 3] }],
			["lineDashScale", "truchet", { lineDashScale: [1, 3] }],
			["lineDashOffset", "truchet", { lineDashOffset: [0, 2.5] }],
			["heavyLineEvery", "contours", { heavyLineEvery: [2, 6] }],
			["colorOffset", "waves", { colorOffset: [0, 0.7] }],
			["fieldShift", "flow", { fieldShift: [0, 0.6] }],
			["fieldShiftReach", "contours", { fieldShift: [0.2, 0.7], fieldShiftReach: [0.1, 0.9] }],
			[
				"colors",
				"waves",
				{ "colors.0": ["#000000", "#ff8800"], "colors.2": ["#00ff88", "#220044"] },
			],
		] as [string, TPatternSettings["kind"], Parameters<typeof outAndBack>[0]][]
	).map(([name, kind, moves]): (typeof MOVING)[number] => [
		`setting ${name}`,
		{
			pattern: {
				kind,
				...DASHED,
				...(name === "lineColor" && { lineColor: "#ff0000" }),
				...(name === "marginPaint" && { marginPaint: SOLID_RED }),
				...((name === "crop.x" || name === "crop.y") && {
					crop: { zoom: 2, x: 0.5, y: 0.5, rotation: 20 },
				}),
			},
			motion: outAndBack(moves),
		},
	]),
	...EASES.map((ease): (typeof MOVING)[number] => [
		`ease ${ease}`,
		{ pattern: { kind: "squares", ...DASHED }, motion: outAndBack({ lineWidth: [2, 12] }, ease) },
	]),
	[
		"ease custom",
		{
			pattern: { kind: "squares", ...DASHED },
			motion: outAndBack({ lineWidth: [2, 12] }, "custom", { easeCurve: [0.8, 0.1, 0.3, 1.2] }),
		},
	],
	...PATTERN_KINDS.map(({ id, picture }): (typeof MOVING)[number] => [
		`kind ${id}`,
		{
			pattern: { kind: id, ...DASHED, size: picture.size * 2, count: picture.count ?? 4 },
			motion: outAndBack({
				size: [picture.size * 2, picture.size * 2.5],
				angle: [0, 200],
				lineWidth: [2, 5],
				lineDashOffset: [0, 3],
				colorOffset: [0, 0.6],
				fieldShift: [0, 0.8],
			}),
		},
	]),
	[
		"setting flowShift",
		{ pattern: { kind: "heatmap" }, motion: outAndBack({ flowShift: [0, 0.7] }) },
	],
	[
		"setting flowShift dither",
		{
			pattern: { kind: "dither", variant: "ripples" },
			motion: outAndBack({ flowShift: [0, 0.7] }),
		},
	],
	...["sheet", "poster", "panels", "icons", "tape"].map((variant): (typeof MOVING)[number] => [
		`setting flowShift nuIndustrial ${variant}`,
		{
			pattern: { ...withSomeOfAll("nuIndustrial"), variant },
			motion: outAndBack({ flowShift: [0, 0.7] }),
		},
	]),
	...["massif", "range", "islands", "dunes", "crater", "valley", "waves"].map(
		(variant): (typeof MOVING)[number] => [
			`setting flowShift ridgelines ${variant}`,
			{
				pattern: { kind: "ridgelines", variant, size: 60, count: 14 },
				motion: outAndBack({ flowShift: [0, 0.7] }),
			},
		],
	),
	...["twill", "cane", "hexagonal"].map((variant): (typeof MOVING)[number] => [
		`setting flowShift weave ${variant}`,
		{
			pattern: { ...withSomeOfAll("weave"), variant },
			motion: outAndBack({ flowShift: [0, 0.7] }),
		},
	]),
	[
		"setting colorOffset weave",
		{ pattern: withSomeOfAll("weave"), motion: outAndBack({ colorOffset: [0, 0.7] }) },
	],
	...["folded", "switchback", "spiral"].map((variant): (typeof MOVING)[number] => [
		`setting flowShift oneLine ${variant}`,
		{
			pattern: { ...withSomeOfAll("oneLine"), variant },
			motion: outAndBack({ flowShift: [0, 0.7], fieldShift: [0, 0.4] }),
		},
	]),
	[
		"setting flowShift oneLine several",
		{
			pattern: { ...withSomeOfAll("oneLine"), oneLine: SEVERAL },
			motion: outAndBack({
				flowShift: [0, 0.7],
				fieldShift: [0, 0.4],
				"oneLine.pulses.p2.count": [3, 8],
				"oneLine.sways.s2.strength": [0, 0.5],
				"oneLine.swells.s2.strength": [0, 0.8],
				"oneLine.glows.g1.reach": [10, 60],
				"oneLine.endDots.d2.size": [0, 1],
			}),
		},
	],
	[
		"setting colorOffset nuIndustrial",
		{ pattern: withSomeOfAll("nuIndustrial"), motion: outAndBack({ colorOffset: [0, 0.7] }) },
	],
	...(["flowShift", "lineDashOffset", "colorOffset"] as const).map(
		(setting): (typeof MOVING)[number] => [
			`setting ${setting} sashiko`,
			{ pattern: withSomeOfAll("sashiko"), motion: outAndBack({ [setting]: [0, 0.7] }) },
		],
	),
	[
		"setting of one in each of Sashiko's lists",
		{
			pattern: { ...withSomeOfAll("sashiko"), sashiko: SASHIKO_TWOS },
			motion: outAndBack({
				"sashiko.motifs.m2.turn": [30, 75],
				"sashiko.motifs.m3.scale": [1.8, 0.9],
				"sashiko.motifs.m1.share": [0.8, 0.1],
				"sashiko.seams.s1.inset": [0.1, 0.4],
				"sashiko.hems.h2.inset": [0.4, 1.2],
				"sashiko.mends.m2.size": [0.1, 0.2],
				"sashiko.stripes.t2.spacing": [2, 3],
			}),
		},
	],
	...PATTERN_KINDS.flatMap(({ id }) =>
		ownSettingsOf(id).flatMap((setting): (typeof MOVING)[number][] => {
			const pattern = withSomeFor(id, setting.path);
			// A pulse's speed, a whole number of places all through a loop, takes no keyframes.
			const isColor = setting.type === "color";

			if (
				!(isColor || setting.type === "number") ||
				!isKeyframable(
					isColor ? { ...pattern, ...ownPatch(pattern, setting.path, "#cc3322") } : pattern,
					ownPathIn(pattern, setting.path),
				)
			) {
				return [];
			}

			const from = isColor ? "#cc3322" : ownValueOf(pattern, setting.path);
			const to = isColor ? "#3366cc" : ownFarOf(setting);

			return [
				[
					`setting ${setting.path}`,
					{
						pattern: isColor
							? { ...pattern, ...ownPatch(pattern, setting.path, "#cc3322") }
							: pattern,
						motion: outAndBack({ [ownPathIn(pattern, setting.path)]: [from, to] }),
					},
				],
			];
		}),
	),
	// Each in the second of two, so it's seen to move alone.
	...(
		[
			["warpStripes", "strandCount", 2, 9],
			["warpStripes", "widthScale", 0.5, 3],
			["warpStripes", "finish.roundness", 0, 1],
			["warpStripes", "finish.gloss", 0, 1],
			["warpStripes", "finish.fiberCount", 0, 8],
			["areas", "strandCount", 3, 12],
			["areas", "spacing", 2, 12],
			["areas", "offset", 0, 9],
			["areas", "overCount", 1, 6],
			["areas", "underCount", 1, 6],
			["areas", "turnEvery", 2, 9],
			["areas", "twillStep", 1, 3],
		] as const
	).map(([list, part, from, to]): (typeof MOVING)[number] => [
		`setting weave.${list} ${part}`,
		{
			pattern: {
				...withSomeOfAll("weave"),
				weave: {
					...WOVEN,
					areas: WOVEN.areas.map((one) =>
						part === "twillStep" ? { ...one, style: "twill" as const, overCount: 5 } : one,
					),
				},
			},
			motion: outAndBack({
				[`weave.${list}.${list === "areas" ? "a2" : "t2"}.${part}`]: [from, to],
			}),
		},
	]),
	...["x", "y", "pull"].map((part): (typeof MOVING)[number] => [
		`setting heat.points ${part}`,
		{
			pattern: {
				...withSomeOfAll("heatmap"),
				heat: { ...withSomeOfAll("heatmap").heat, points: PLACED },
			},
			motion: outAndBack({ [`heat.points.p1.${part}`]: [0.3, 0.9] }),
		},
	]),
	...(["straight", "round"] as const).flatMap((layout): (typeof MOVING)[number][] => [
		[
			`flowShift spectrogram ${layout}`,
			{ pattern: withSounds({}, { layout }), motion: outAndBack({ flowShift: [0, 0.7] }) },
		],
		[
			`sweep spectrogram ${layout}`,
			{
				pattern: withSounds({}, { layout }),
				motion: outAndBack({ "spectrogram.sweeps.s1.at": [0, 0.8] }),
			},
		],
	]),
	// Everything there is on a screen as it turns or goes by, and what passes over it.
	...SCANLINES_PICTURES.map((picture): (typeof MOVING)[number] => [
		`flowShift scanlines ${picture}`,
		{ pattern: withScreen({}, { picture }), motion: outAndBack({ flowShift: [0, 0.7] }) },
	]),
	[
		"everything that passes over scanlines",
		{
			pattern: withScreen(),
			motion: outAndBack({
				"scanlines.rollShift": [0, 0.8],
				"scanlines.faultShift": [0, 0.6],
				"scanlines.flickerShift": [0, 0.7],
			}),
		},
	],
	...ENGRAVED_STYLES.map((variant): (typeof MOVING)[number] => [
		`flowShift engraving ${variant}`,
		{ pattern: engraved(variant), motion: outAndBack({ flowShift: [0, 0.7] }) },
	]),
	...[
		...LINE_ITEMS,
		...LAND_ITEMS,
		...ENGRAVED_ITEMS,
		...SOUND_ITEMS,
		...SCREEN_ITEMS,
		...SPLIT_ITEMS,
		...LIGHT_ITEMS,
		...GLASS_ITEMS,
		...MID_CENTURY_ITEMS,
		...ASCII_SCENE_ITEMS,
		...READOUT_CARD_ITEMS,
		...FIGURE_CARD_ITEMS,
		...MAP_PIECE_ITEMS,
		...HOLE_ITEMS,
		...CORAL_PIECE_ITEMS,
		...FLUX_PART_ITEMS,
		...CARVED_PILLAR_ITEMS,
		...FOLDED_ITEMS,
		...WIREFRAME_ITEMS,
		...INK_TOUCH_ITEMS,
		...CIRCUIT_PART_ITEMS,
		...METRO_ITEMS,
		...TURING_PLACE_ITEMS,
	].flatMap(({ setting, item, id, showing }): (typeof MOVING)[number][] =>
		setting.type === "number" && isKeyframable(showing({}), `${item}.${id}.${setting.path}`)
			? [
					[
						`setting ${item} ${setting.path}`,
						{
							pattern: showing({}),
							motion: outAndBack({
								[`${item}.${id}.${setting.path}`]: [
									Math.max(setting.min, 0) / (setting.by ?? 1),
									ownFarOf(setting),
								],
							}),
						},
					],
				]
			: [],
	),
	...ORB_SETTINGS.flatMap((setting): (typeof MOVING)[number][] =>
		setting.type === "number"
			? [
					[
						`setting ridgelines.orbs ${setting.path}`,
						{
							pattern: underOrbs({ size: 0.4 }, orbShowing(setting.path)),
							motion: outAndBack({
								[`ridgelines.orbs.o2.${setting.path}`]: [
									DEFAULT_PATTERN.ridgelines.orbs[0][setting.path as "x"],
									ownFarOf(setting),
								],
							}),
						},
					],
				]
			: [],
	),
	...WARP_SETTINGS.flatMap((setting): (typeof MOVING)[number][] =>
		setting.type === "number"
			? [
					[
						`setting opArt.warps ${setting.path}`,
						{
							pattern: withWarp({}),
							motion: outAndBack({
								[`opArt.warps.w2.${setting.path}`]: [0.5, ownFarOf(setting)],
							}),
						},
					],
				]
			: [],
	),
	...PIXEL_THINGS.flatMap(({ thing, setting }): (typeof MOVING)[number][] => {
		if (setting.type !== "number" && setting.type !== "color") {
			return [];
		}

		const [from, to] =
			setting.type === "color" ? ["#cc3322", "#3366cc"] : [undefined, ownFarOf(setting)];
		const [first, , part] = setting.path.split(".");
		const path = `pixelLand.things.${thing.id}.${part ? `${first}.${thing.flowers[0].id}.${part}` : first}`;

		if (!isKeyframable(withPixelThing(thing, setting.path, from ?? 0.1), path)) {
			return [];
		}

		const held = part ? thing.flowers[0][part as "amount"] : thing[first as "size"];
		const start = from ?? held ?? 0.1;

		return [
			[
				`setting pixelLand.things ${setting.path} of ${thing.id}`,
				{
					pattern: withPixelThing(thing, setting.path, start),
					motion: outAndBack({ [path]: [start, to] }),
				},
			],
		];
	}),
	...["lake", "alpine", "shore", "forest", "islands", "desert", "city"].map(
		(variant): (typeof MOVING)[number] => [
			`flowShift and a day of pixelLand ${variant}`,
			{
				pattern: { ...withPixelLand({ dealsThings: true, things: [] }), variant },
				motion: outAndBack({ flowShift: [0, 0.7], "pixelLand.dayShift": [0, 1.3] }),
			},
		],
	),
	[
		"setting opArt.tunnels x y",
		{
			pattern: withTunnels,
			motion: outAndBack({ "opArt.tunnels.t2.x": [0.74, 0.6], "opArt.tunnels.t2.y": [0.3, 0.55] }),
		},
	],
	[
		"setting opArt.tunnels twist and color",
		{
			pattern: withTunnels,
			motion: outAndBack({
				"opArt.tunnels.t1.twist": [0.4, -0.4],
				"opArt.tunnels.t2.accentStrength": [0.6, 0],
				"opArt.tunnels.t2.tone": [0.5, 1],
			}),
		},
	],
	...CITY_ITEMS.flatMap(({ name, list, item, setting }): (typeof MOVING)[number][] =>
		setting.type === "number"
			? [
					[
						`setting city.${name} ${setting.path}`,
						{
							pattern: withCity({}),
							motion: outAndBack({
								[`city.${list}.${item.id}.${setting.path}`]: [
									item[setting.path as keyof typeof item],
									ownFarOf(setting),
								],
							}),
						},
					],
				]
			: [],
	),
	...["metropolis", "blocks", "oldTown"].map((variant): (typeof MOVING)[number] => [
		`flowShift and a day of city ${variant}`,
		{
			pattern: withCity({}, { variant }),
			motion: outAndBack({ flowShift: [0, 0.7], "city.hour": [8, 32] }),
		},
	]),
	...["checks", "stripes", "dots", "cubes", "tunnel"].map((variant): (typeof MOVING)[number] => [
		`flowShift opArt ${variant}`,
		{ pattern: { ...withWarp({}), variant }, motion: outAndBack({ flowShift: [0, 0.7] }) },
	]),
	...PART_SETTINGS.flatMap(({ list, id, setting }): (typeof MOVING)[number][] => {
		const pattern = withPart(list, {});
		const path = `guilloche.${list}.${id}.${setting.path}`;

		return setting.type === "number" && isKeyframable(pattern, path)
			? [
					[
						`setting guilloche.${list} ${setting.path}`,
						{
							pattern,
							motion: outAndBack({ [path]: [settingValue(pattern, path), ownFarOf(setting)] }),
						},
					],
				]
			: [];
	}),
	[
		"setting of places in a guilloche",
		{
			pattern: { ...withPart("rosettes", {}), guilloche: GuillocheSchema.parse(TWO_PARTS) },
			motion: outAndBack({
				"guilloche.rosettes.r2.x": [0.66, 0.55],
				"guilloche.rosettes.r1.y": [0.5, 0.3],
				"guilloche.ribbons.n2.points.p2.y": [0.4, 0.7],
			}),
		},
	],
	...GUILLOCHE_STYLES.map((variant): (typeof MOVING)[number] => [
		`flowShift guilloche ${variant}`,
		{
			pattern: withVariant({ ...DEFAULT_PATTERN, kind: "guilloche", size: 14 }, variant),
			motion: outAndBack({
				flowShift: [0, 1],
				colorOffset: [0, 0.7],
				"guilloche.relief": [0.8, 1.4],
			}),
		},
	]),
	...PLANTINGS.flatMap((variant): typeof MOVING => [
		[
			`flowShift botanical ${variant}`,
			{ pattern: { ...withPlants(), variant }, motion: outAndBack({ flowShift: [0, 0.7] }) },
		],
		[
			`growing botanical ${variant}`,
			{ pattern: { ...withPlants(), variant }, motion: outAndBack({ "botanical.growth": [0, 1] }) },
		],
	]),
	...LANDFORM_SETTINGS.flatMap((setting): (typeof MOVING)[number][] =>
		setting.type === "number"
			? [
					[
						`setting ridgelines.landforms ${setting.path}`,
						{
							pattern: withLandforms("massif", {}, { x: 0.3, height: 0.3, width: 0.3 }),
							motion: outAndBack({
								[`ridgelines.landforms.p2.${setting.path}`]: [0.3, ownFarOf(setting)],
							}),
						},
					],
				]
			: [],
	),
	...["massif", "range", "islands"].map((variant): (typeof MOVING)[number] => [
		`flowShift ridgelines ${variant} with peaks and valleys`,
		{
			pattern: withLandforms(variant, ...LANDFORMS[1][1], { x: 0.75, y: 0.6, height: -0.4 }),
			motion: outAndBack({ flowShift: [0, 1] }),
		},
	]),
	...CONNECTIONS.map(([name, heat]): (typeof MOVING)[number] => [
		`connection ${name} flowing`,
		{
			pattern: { ...withSomeOfAll("heatmap"), heat },
			motion: outAndBack({ flowShift: [0, 1], fieldShift: [0, 1] }),
		},
	]),
	...[
		["bend", -0.5, 0.8],
		["waveCount", 1, 6],
		["pathCount", 3, 30],
		["fan", 0, 0.7],
		["pulseStrength", 0.1, 1],
		["pulseCount", 1, 5],
		["sway", 0, 0.8],
	].map(([part, from, to]): (typeof MOVING)[number] => [
		`setting heat.connections ${part}`,
		{
			pattern: { ...withSomeOfAll("heatmap"), flowShift: 0.3, heat: CONNECTIONS[2][1] },
			motion: outAndBack({ [`heat.connections.c1.${part}`]: [from, to] }),
		},
	]),
	// The examples pinned so far.
	// A new one needs none of its own: every setting, ease and kind it could be made of is pinned above.
	...PATTERN_EXAMPLES.filter(
		({ id }) => `example ${id} at ${MOMENTS[0]}` in MOVING_FINGERPRINTS,
	).map(({ id, settings, motion }): (typeof MOVING)[number] => [
		`example ${id}`,
		{ pattern: settings, motion },
	]),
];

/** A moving link opened as the page opens it, and its picture at a share of its loop. */
const movingAt = (held: (typeof MOVING)[number][1], share: number): IPatternPicture => {
	const link = Buffer.from(
		JSON.stringify({ v: FINGERPRINTS_VERSION, ...held, width: 480, height: 360 }),
	).toString("base64url");
	const picture = patternFromLink(link, one("", {})[1]);

	if (!picture?.motion) {
		throw new Error("the link didn't open moving");
	}

	const { motion, ...still } = picture;

	return { ...still, settings: settingsAt(picture.settings, motion, share * motion.duration) };
};

/** Each kind that can repeat as a tile, laid each way, in its styles and colorings by turns. */
const REPEATING: [string, IPatternPicture][] = PATTERN_KINDS.flatMap(({ id, variants }) => {
	const styles = (variants?.map(({ value }) => value) ?? ["default"]).filter(
		(variant) => whyNoRepeat({ kind: id, variant }) === null,
	);

	return styles.flatMap((variant, style) =>
		(["straight", "halfDrop", "brick"] as const)
			.filter((_, i) => style === 0 || i === style % 3)
			.map((repeatLayout, i) =>
				one(`${id} ${variant} ${repeatLayout}`, {
					kind: id,
					variant,
					size: 40,
					stray: 0.4,
					coloring: COLORINGS[(style + i) % COLORINGS.length],
					hasLines: i % 2 === 0,
					lineStyle: LINE_STYLES[(style + i) % LINE_STYLES.length],
					repeats: true,
					repeatLayout,
				}),
			),
	);
});

const REPEATING_FINGERPRINTS: Record<string, string> = {
	"triangles default straight": "291f52ab39aa02de",
	"triangles default halfDrop": "f13003ef2e85c85a",
	"triangles default brick": "2223f27a0fbda15c",
	"shards default straight": "6335820119b533ad",
	"shards default halfDrop": "2a7dd5283fb14a06",
	"shards default brick": "ccb2fd5453acf229",
	"splinters default straight": "63e1a9d9eda8eda6",
	"splinters default halfDrop": "53ee2bd589608826",
	"splinters default brick": "d0a5b3f001d560f4",
	"cells default straight": "97ef9d9b963b7e08",
	"cells default halfDrop": "f2de6c825a292d50",
	"cells default brick": "f7635e579c76a582",
	"squares default straight": "efde45d507ed42fa",
	"squares default halfDrop": "110c5f8e34e59ed5",
	"squares default brick": "c5a21970b3dade64",
	"hexagons default straight": "e814e6f62fd35216",
	"hexagons default halfDrop": "1beac1dc90033437",
	"hexagons default brick": "3dc7cc65872bd039",
	"cubes default straight": "588336c7ec98c2ab",
	"cubes default halfDrop": "5db6f61fa303958e",
	"cubes default brick": "754308486859a68d",
	"bricks running straight": "b69e393eaa484c48",
	"bricks running halfDrop": "a32907b1c429b8c0",
	"bricks running brick": "c3caa18865cb009f",
	"bricks stacked halfDrop": "ed0aad40161c42e9",
	"bricks basket brick": "c5d4e90c58300176",
	"herringbone default straight": "435f0690109e26a4",
	"herringbone default halfDrop": "123c8aaca2bfb7ed",
	"herringbone default brick": "c3b0a93f15e4a5d8",
	"chevrons up straight": "8efb93deca23efbb",
	"chevrons up halfDrop": "1b5d164b69f2c89d",
	"chevrons up brick": "bbe9340892296455",
	"chevrons down halfDrop": "cd1d81463749f217",
	"chevrons classic brick": "03c204613938b460",
	"quilt default straight": "60dd2856a97b1e5d",
	"quilt default halfDrop": "18feaaad7d730d94",
	"quilt default brick": "abf6af2a72736538",
	"stripes default straight": "e9bda6cb6f42b4e4",
	"stripes default halfDrop": "260d56b5cb97f3d9",
	"stripes default brick": "9ba0e54bce0a3bd9",
	"waves bands straight": "072f976ba5be1995",
	"waves bands halfDrop": "9e780fb951263e3f",
	"waves bands brick": "e0cf23c855d02297",
	"waves lines halfDrop": "e4418359b652cd71",
	"peaks bands straight": "af771664eaee73ca",
	"peaks bands halfDrop": "d378d4c906657293",
	"peaks bands brick": "942697b5eeffff75",
	"peaks lines halfDrop": "62bbcc5966d044bb",
	"steps bands straight": "27ff981a0f06cfb8",
	"steps bands halfDrop": "5a90a8811d9690d5",
	"steps bands brick": "80a9008ff3762a68",
	"steps lines halfDrop": "d84e2f410fa71ec9",
	"plaid gingham straight": "a5f69de768fbc326",
	"plaid gingham halfDrop": "89e493cf2c57a1a1",
	"plaid gingham brick": "b79f2e8ea2fd69c9",
	"plaid tartan halfDrop": "addf2e048a11d711",
	"scales rings straight": "85fb3dbedd14fd58",
	"scales rings halfDrop": "d619855d27376c63",
	"scales rings brick": "405b77e8df8c5ab6",
	"scales flat halfDrop": "51970dd51549612f",
	"arches corners straight": "0ed037627c48bf4f",
	"arches corners halfDrop": "89499d4d5f0b12c3",
	"arches corners brick": "189e780b92b5a818",
	"arches rainbows halfDrop": "49fb94ef6023b0d5",
	"arches rings brick": "f7861b47824b48a4",
	"wash default straight": "0d536d6d2edeb0b7",
	"wash default halfDrop": "92b91d987342772f",
	"wash default brick": "707412b44bfe5d56",
	"bubbles default straight": "a1c19290e0a29c28",
	"bubbles default halfDrop": "4d961064ad7b3c45",
	"bubbles default brick": "053dfa02ac3d4e9f",
	"dots default straight": "f9bdd5936776c2b9",
	"dots default halfDrop": "3ceb2512c9536dfb",
	"dots default brick": "7b790a92213cb3a4",
	"blobs default straight": "43340f36caf897de",
	"blobs default halfDrop": "a7f0b06abb9654f1",
	"blobs default brick": "802e1d57a80f7f69",
	"confetti default straight": "5f5a40a11aec74e2",
	"confetti default halfDrop": "81e75dcc85cb7fb4",
	"confetti default brick": "93f6b8fe7866706c",
	"contours lines straight": "43479a7d23c0379a",
	"contours lines halfDrop": "a48c09b569b07329",
	"contours lines brick": "476c443bc8dcaae3",
	"contours bands halfDrop": "a7593795a41d4f6a",
	"truchet arcs straight": "16c2e4ceded17c1e",
	"truchet arcs halfDrop": "6524eec9a523cd3f",
	"truchet arcs brick": "0b7268e08a84317c",
	"truchet lines halfDrop": "215949055168ea8a",
	"truchet triangles brick": "63c286a42cce9ece",
	"flow even straight": "ce6cc9495fe15083",
	"flow even halfDrop": "273da2f4d178e29a",
	"flow even brick": "1bac2db4d46a511b",
	"flow tapered halfDrop": "7a4a899615db8fd6",
	"botanical trailing straight": "1b198548fb8863e2",
	"botanical trailing halfDrop": "cd6342ddf07d9542",
	"botanical trailing brick": "53becba6a780a438",
	"botanical foliage halfDrop": "92e113462d6f2619",
	"botanical scattered brick": "f0c82ace7a6f9c3a",
};

/** What's drawn, a kind at a time, with the grids together after them. */
/**
 * The same with a name each, since a fingerprint goes by it.
 * Of those that share a name the last keeps it, and the ones before it are numbered.
 */
const eachNamed = <T>(all: [string, T][]) =>
	all.map(([name, one], index): [string, T] => {
		const isLast = !all.slice(index + 1).some(([other]) => other === name);
		const before = all.slice(0, index).filter(([other]) => other === name).length;

		return [isLast ? name : `${name}, number ${before + 1}`, one];
	});

const STILL_ONES = eachNamed(PICTURES);
const MOVING_ONES = eachNamed(MOVING);

const byKind = <T>(all: T[], pictureOf: (one: T) => IPatternPicture): [string, T[]][] => {
	const kinds = new Map<string, T[]>();

	for (const one of all) {
		const { grid, settings } = pictureOf(one);
		const kind = grid.enabled ? "a grid" : settings.kind;
		kinds.set(kind, [...(kinds.get(kind) ?? []), one]);
	}

	return [...kinds];
};

describe("what links draw", () => {
	itOnce("is taken again the same way each time", () => {
		const [, picture] = PICTURES[0];
		expect(fingerprintOf(picture)).toBe(fingerprintOf(picture));
	});

	// The fingerprints can't see this.
	itOnce("shades a Facets pattern the same each time it's made", () => {
		const picture: IPatternPicture = {
			settings: { ...DEFAULT_PATTERN, kind: "triangles", coloring: "facets", seed: 4242 },
			grid: DEFAULT_GRID,
			width: 800,
			height: 600,
		};
		const colorsOf = () =>
			JSON.stringify(buildDisplayList(docOfPicture(picture), 0)).match(/#[0-9a-f]{6}/g);
		const first = colorsOf();
		expect(new Set(first).size, "its surfaces stray from each other").toBeGreaterThan(10);
		expect(colorsOf()).toEqual(first);
		// Another throw strays otherwise.
		picture.settings = { ...picture.settings, seed: 4243 };
		expect(colorsOf()).not.toEqual(first);
	});

	it.each(inThisPart(VERSION_1_LINKS))(
		"from version 1 draw %s as they did, alone and as a grid's tile",
		(_name, pattern, alone, asTile) => {
			expect(fingerprintOf(openedVersion1(pattern, false))).toBe(alone);
			expect(fingerprintOf(openedVersion1(pattern, true)), "as a tile").toBe(asTile);
		},
	);

	it.each(
		inThisPart(
			(
				[
					[2, VERSION_2_GRIDS],
					[3, VERSION_3_GRIDS],
					[4, VERSION_4_GRIDS],
					[5, VERSION_5_GRIDS],
					[6, VERSION_6_GRIDS],
					[7, VERSION_7_GRIDS],
					[8, VERSION_8_GRIDS],
					[9, VERSION_9_GRIDS],
					[10, VERSION_10_GRIDS],
					[11, VERSION_11_GRIDS],
					[12, VERSION_12_GRIDS],
					[13, VERSION_13_GRIDS],
					[14, VERSION_14_GRIDS],
					[15, VERSION_15_GRIDS],
					[16, VERSION_16_GRIDS],
					[17, VERSION_17_GRIDS],
					[18, VERSION_18_GRIDS],
					[19, VERSION_19_GRIDS],
					[20, VERSION_20_GRIDS],
					[21, VERSION_21_GRIDS],
					[22, VERSION_22_GRIDS],
					[23, VERSION_23_GRIDS],
					[24, VERSION_24_GRIDS],
					[25, VERSION_25_GRIDS],
					[26, VERSION_26_GRIDS],
					[27, VERSION_27_GRIDS],
					[28, VERSION_28_GRIDS],
					[29, VERSION_29_GRIDS],
					[30, VERSION_30_GRIDS],
					[31, VERSION_31_GRIDS],
					[32, VERSION_32_GRIDS],
					[33, VERSION_33_GRIDS],
					[34, VERSION_34_GRIDS],
					[37, VERSION_37_GRIDS],
				] as const
			).flatMap(([v, grids]) =>
				grids.map(([seed, fingerprint]) => [v, seed, fingerprint] as const),
			),
		),
	)(
		"from version %i keep what a grid of seed %i throws, from the kinds there were then",
		(v, seed, fingerprint) => {
			const link = Buffer.from(
				JSON.stringify({
					v,
					pattern: { kind: "squares" },
					// A grid that doesn't say which version's kinds it throws throws its own version's.
					grid: { enabled: true, seed },
					width: 800,
					height: 600,
				}),
			).toString("base64url");
			const opened = patternFromLink(link, one("", {})[1]);

			if (!opened) {
				throw new Error("the link didn't open");
			}

			expect(fingerprintOf(opened)).toBe(fingerprint);
			// Copied again, a link of this version, it's still the same grid.
			const again = patternFromLink(patternToLink(opened), one("", {})[1]);
			expect(again && fingerprintOf(again), "copied").toBe(fingerprint);
		},
	);

	it.each(inThisPart(VERSION_13_WAVES))(
		"from version 13 draw a land of %s as they did",
		(_name, land, was) => {
			const settings = { variant: "waves", size: 60, count: 14, flowShift: 0.1, stray: 0.4 };
			const link = Buffer.from(
				JSON.stringify({
					v: 13,
					pattern: { kind: "ridgelines", ...settings, ridgelines: { landforms: [], ...land } },
					width: 480,
					height: 360,
				}),
			).toString("base64url");
			const opened = patternFromLink(link, one("", {})[1]);
			expect(opened && fingerprintOf(opened)).toBe(was);
		},
	);

	itOnce("were taken for this version of the generator", () => {
		expect(
			PATTERN_LINK_VERSION,
			"PATTERN_LINK_VERSION went up: take the fingerprints again for the new version",
		).toBe(FINGERPRINTS_VERSION);
	});

	it.each(byKind(inThisPart(STILL_ONES), ([, picture]) => picture))(
		"%s stays as it was for this version of the generator",
		{ timeout: 180_000 },
		(_kind, pictures) => {
			const now = Object.fromEntries(pictures.map(([name, picture]) => [name, takenOf(picture)]));

			if (process.env.FINGERPRINTS) {
				console.log(JSON.stringify(now, null, "\t"));
			}

			for (const [name, fingerprint] of Object.entries(now)) {
				expect(
					fingerprint,
					`${name} draws something else now, so links that hold it change: undo that, or raise PATTERN_LINK_VERSION and turn older links' settings into ones that draw as before (see the comment at the top of this file)`,
				).toBe(FINGERPRINTS[name]);
			}
		},
	);

	itOnce("repeats as it did, for each kind that can", { timeout: 60_000 }, () => {
		const now = Object.fromEntries(REPEATING.map(([name, picture]) => [name, takenOf(picture)]));

		if (process.env.FINGERPRINTS) {
			console.log(JSON.stringify(now, null, "\t"));
		}

		for (const [name, fingerprint] of Object.entries(now)) {
			expect(
				fingerprint,
				`${name}: links to tiles that repeat draw something else now (see the comment at the top of this file)`,
			).toBe(REPEATING_FINGERPRINTS[name]);
		}
	});

	it.each(byKind(inThisPart(MOVING_ONES), ([, held]) => movingAt(held, MOMENTS[0])))(
		"%s moves as it did, at moments through each moving link's loop",
		{ timeout: 180_000 },
		(_kind, links) => {
			const now: Record<string, string> = {};

			for (const [name, held] of links) {
				for (const share of MOMENTS) {
					now[`${name} at ${share}`] = takenOf(movingAt(held, share));
				}

				expect(
					new Set(MOMENTS.map((share) => now[`${name} at ${share}`])).size,
					`${name} doesn't move, so this would see no change to it`,
				).toBeGreaterThan(1);
			}

			if (process.env.FINGERPRINTS) {
				console.log(JSON.stringify(now, null, "\t"));
			}

			for (const [name, fingerprint] of Object.entries(now)) {
				expect(
					fingerprint,
					`${name}: moving links that hold this move or draw otherwise now. Undo that, or raise PATTERN_LINK_VERSION and turn older links into ones that move as before (see the comment at the top of this file)`,
				).toBe(MOVING_FINGERPRINTS[name]);
			}
		},
	);

	itOnce("has a moving link for every fingerprint of one", () => {
		const now = new Set(
			MOVING_ONES.flatMap(([name]) => MOMENTS.map((share) => `${name} at ${share}`)),
		);
		expect(Object.keys(MOVING_FINGERPRINTS).filter((name) => !now.has(name))).toEqual([]);
	});

	itOnce("has a moving link for every setting that takes keyframes", () => {
		const moved = new Set(
			MOVING.flatMap(([, { motion }]) =>
				(motion as { tracks: { property: string }[] }).tracks.map((track) =>
					track.property.startsWith("colors.") ? "colors" : track.property,
				),
			),
		);
		const settings = { ...DEFAULT_PATTERN, lineColor: "#ff0000" };
		const movable = Object.entries(settings)
			.flatMap(([key, value]) =>
				(OWN_KEYS as readonly string[]).includes(key)
					? Object.keys(value as object).map((name) => `${key}.${name}`)
					: [key],
			)
			.filter((key) => [key, `${key}.0`].some((path) => isKeyframable(settings, path)));
		expect(movable.length).toBeGreaterThan(10);
		expect(movable.filter((key) => !moved.has(key))).toEqual([]);
	});
});
