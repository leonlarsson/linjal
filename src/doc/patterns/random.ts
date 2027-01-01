import { lightnessOf } from "#/lib/color";
import { seededRandom } from "#/lib/math";

import { asciiLook } from "./ascii/ascii";
import { blackHoleLook } from "./blackHole/blackHoleLook";
import { botanicalLook } from "./botanical/botanicalLooks";
import { carvedLook } from "./carved/carvedLook";
import { circuitLook } from "./circuitBoard/circuitStyles";
import { cityLook } from "./city/cityPlaces";
import { PATTERN_COLOR_SETS } from "./colors";
import { coralLook } from "./coral/coralStyles";
import { DEFAULT_PATTERN } from "./defaults";
import { engravingLook } from "./engraving/engravingLook";
import { figuresLook } from "./figures/figures";
import { fluxLook } from "./flux/fluxDeals";
import { foldedLook } from "./folded/foldedLook";
import { glassLightsLook } from "./glassLights/glassLayout";
import { guillocheLook } from "./guilloche/guillocheLook";
import { PATTERN_KINDS, patternKindOf } from "./kinds/kinds";
import { PATTERN_FAMILIES, type TPatternKind } from "./kinds/kindTypes";
import { lightBarsLook } from "./lightBars/lightLook";
import { drawsLines, linesOf } from "./lines";
import { mapLook } from "./map/map";
import { marblingLook } from "./marbling/marblingLook";
import { metroLook } from "./metro/metroLooks";
import { midCenturyLook } from "./midCentury/midCenturyLook";
import { withOneLineLook } from "./oneLine/oneLineLooks";
import { opArtLook } from "./opArt/opArtLook";
import type { TPattern } from "./patternSchema";
import { petalsLook } from "./petals/petalsLook";
import { pixelLandLook } from "./pixelLand/pixelLook";
import { readoutsLook } from "./readouts/readouts";
import { ridgelinesLook } from "./ridgelines/ridgelineThrows";
import { scanlinesLook } from "./scanlines/scanlinesLook";
import { ownSettingsOf, withOwnThrown } from "./settings/ownSettings";
import { spectrogramLook } from "./spectrogram/spectrogramLook";
import { splitColorLook } from "./splitColor/splitLook";
import { turingLook } from "./turing/turing";
import { withWeaveLook } from "./weave/weaveLooks";
import { wireframeLook } from "./wireframe/wireframeLook";

/** How many a random pattern has, from the fewest: bands drawn as lines alone want many more of them. */
export const thrownCountsOf = (options: Pick<TPattern, "kind" | "variant">): [number, number] => {
	const { family, randomCounts } = patternKindOf(options.kind);

	return drawsLines(options) && family === "layers" ? [12, 30] : (randomCounts ?? [3, 8]);
};

/**
 * A whole pattern at random.
 * The same seed is the same pattern among the kinds there were in the link version `kindsAsOf`.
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
	// A family first, then a kind in it.
	// So the many tilings don't crowd out the few kinds of lines and scattered shapes.
	// With `keptKind`, everything else is thrown for that kind (Remix).
	const family = pick(PATTERN_FAMILIES);
	const thrown = pick(
		PATTERN_KINDS.filter((one) => one.family === family.id && (one.addedIn ?? 0) <= kindsAsOf),
	);
	const kind = keptKind ? patternKindOf(keptKind) : thrown;
	const set = pick(PATTERN_COLOR_SETS.filter((one) => (one.addedIn ?? 0) <= kindsAsOf)).colors;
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
		...DEFAULT_PATTERN,
		kind: kind.id,
		size,
		stray: share(0, 1),
		count: between(fewest, most),
		height: share(0.2, 0.9),
		angle: between(-12, 12) * 15,
		coloring: pick(["gradient", "gradient", "palette", "tiled", "facets"] as const),
		gradientShape: pick(["linear", "linear", "radial", "conic", "spiral"] as const),
		hasLines,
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
		markShape: kind.markShapes
			? random() < 0.5
				? kind.markShapes[0]
				: pick(kind.markShapes.filter((one) => (kind.marksAddedIn?.[one] ?? 0) <= kindsAsOf))
			: "mixed",
		center: random() < 0.3 ? [share(0.15, 0.85), share(0.15, 0.85)] : [0.5, 0.5],
		twist: kind.id === "rays" && random() < 0.45 ? Math.round((random() - 0.5) * 30) / 10 : 0,
		cellGap: kind.uses.includes("cellGap") && random() < 0.3 ? share(0.04, 0.25) : 0,
		seed: between(1, 9999),
		// Now and then one colour takes much more of it than the rest.
		colorShares: random() < 0.25 ? colors.map(() => pick([1, 1, 1, 3, 5])) : [],
		...(hasLines
			? picked?.thrownOutlinedAs
				? { variant: picked.thrownOutlinedAs }
				: {}
			: picked?.thrownAs),
	};

	return ownSettingsOf(kind.id).length > 0 ? withOwnLook(settings, random) : settings;
};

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

const withOwnLook = (
	settings: Omit<TPattern, "box">,
	random: () => number,
): Omit<TPattern, "box"> => {
	const thrown = withOwnThrown(settings, random);

	if (thrown.kind === "folded") {
		return foldedLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "midCentury") {
		return midCenturyLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "petals") {
		return petalsLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "marbling") {
		return marblingLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "oneLine") {
		return withOneLineLook(settings, random);
	}

	if (thrown.kind === "nuIndustrial") {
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
			cellGap: random() < 0.7 ? 0 : 0.04,
		};
	}

	if (thrown.kind === "sashiko") {
		const sets = patternKindOf(thrown.kind).colorSets ?? PATTERN_COLOR_SETS;
		const [isOwn, dealt, isUpright, turn, thickness] = Array.from({ length: 5 }, random);

		return {
			...thrown,
			colors: isOwn < 0.8 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors,
			angle: isUpright < 0.88 ? 0 : [45, 90, -45, 30][Math.floor(turn * 4)],
			lineStyle: "solid",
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

	if (thrown.kind === "metro") {
		return metroLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "flux") {
		return fluxLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "carved") {
		return carvedLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}

	if (thrown.kind === "blackHole") {
		return blackHoleLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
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

	if (thrown.kind === "wireframe") {
		return wireframeLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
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
