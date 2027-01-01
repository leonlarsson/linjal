import { asciiKind } from "../ascii/asciiKind";
import { blackHoleKind } from "../blackHole/blackHoleKind";
import { botanicalKind } from "../botanical/botanicalKind";
import { carvedKind } from "../carved/carvedKind";
import { circuitBoardKind } from "../circuitBoard/circuitBoardKind";
import { isometricCityKind } from "../city/isometricCityKind";
import { coralKind } from "../coral/coralKind";
import { ditherKind } from "../dither/ditherKind";
import { engravingKind } from "../engraving/engravingKind";
import { figuresKind } from "../figures/figuresKind";
import { fluxKind } from "../flux/fluxKind";
import { foldedKind } from "../folded/foldedKind";
import { glassLightsKind } from "../glassLights/glassLightsKind";
import { growthKind } from "../growth/growthKind";
import { guillocheKind } from "../guilloche/guillocheKind";
import { heatmapKind } from "../heatMap/heatKind";
import {
	archesKind,
	peaksKind,
	plaidKind,
	ringsKind,
	scalesKind,
	stepsKind,
	washKind,
	wavesKind,
} from "../layers/layerKinds";
import { lightBarsKind } from "../lightBars/lightBarsKind";
import { mapKind } from "../map/mapKind";
import { marblingKind } from "../marbling/marblingKind";
import {
	blobsKind,
	bubblesKind,
	confettiKind,
	contoursKind,
	dotsKind,
	flowKind,
	truchetKind,
} from "../marks/markKinds";
import { metroKind } from "../metro/metroKind";
import { midCenturyKind } from "../midCentury/midCenturyKind";
import { nuIndustrialKind } from "../nuIndustrial/nuIndustrialKind";
import { oneLineKind } from "../oneLine/oneLineKind";
import { opArtKind } from "../opArt/opArtKind";
import type { TPattern } from "../patternSchema";
import { petalsKind } from "../petals/petalsKind";
import { pixelLandKind } from "../pixelLand/pixelLandKind";
import { readoutsKind } from "../readouts/readoutsKind";
import { ridgelinesKind } from "../ridgelines/ridgelinesKind";
import { sashikoKind } from "../sashiko/sashikoKind";
import { scanlinesKind } from "../scanlines/scanlinesKind";
import { type TMarkShape } from "../shared/markShapes";
import { spectrogramKind } from "../spectrogram/spectrogramKind";
import { splitColorKind } from "../splitColor/splitColorKind";
import {
	bricksKind,
	cellsKind,
	chevronsKind,
	cubesKind,
	herringboneKind,
	hexagonsKind,
	penroseKind,
	quiltKind,
	raysKind,
	shardsKind,
	splintersKind,
	squaresKind,
	stripesKind,
	trianglesKind,
} from "../tilings/tilingKinds";
import { turingKind } from "../turing/turingKind";
import { weaveKind } from "../weave/weaveKind";
import { wireframeKind } from "../wireframe/wireframeKind";

import type { IPatternKind, TPatternKind, TPatternSetting } from "./kindTypes";

export const PATTERN_KINDS: IPatternKind[] = [
	trianglesKind,
	shardsKind,
	splintersKind,
	cellsKind,
	squaresKind,
	hexagonsKind,
	cubesKind,
	bricksKind,
	herringboneKind,
	chevronsKind,
	quiltKind,
	penroseKind,
	stripesKind,
	raysKind,
	wavesKind,
	peaksKind,
	stepsKind,
	ringsKind,
	plaidKind,
	scalesKind,
	archesKind,
	washKind,
	opArtKind,
	bubblesKind,
	dotsKind,
	blobsKind,
	confettiKind,
	contoursKind,
	truchetKind,
	flowKind,
	heatmapKind,
	ridgelinesKind,
	ditherKind,
	nuIndustrialKind,
	botanicalKind,
	sashikoKind,
	isometricCityKind,
	weaveKind,
	oneLineKind,
	pixelLandKind,
	guillocheKind,
	engravingKind,
	spectrogramKind,
	scanlinesKind,
	growthKind,
	splitColorKind,
	lightBarsKind,
	foldedKind,
	midCenturyKind,
	petalsKind,
	glassLightsKind,
	asciiKind,
	readoutsKind,
	figuresKind,
	turingKind,
	circuitBoardKind,
	coralKind,
	carvedKind,
	blackHoleKind,
	marblingKind,
	mapKind,
	metroKind,
	fluxKind,
	wireframeKind,
];

/** A kind's entry; an unknown id is the first. */
export const patternKindOf = (id: TPatternKind) =>
	PATTERN_KINDS.find((kind) => kind.id === id) ?? PATTERN_KINDS[0];

/** The variant a pattern takes: the one asked for when its kind has it, else the kind's first. */
export const variantOf = (options: Pick<TPattern, "kind" | "variant">) => {
	const { variants } = patternKindOf(options.kind);

	return variants?.some((one) => one.value === options.variant)
		? options.variant
		: (variants?.[0].value ?? "");
};

/** The outline its marks take: the one asked for when its kind offers it, else the kind's first. */
export const markShapeOf = (options: Pick<TPattern, "kind" | "markShape">): TMarkShape => {
	const { markShapes } = patternKindOf(options.kind);

	return markShapes?.includes(options.markShape)
		? options.markShape
		: (markShapes?.[0] ?? "circle");
};

/** Why a style doesn't draw by a setting of its kind, or null when it does. */
export const whyLeftOut = (
	options: Pick<TPattern, "kind" | "variant"> & Partial<Pick<TPattern, "pixelLand">>,
	setting: TPatternSetting,
): string | null => {
	const variant = variantOf(options);

	return (
		patternKindOf(options.kind).variants?.find((one) => one.value === variant)?.leavesOut?.[
			setting
		] ?? null
	);
};

/** What each outline a mark can take is called. */
export const MARK_SHAPE_NAMES: Record<TMarkShape, string> = {
	circle: "Circle",
	square: "Square",
	diamond: "Diamond",
	triangle: "Triangle",
	hexagon: "Hexagon",
	star: "Star",
	cross: "Cross",
	strip: "Strip",
	ring: "Ring",
	mixed: "Mixed",
	dash: "Dashes",
	split: "Splitting squares",
	half: "Half squares",
};
