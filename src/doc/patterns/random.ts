import { lightnessOf } from "#/lib/color";
import { seededRandom } from "#/lib/math";

import { asciiLook } from "./ascii/ascii";
import { AsciiSchema } from "./ascii/asciiSchema";
import { botanicalLook } from "./botanical/botanicalLooks";
import { BotanicalSchema } from "./botanical/botanicalSchema";
import { circuitLook } from "./circuitBoard/circuitBoard";
import { CircuitBoardSchema } from "./circuitBoard/circuitSchema";
import { cityLook } from "./city/cityPlaces";
import { CitySchema } from "./city/citySchema";
import { PATTERN_COLOR_SETS } from "./colors";
import { coralLook } from "./coral/coral";
import { CoralSchema } from "./coral/coralSchema";
import { DEFAULT_PATTERN } from "./defaults";
import { DitherSchema } from "./dither/ditherSchema";
import { engravingLook } from "./engraving/engravingLook";
import { EngravingSchema } from "./engraving/engravingSchema";
import { FiguresSchema } from "./figures/figureSchema";
import { figuresLook } from "./figures/figures";
import { glassLightsLook } from "./glassLights/glassLayout";
import { GlassLightsSchema } from "./glassLights/glassLightSchema";
import { GrowthSchema } from "./growth/growthSchema";
import { guillocheLook } from "./guilloche/guillocheLook";
import { HeatSchema } from "./heatMap/heatSchema";
import { PATTERN_KINDS, patternKindOf } from "./kinds/kinds";
import { PATTERN_FAMILIES, type TPatternKind } from "./kinds/kindTypes";
import { LightBarsSchema } from "./lightBars/lightBarSchema";
import { lightBarsLook } from "./lightBars/lightLook";
import { drawsLines, linesOf } from "./lines";
import { mapLook } from "./map/map";
import { MapSchema } from "./map/mapSchema";
import { NuIndustrialSchema } from "./nuIndustrial/nuIndustrialSchema";
import { withOneLineLook } from "./oneLine/oneLineLooks";
import { OneLineSchema } from "./oneLine/oneLineSchema";
import { opArtLook } from "./opArt/opArtLook";
import { OpArtSchema } from "./opArt/opArtSchema";
import type { TPattern } from "./patternSchema";
import { PixelLandSchema } from "./pixelLand/pixelLandSchema";
import { pixelLandLook } from "./pixelLand/pixelLook";
import { ReadoutsSchema } from "./readouts/readoutSchema";
import { readoutsLook } from "./readouts/readouts";
import { RidgelinesSchema } from "./ridgelines/ridgelineSchema";
import { ridgelinesLook } from "./ridgelines/ridgelineThrows";
import { SashikoSchema } from "./sashiko/sashikoSchema";
import { ScanlinesSchema } from "./scanlines/scanlineSchema";
import { scanlinesLook } from "./scanlines/scanlinesLook";
import { ownSettingsOf, withOwnThrown } from "./settings/ownSettings";
import { WHOLE_PATTERN } from "./shared/crop";
import { spectrogramLook } from "./spectrogram/spectrogramLook";
import { SpectrogramSchema } from "./spectrogram/spectrogramSchema";
import { SplitSchema } from "./splitColor/splitColorSchema";
import { splitColorLook } from "./splitColor/splitLook";
import { TruchetSchema } from "./tilings/truchetSchema";
import { turingLook } from "./turing/turing";
import { TuringSchema } from "./turing/turingSchema";
import { withWeaveLook } from "./weave/weaveLooks";
import { WeaveSchema } from "./weave/weaveSchema";

/** How many a random pattern has, from the fewest: bands drawn as lines alone want many more of them. */
export const thrownCountsOf = (options: Pick<TPattern, "kind" | "variant">): [number, number] => {
	const { family, randomCounts } = patternKindOf(options.kind);

	return drawsLines(options) && family === "layers" ? [12, 30] : (randomCounts ?? [3, 8]);
};

/**
 * A whole pattern at random: its kind, its colours and every setting, each within what
 * tends to look good. The same seed is the same pattern among the kinds there were in the link
 * version `kindsAsOf` (every kind, unless given).
 */
export const randomPattern = (
	seed: number,
	keptKind?: TPatternKind,
	kindsAsOf = Number.POSITIVE_INFINITY,
): Omit<TPattern, "box"> => {
	const random = seededRandom(seed * 2654435761 + 17);
	const pick = <T>(from: readonly T[]) => from[Math.floor(random() * from.length)];
	const between = (low: number, high: number) => Math.round(low + random() * (high - low));
	const share = (low: number, high: number) =>
		Math.round((low + random() * (high - low)) * 100) / 100;
	// A family first, then a kind in it, so the many tilings don't crowd out the few kinds of
	// lines and scattered shapes.
	// With `keptKind`, everything else is thrown for that kind (Remix); the throw is made all the
	// same, so a seed gives the same colours and settings either way.
	const family = pick(PATTERN_FAMILIES);
	const thrown = pick(
		PATTERN_KINDS.filter((one) => one.family === family.id && (one.addedIn ?? 0) <= kindsAsOf),
	);
	const kind = keptKind ? patternKindOf(keptKind) : thrown;
	const set = pick(PATTERN_COLOR_SETS.filter((one) => (one.addedIn ?? 0) <= kindsAsOf)).colors;
	// Sometimes the other way round, light first, and sometimes fewer of them.
	const ordered = random() < 0.25 ? [...set].reverse() : set;
	// Fewer is one gone after the first, so the base stays; a set of three or less stays whole.
	const colors =
		random() < 0.25 && ordered.length > 3 ? ordered.filter((_, index) => index !== 1) : ordered;
	// A style kept for old links that was thrown before is thrown as what it is now.
	const variants = kind.variants?.filter((one) => !one.isForOldLinks || one.thrownAs);
	const picked = variants ? pick(variants) : undefined;
	const variant = picked?.value ?? "";
	const isLines = drawsLines({ kind: kind.id, variant });
	const [fewest, most] = thrownCountsOf({ kind: kind.id, variant });
	const [smallest, largest] = kind.randomSizes;
	const size = between(smallest, largest);
	const isSpacedBySize = kind.id === "truchet" || kind.id === "flow";
	const hasLines =
		kind.family === "mesh"
			? random() < 0.35
			: ["outlines", "leaves", "contours"].includes(linesOf({ kind: kind.id, variant })) &&
				random() < 0.12;
	const settings: Omit<TPattern, "box"> = {
		kind: kind.id,
		size,
		stray: share(0, 1),
		count: between(fewest, most),
		height: share(0.2, 0.9),
		angle: between(-12, 12) * 15,
		coloring: pick(["gradient", "gradient", "palette", "tiled", "facets"] as const),
		gradientShape: pick(["linear", "linear", "radial", "conic", "spiral"] as const),
		hasLines,
		// Where size is how far apart its lines are, they're as heavy as that allows, so they
		// hold up from afar; contours and layers drawn as lines stay fine.
		lineWidth: isSpacedBySize
			? Math.max(Math.round(size * share(0.06, 0.2) * 2) / 2, 1.5)
			: isLines
				? pick([1, 1.5, 2, 2.5, 3])
				: pick([1, 1, 1.5, 2, 3]),
		lineColor: null,
		lineStyle: isLines
			? pick(["solid", "solid", "solid", "solid", "dashed"] as const)
			: pick(["solid", "solid", "dashed", "dotted"] as const),
		colors,
		margin: 0,
		variant,
		// The first a kind offers is its usual look: half the time it's that.
		markShape: kind.markShapes
			? random() < 0.5
				? kind.markShapes[0]
				: pick(kind.markShapes.filter((one) => (kind.marksAddedIn?.[one] ?? 0) <= kindsAsOf))
			: "mixed",
		center: random() < 0.3 ? [share(0.15, 0.85), share(0.15, 0.85)] : [0.5, 0.5],
		twist: kind.id === "rays" && random() < 0.45 ? Math.round((random() - 0.5) * 30) / 10 : 0,
		// Marks that touch are the usual look; now and then there's room between them.
		cellGap: kind.uses.includes("cellGap") && random() < 0.3 ? share(0.04, 0.25) : 0,
		seed: between(1, 9999),
		// Now and then one colour takes much more of it than the rest (thrown last, so every
		// seed's other settings are as they were).
		colorShares: random() < 0.25 ? colors.map(() => pick([1, 1, 1, 3, 5])) : [],
		shadeStrength: 1,
		marginPaint: null,
		borders: [],
		clipsToMargin: false,
		lineOpacity: 1,
		heavyLineEvery: 5,
		lineEnds: "auto",
		lineGapScale: 1,
		lineDashScale: 1,
		linePosition: "center",
		lineDashOffset: 0,
		colorOffset: 0,
		fieldShift: 0,
		fieldShiftReach: 0.25,
		flowShift: 0,
		heat: HeatSchema.parse({}),
		dither: DitherSchema.parse({}),
		nuIndustrial: NuIndustrialSchema.parse({}),
		truchet: TruchetSchema.parse({}),
		sashiko: SashikoSchema.parse({}),
		ridgelines: RidgelinesSchema.parse({}),
		city: CitySchema.parse({}),
		weave: WeaveSchema.parse({}),
		oneLine: OneLineSchema.parse({}),
		opArt: OpArtSchema.parse({}),
		pixelLand: PixelLandSchema.parse({}),
		guilloche: DEFAULT_PATTERN.guilloche,
		botanical: BotanicalSchema.parse({}),
		engraving: EngravingSchema.parse({}),
		spectrogram: SpectrogramSchema.parse({}),
		scanlines: ScanlinesSchema.parse({}),
		growth: GrowthSchema.parse({}),
		split: SplitSchema.parse({}),
		lightBars: LightBarsSchema.parse({}),
		glassLights: GlassLightsSchema.parse({}),
		ascii: AsciiSchema.parse({}),
		readouts: ReadoutsSchema.parse({}),
		figures: FiguresSchema.parse({}),
		turing: TuringSchema.parse({}),
		circuitBoard: CircuitBoardSchema.parse({}),
		coral: CoralSchema.parse({}),
		map: MapSchema.parse({}),
		repeats: false,
		repeatLayout: "straight",
		// A throw is of the pattern alone: what's done to the picture is for whoever makes it.
		finishes: [],
		crop: WHOLE_PATTERN,
		...(hasLines
			? picked?.thrownOutlinedAs
				? { variant: picked.thrownOutlinedAs }
				: {}
			: picked?.thrownAs),
	};

	return ownSettingsOf(kind.id).length > 0 ? withOwnLook(settings, random) : settings;
};

/** The styles it's thrown in: the calm ones oftener. */
const NU_INDUSTRIAL_STYLES = [
	"poster",
	"poster",
	"poster",
	"sheet",
	"sheet",
	"sheet",
	"panels",
	"icons",
	"tape",
];

/** A random pattern with its kind's own settings thrown too, and what goes with them. */
const withOwnLook = (
	settings: Omit<TPattern, "box">,
	random: () => number,
): Omit<TPattern, "box"> => {
	const thrown = withOwnThrown(settings, random);

	if (thrown.kind === "oneLine") {
		// A look sets all there is to it: how far its settings are thrown is for the moods to go by.
		return withOneLineLook(settings, random);
	}

	if (thrown.kind === "nuIndustrial") {
		// Its own colors suit it best, on any of them: the ground is the loudest thing.
		const sets = patternKindOf(thrown.kind).colorSets ?? PATTERN_COLOR_SETS;
		const [isOwn, dealt, ground, few, style] = [random(), random(), random(), random(), random()];
		const { colors } = sets[Math.floor(dealt * sets.length)];
		const first = Math.floor(ground * colors.length);
		const own = [colors[first], ...colors.filter((_, index) => index !== first)];
		const all = isOwn < 0.8 ? own : thrown.colors;
		// Three are enough more often than not: the ground, what's read on it, and one more.
		const ink = all
			.slice(1)
			.reduce((best, color) =>
				Math.abs(lightnessOf(color) - lightnessOf(all[0])) >
				Math.abs(lightnessOf(best) - lightnessOf(all[0]))
					? color
					: best,
			);
		const others = all.slice(1).filter((color) => color !== ink);

		return {
			...thrown,
			variant: NU_INDUSTRIAL_STYLES[Math.floor(style * NU_INDUSTRIAL_STYLES.length)],
			colors:
				few < 0.65 && others.length > 1
					? [all[0], ink, others[Math.floor((few / 0.65) * others.length)]]
					: all,
			// Plates sit edge to edge, or a hair apart.
			cellGap: random() < 0.7 ? 0 : 0.04,
		};
	}

	if (thrown.kind === "sashiko") {
		const sets = patternKindOf(thrown.kind).colorSets ?? PATTERN_COLOR_SETS;
		const [isOwn, dealt, isUpright, turn, thickness] = Array.from({ length: 5 }, random);

		return {
			...thrown,
			colors: isOwn < 0.8 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors,
			// Sewn along the cloth's own threads as a rule, or halfway across them.
			angle: isUpright < 0.88 ? 0 : [45, 90, -45, 30][Math.floor(turn * 4)],
			lineStyle: "solid",
			// As thick as goes with how large the motif is.
			lineWidth: Math.max(Math.round(thrown.size * (0.022 + thickness * 0.016) * 2) / 2, 2),
		};
	}

	if (thrown.kind === "ridgelines") {
		return ridgelinesLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "isometricCity") {
		return cityLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "weave") {
		return withWeaveLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "opArt") {
		return opArtLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "pixelLand") {
		return pixelLandLook(thrown, random);
	}

	if (thrown.kind === "guilloche") {
		return guillocheLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "botanical") {
		return botanicalLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "engraving") {
		return engravingLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "spectrogram") {
		return spectrogramLook(settings, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "scanlines") {
		return scanlinesLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "turing") {
		return turingLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "circuitBoard") {
		return circuitLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "coral") {
		return coralLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "map") {
		return mapLook(thrown, random);
	}

	if (thrown.kind === "figures") {
		return figuresLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "readouts") {
		return readoutsLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "ascii") {
		return asciiLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "glassLights") {
		return glassLightsLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "lightBars") {
		return lightBarsLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "splitColor") {
		return splitColorLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind !== "heatmap") {
		return thrown;
	}

	return {
		...thrown,
		// Fine lines and hotspots far apart: thick ones close together would only be a blot.
		lineWidth: 0.5 + Math.floor(random() * 4) * 0.5,
		height: 0.5 + Math.round(random() * 50) / 100,
		center: [0.5, 0.5],
		// Light can't shine on paper.
		heat: lightnessOf(thrown.colors[0]) > 0.62 ? { ...thrown.heat, glowStrength: 0 } : thrown.heat,
	};
};
