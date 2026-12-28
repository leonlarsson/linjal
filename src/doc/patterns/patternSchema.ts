import { z } from "zod";

import { FinishesSchema } from "../finishes/finishSchema";
import { PaintSchema } from "../schema/paint";
import { ColorSchema, PatternColorSchema } from "../schema/values";

import { AsciiSchema } from "./ascii/asciiSchema";
import { BotanicalSchema } from "./botanical/botanicalSchema";
import { CircuitBoardSchema } from "./circuitBoard/circuitSchema";
import { CitySchema } from "./city/citySchema";
import { CoralSchema } from "./coral/coralSchema";
import { DitherSchema } from "./dither/ditherSchema";
import { EngravingSchema } from "./engraving/engravingSchema";
import { FiguresSchema } from "./figures/figureSchema";
import { GlassLightsSchema } from "./glassLights/glassLightSchema";
import { GrowthSchema } from "./growth/growthSchema";
import { GuillocheSchema } from "./guilloche/guillocheSchema";
import { HeatSchema } from "./heatMap/heatSchema";
import { LightBarsSchema } from "./lightBars/lightBarSchema";
import { MapSchema } from "./map/mapSchema";
import { NuIndustrialSchema } from "./nuIndustrial/nuIndustrialSchema";
import { OneLineSchema } from "./oneLine/oneLineSchema";
import { OpArtSchema } from "./opArt/opArtSchema";
import { PixelLandSchema } from "./pixelLand/pixelLandSchema";
import { ReadoutsSchema } from "./readouts/readoutSchema";
import { RidgelinesSchema } from "./ridgelines/ridgelineSchema";
import { SashikoSchema } from "./sashiko/sashikoSchema";
import { ScanlinesSchema } from "./scanlines/scanlineSchema";
import { SpectrogramSchema } from "./spectrogram/spectrogramSchema";
import { SplitSchema } from "./splitColor/splitColorSchema";
import { TruchetSchema } from "./tilings/truchetSchema";
import { TuringSchema } from "./turing/turingSchema";
import { WeaveSchema } from "./weave/weaveSchema";

/** Shapes kept together in the layer list: see `doc/groups.ts`. */
export const PATTERN_KIND_IDS = [
	"triangles",
	"shards",
	"splinters",
	"squares",
	"hexagons",
	"stripes",
	"rays",
	"waves",
	"peaks",
	"steps",
	"rings",
	"bubbles",
	"dots",
	"blobs",
	"wash",
	"cells",
	"cubes",
	"bricks",
	"herringbone",
	"chevrons",
	"quilt",
	"penrose",
	"plaid",
	"contours",
	"arches",
	"scales",
	"confetti",
	"truchet",
	"flow",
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
	"glassLights",
	"ascii",
	"readouts",
	"figures",
	"turing",
	"circuitBoard",
	"coral",
	"map",
] as const;

/** The outline a pattern's marks take: dots, bubbles, confetti, a ring; the last three are Dither's alone (`patternDitherMarks.ts`). */
export const PATTERN_MARK_SHAPES = [
	"circle",
	"square",
	"diamond",
	"triangle",
	"hexagon",
	"star",
	"cross",
	"strip",
	"mixed",
	"ring",
	"dash",
	"split",
	"half",
] as const;

/**
 * The settings a generated pattern was made from, kept on its group so it can be made again
 * with other settings or another throw.
 */
export const PatternSchema = z.object({
	kind: z.enum(PATTERN_KIND_IDS).default("triangles"),
	/** What it fills, on the page. */
	box: z.object({ minX: z.number(), minY: z.number(), maxX: z.number(), maxY: z.number() }),
	/** A cell's size, a stripe's width, the distance between a wave's bends, a bubble's size. */
	size: z.number().min(1).default(40),
	/** How far things stray from even, from 0 to 1. */
	stray: z.number().min(0).max(1).default(0.5),
	/** Rays, layers, rings, bubbles, blobs or patches. */
	count: z.number().int().min(1).default(5),
	/** How much layers rise and fall, from 0 to 1. */
	height: z.number().min(0).max(1).default(0.5),
	/** Which way stripes run and colors are laid, in degrees. */
	angle: z.number().default(45),
	/**
	 * How a mesh's cells get their colors: a gradient across them, dealt at random, by their
	 * place in the tiling (checks, a cube's faces; neighbours never alike), or shaded by facets.
	 */
	coloring: z.enum(["gradient", "palette", "tiled", "facets"]).default("gradient"),
	/**
	 * How a gradient is laid across a mesh's cells: along the angle, out from the middle,
	 * round the middle starting at the angle, or round and outward at once.
	 */
	gradientShape: z.enum(["linear", "radial", "conic", "spiral"]).default("linear"),
	/** Shows the lines between a mesh's cells. */
	hasLines: z.boolean().default(false),
	/** How wide those lines are. */
	lineWidth: z.number().min(0.1).max(40).default(1),
	/** Their color, or null for a darker shade of the first color. */
	lineColor: PatternColorSchema.nullable().default(null),
	/** Drawn through, in dashes or in dots. */
	lineStyle: z.enum(["solid", "dashed", "dotted"]).default("solid"),
	/** One or more: the first is the base, the rest what it grades to or is dealt from. */
	colors: z.array(PatternColorSchema).min(1).default(["#1d1b4b", "#7a3cff", "#ff3d81", "#ffc53d"]),
	/** How far inside its box it stops, all round. */
	margin: z.number().min(0).default(0),
	/**
	 * A kind's own take on itself (Truchet's arcs or lines, bricks running or stacked), from
	 * the kind's `variants`; empty or unknown is its first.
	 */
	variant: z.string().default(""),
	/** The outline of dots, bubbles, confetti and rings. */
	markShape: z.enum(PATTERN_MARK_SHAPES).default("mixed"),
	/** Where rays and rings meet and round gradients are centred, as shares of the box. */
	center: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).default([0.5, 0.5]),
	/** How far rays curl as they go out, in turns from the middle to the corners. */
	twist: z.number().min(-2).max(2).default(0),
	/** The room left between neighbouring marks, as a share of a cell: 0 and they touch. */
	cellGap: z.number().min(0).max(0.4).default(0),
	/** Another seed is another throw of the same settings. */
	seed: z.number().int().default(1),
	/**
	 * How much of the pattern each colour takes, by its place in `colors`: a gradient's stretch,
	 * how often Mixed deals it, a band's width where bands take the colours in turn. Only how
	 * they compare counts; a colour without one takes 1, so empty is all alike.
	 */
	colorShares: z.array(z.number().min(0).max(100)).max(12).default([]),
	/**
	 * How strongly a tiling with faces of its own (Cubes) draws them lighter and darker than the
	 * colours dealt: 1 as it's made, 0 the colours exactly, 2 twice as strong.
	 */
	shadeStrength: z.number().min(0).max(3).default(1),
	/**
	 * What fills the margin round the pattern (a colour, a gradient, dots, hatch, grain), laid
	 * across the whole box; null leaves it empty, so what's under it shows.
	 */
	marginPaint: PaintSchema.nullable().default(null),
	/**
	 * Lines round the pattern, each from its edge out into the margin: one, or several for a
	 * frame. Drawn in order, the first lowest.
	 */
	borders: z
		.array(
			z.object({
				color: ColorSchema.default("#ffffff"),
				width: z.number().min(0.5).max(40).default(2),
				/** Drawn through, in dashes or in dots. */
				style: z.enum(["solid", "dashed", "dotted"]).default("solid"),
				/**
				 * How far out from the pattern's edge, in px: 0 lies along it, just inside; more
				 * moves it out into the margin, no further than the margin goes.
				 */
				offset: z.number().min(0).default(0),
			}),
		)
		.max(6)
		.default([]),
	/**
	 * Whether the pattern is cut off at the margin's inner edge, by a clipping mask, so nothing
	 * of it (a line's half along the edge, a mark that crosses it) reaches into the margin. Last,
	 * as every setting added later is, so a link's settings keep their order whatever made them.
	 */
	clipsToMargin: z.boolean().default(false),
	/** How see-through its lines are, over whatever colour they take: 1 solid, 0 gone. */
	lineOpacity: z.number().min(0).max(1).default(1),
	/**
	 * Every how many contours one is drawn heavier, as a map's index contours are; 0 is never.
	 * Only where there are at least that many.
	 */
	heavyLineEvery: z.number().int().min(0).max(10).default(5),
	/**
	 * How its lines end, and its dashes: `auto` as each style draws them (round, a dash flat);
	 * dots stay round whatever this says, since a dot is a round end.
	 */
	lineEnds: z.enum(["auto", "round", "square", "flat"]).default("auto"),
	/**
	 * How far apart its dashes or dots are, as a share of the style's own spacing (which grows
	 * with the line's width): 1 as the style draws it. Solid lines have none.
	 */
	lineGapScale: z.number().min(0.25).max(4).default(1),
	/** How long its dashes are, as a share of the style's own (which grows with the width). */
	lineDashScale: z.number().min(0.25).max(4).default(1),
	/**
	 * Where its lines lie on the edge they follow: centred on it, or all to its inside or its
	 * outside (for contour lines, uphill or downhill). Only outlines and contour lines have a side.
	 */
	linePosition: z.enum(["center", "inside", "outside"]).default("center"),
	/**
	 * Made for motion, each still at 0. Where along its lines the dashes start, in dashes and
	 * gaps (1 is one whole dash and gap on, so 0 to 1 marches them once and loops).
	 */
	lineDashOffset: z.number().min(-100).max(100).default(0),
	/**
	 * How far its colours have turned, in whole turns through them (each takes the next one's
	 * place at 1 / their count): 0 to 1 cycles them once and loops. A backdrop keeps its colour.
	 */
	colorOffset: z.number().min(-100).max(100).default(0),
	/**
	 * How far the noise under contours and flow has drifted round its loop, in turns: each of its
	 * layers goes round a little circle at its own pace, so the land changes and comes back at 1.
	 */
	fieldShift: z.number().min(-100).max(100).default(0),
	/**
	 * How far each layer of that noise goes from where it was as it drifts, in its own grid's
	 * cells: small is a gentle sway, large the land remade. Nothing drifts while `fieldShift` is 0.
	 */
	fieldShiftReach: z.number().min(0.02).max(2).default(0.25),
	/**
	 * How far what runs through the pattern has gone, in turns: the pulses along a heat map's
	 * paths and its specks' twinkle, a dither's ripples, stripes and light. Back at each whole turn.
	 */
	flowShift: z.number().min(-100).max(100).default(0),
	/** The settings only one kind goes by, each kept under that kind's name. */
	heat: HeatSchema.prefault({}),
	dither: DitherSchema.prefault({}),
	/** What only Nu Industrial goes by; every other kind leaves it alone. */
	nuIndustrial: NuIndustrialSchema.prefault({}),
	/** What only Sashiko goes by. */
	truchet: TruchetSchema.prefault({}),
	sashiko: SashikoSchema.prefault({}),
	/** What only Ridgelines go by. */
	ridgelines: RidgelinesSchema.prefault({}),
	/** What only an Isometric city goes by. */
	city: CitySchema.prefault({}),
	/** What only a Weave goes by; every other kind leaves it alone. */
	weave: WeaveSchema.prefault({}),
	/** What only One line goes by. */
	oneLine: OneLineSchema.prefault({}),
	/** What only Op art goes by. */
	opArt: OpArtSchema.prefault({}),
	/** What only a Pixel land goes by. */
	pixelLand: PixelLandSchema.prefault({}),
	/** What only Guilloche goes by. */
	guilloche: GuillocheSchema.prefault({}),
	botanical: BotanicalSchema.prefault({}),
	/** What only Engraving goes by. */
	engraving: EngravingSchema.prefault({}),
	/** What only a Spectrogram goes by. */
	spectrogram: SpectrogramSchema.prefault({}),
	/** What only Scanlines goes by. */
	scanlines: ScanlinesSchema.prefault({}),
	/** What only Growth goes by. */
	growth: GrowthSchema.prefault({}),
	/** What only Split color goes by. */
	split: SplitSchema.prefault({}),
	/** What only Light bars go by. */
	lightBars: LightBarsSchema.prefault({}),
	/** What only Glass lights goes by. */
	glassLights: GlassLightsSchema.prefault({}),
	ascii: AsciiSchema.prefault({}),
	readouts: ReadoutsSchema.prefault({}),
	figures: FiguresSchema.prefault({}),
	turing: TuringSchema.prefault({}),
	circuitBoard: CircuitBoardSchema.prefault({}),
	coral: CoralSchema.prefault({}),
	map: MapSchema.prefault({}),
	/**
	 * The box is one tile: copies of it laid beside and under each other join without a seam, at
	 * every moment it moves (`doc/patterns/shared/repeats.ts`). A kind that can't repeat draws as it is.
	 */
	repeats: z.boolean().default(false),
	/**
	 * How the copies lie: `straight` in a grid, `halfDrop` with every other column half a tile
	 * down, `brick` with every other row half a tile along.
	 */
	repeatLayout: z.enum(["straight", "halfDrop", "brick"]).default("straight"),
	/** What's done to the whole picture once it's made, in order: grain, a misprint, light. */
	finishes: FinishesSchema.default([]),
	/**
	 * Which part of it shows in its picture, as with a photo in its frame (`doc/patterns/shared/crop.ts`): the
	 * very same pattern shown nearer, turned and moved. It always covers the picture, so turned it
	 * comes at least as near as its corners need. `x` and `y` say which part of it is on show, from
	 * its left or top side at 0 to its right or bottom at 1; whole, there's nothing to choose from.
	 */
	crop: z
		.object({
			zoom: z.number().min(1).max(8).default(1),
			x: z.number().min(0).max(1).default(0.5),
			y: z.number().min(0).max(1).default(0.5),
			/** In degrees, clockwise. Not the pattern's own `angle`, by which some are laid out anew. */
			rotation: z.number().default(0),
		})
		.prefault({}),
});

export type TPattern = z.output<typeof PatternSchema>;

/** A pattern's settings, without the box it fills. */
export type TPatternSettings = Omit<TPattern, "box">;

export const PatternSettingsSchema = PatternSchema.omit({ box: true });
