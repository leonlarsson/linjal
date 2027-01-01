import { AsciiSchema } from "./ascii/asciiSchema";
import { BlackHoleSchema } from "./blackHole/blackHoleSchema";
import { BotanicalSchema } from "./botanical/botanicalSchema";
import { CarvedSchema } from "./carved/carvedSchema";
import { CircuitBoardSchema } from "./circuitBoard/circuitSchema";
import { CitySchema } from "./city/citySchema";
import { CoralSchema } from "./coral/coralSchema";
import { DitherSchema } from "./dither/ditherSchema";
import { EngravingSchema } from "./engraving/engravingSchema";
import { FiguresSchema } from "./figures/figureSchema";
import { FluxSchema } from "./flux/fluxSchema";
import { FoldedSchema } from "./folded/foldedSchema";
import { GlassLightsSchema } from "./glassLights/glassLightSchema";
import { GrowthSchema } from "./growth/growthSchema";
import { partsOfStyle } from "./guilloche/guillocheLook";
import { GuillocheSchema } from "./guilloche/guillocheSchema";
import { HeatSchema } from "./heatMap/heatSchema";
import { LightBarsSchema } from "./lightBars/lightBarSchema";
import { MapSchema } from "./map/mapSchema";
import { MarblingSchema } from "./marbling/marblingSchema";
import { MetroSchema } from "./metro/metroSchema";
import { MidCenturySchema } from "./midCentury/midCenturySchema";
import { NuIndustrialSchema } from "./nuIndustrial/nuIndustrialSchema";
import { OneLineSchema } from "./oneLine/oneLineSchema";
import { OpArtSchema } from "./opArt/opArtSchema";
import type { TPattern } from "./patternSchema";
import { PetalsSchema } from "./petals/petalsSchema";
import { PixelLandSchema } from "./pixelLand/pixelLandSchema";
import { ReadoutsSchema } from "./readouts/readoutSchema";
import { RidgelinesSchema } from "./ridgelines/ridgelineSchema";
import { SashikoSchema } from "./sashiko/sashikoSchema";
import { ScanlinesSchema } from "./scanlines/scanlineSchema";
import { WHOLE_PATTERN } from "./shared/crop";
import { SpectrogramSchema } from "./spectrogram/spectrogramSchema";
import { SplitSchema } from "./splitColor/splitColorSchema";
import { TruchetSchema } from "./tilings/truchetSchema";
import { TuringSchema } from "./turing/turingSchema";
import { WeaveSchema } from "./weave/weaveSchema";
import { WireframeSchema } from "./wireframe/wireframeSchema";

export const DEFAULT_PATTERN: Omit<TPattern, "box"> = {
	kind: "triangles",
	size: 40,
	stray: 0.5,
	count: 5,
	height: 0.5,
	angle: 45,
	coloring: "gradient",
	gradientShape: "linear",
	hasLines: false,
	lineWidth: 1,
	lineColor: null,
	lineStyle: "solid",
	colors: ["#1d1b4b", "#7a3cff", "#ff3d81", "#ffc53d"],
	margin: 0,
	variant: "",
	markShape: "mixed",
	center: [0.5, 0.5],
	twist: 0,
	cellGap: 0,
	seed: 1,
	colorShares: [],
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
	guilloche: GuillocheSchema.parse(partsOfStyle("banknote")),
	botanical: BotanicalSchema.parse({}),
	engraving: EngravingSchema.parse({}),
	spectrogram: SpectrogramSchema.parse({}),
	scanlines: ScanlinesSchema.parse({}),
	growth: GrowthSchema.parse({}),
	split: SplitSchema.parse({}),
	lightBars: LightBarsSchema.parse({}),
	glassLights: GlassLightsSchema.parse({}),
	ascii: AsciiSchema.parse({}),
	wireframe: WireframeSchema.parse({}),
	readouts: ReadoutsSchema.parse({}),
	figures: FiguresSchema.parse({}),
	turing: TuringSchema.parse({}),
	circuitBoard: CircuitBoardSchema.parse({}),
	coral: CoralSchema.parse({}),
	flux: FluxSchema.parse({}),
	carved: CarvedSchema.parse({}),
	blackHole: BlackHoleSchema.parse({}),
	folded: FoldedSchema.parse({}),
	midCentury: MidCenturySchema.parse({}),
	marbling: MarblingSchema.parse({}),
	map: MapSchema.parse({}),
	metro: MetroSchema.parse({}),
	petals: PetalsSchema.parse({}),
	repeats: false,
	repeatLayout: "straight",
	finishes: [],
	crop: WHOLE_PATTERN,
};
