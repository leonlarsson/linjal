import { z } from "zod";

import { storedColorOf } from "#/lib/cssColor";

import { PLANT_NAMES, plantNamed } from "./patterns/botanical/plantsNamed";
import { PixelsSchema } from "./pixels/schema";

/**
 * The document: everything that is drawn, exported or animated. It's plain JSON, checked by
 * these schemas, and the single source of truth: the editor's own state (what's selected, the
 * view, the playhead) never goes in here.
 */

export const DOC_VERSION = 1;

export const VecSchema = z.tuple([z.number(), z.number()]);

/** "#rrggbb", or "#rrggbbaa" for a see-through colour. */
export const ColorSchema = z.string().regex(/^#([0-9a-f]{6}|[0-9a-f]{8})$/i);
/**
 * A pattern's colour: any text, as links have always taken it (other apps write "#fff" or a
 * name), made hex, since what a pattern blends its colours by reads nothing else. Its keyframes
 * blend as colours do (`doc/animation/animatable.ts`).
 */
export const PatternColorSchema = z.string().overwrite(storedColorOf);

export const GradientStopSchema = z.object({
	/** Where along the gradient, from 0 (its start) to 1 (its end). */
	offset: z.number().min(0).max(1),
	color: ColorSchema,
});
export type TGradientStop = z.output<typeof GradientStopSchema>;

/** What a gradient or a pattern is laid out across: each surface by itself, or the whole shape. */
export const PaintSpanSchema = z.enum(["surface", "shape"]);
export type TPaintSpan = z.output<typeof PaintSpanSchema>;

const SolidPaintSchema = z.object({
	kind: z.literal("solid"),
	color: ColorSchema,
});

/**
 * On a gradient: each surface takes the one color the gradient has at its middle, flat,
 * in place of the gradient running through it. Null or left out, it runs through.
 */
const PerSurfaceSchema = z
	.object({
		/** How far each surface strays along the gradient from where it lies, from 0 to 1. */
		variation: z.number().min(0).max(1).default(0),
	})
	.nullish();

const LinearPaintSchema = z.object({
	kind: z.literal("linear"),
	stops: z.array(GradientStopSchema).min(2),
	/** The direction it runs in, in degrees: 0 is left to right, 90 top to bottom. */
	gradientAngle: z.number().default(90),
	/**
	 * Where it starts and ends, each as a share of the box it spans ([0, 0] is the box's top
	 * left corner). Without one it lies across the whole box in the direction of `gradientAngle`.
	 */
	gradientLine: z.tuple([VecSchema, VecSchema]).nullish(),
	span: PaintSpanSchema.default("surface"),
	perSurface: PerSurfaceSchema,
});

const RadialPaintSchema = z.object({
	kind: z.literal("radial"),
	stops: z.array(GradientStopSchema).min(2),
	/** Its middle, as a share of the box it spans: [0.5, 0.5] is the centre. */
	gradientCenter: VecSchema.default([0.5, 0.5]),
	/** Its reach, as a share of the box's longer side. */
	gradientRadius: z.number().min(0.01).max(4).default(0.6),
	span: PaintSpanSchema.default("surface"),
	perSurface: PerSurfaceSchema,
});

/**
 * A gradient that runs round a middle: its first color where `gradientAngle` points, on
 * round clockwise to its last. With `gradientTurns` it's a spiral: the colors also move
 * round as they go out, that many whole turns by the time they're `gradientRadius` away.
 */
const ConicPaintSchema = z.object({
	kind: z.literal("conic"),
	stops: z.array(GradientStopSchema).min(2),
	/** Its middle, as a share of the box it spans: [0.5, 0.5] is the centre. */
	gradientCenter: VecSchema.default([0.5, 0.5]),
	/** Where the first color lies, in degrees: 0 points right, 90 down. */
	gradientAngle: z.number().default(0),
	/** How many times the colors go round on their way out to the radius; 0 for none. */
	gradientTurns: z.number().min(-12).max(12).default(0),
	/** How far out the turns are counted to, as a share of the box's longer side. */
	gradientRadius: z.number().min(0.01).max(4).default(0.6),
	span: PaintSpanSchema.default("surface"),
	perSurface: PerSurfaceSchema,
});

/**
 * A gradient that runs in from the outline: its first color along every side, its last as far
 * in as `edgeReach`, and the last on across the rest. Every side has the same colors, and they
 * meet in mitred seams at the corners, as a frame's moulding does. It's worked out on each
 * surface by itself, from that surface's own outline.
 */
const EdgePaintSchema = z.object({
	kind: z.literal("edge"),
	stops: z.array(GradientStopSchema).min(2),
	/** How far in from the outline the colors reach, on the page. */
	edgeReach: z.number().min(0.5).max(2000).default(40),
	/** Whether the colors also run in from the edges of a hole, or from the outer edge alone. */
	runsFromHoles: z.boolean().default(true),
});

const DotsPaintSchema = z.object({
	kind: z.literal("dots"),
	color: ColorSchema,
	/** Painted under the dots; null leaves it empty. */
	backgroundColor: ColorSchema.nullable().default(null),
	/** Distance between dot centres. */
	dotSpacing: z.number().min(1).max(200).default(8),
	/** A dot's diameter as a share of the spacing, where the dots are largest. */
	dotSizeShare: z.number().min(0.02).max(1.5).default(0.7),
	/** The same share where they are smallest: equal to `dotSizeShare` for dots all the same size. */
	dotSizeShareAtEnd: z.number().min(0).max(1.5).default(0.1),
	/** The direction the dots shrink in, in degrees. */
	fadeAngle: z.number().default(90),
	/** The grid's own turn, in degrees. */
	gridAngle: z.number().default(45),
	span: PaintSpanSchema.default("surface"),
});

const HatchPaintSchema = z.object({
	kind: z.literal("hatch"),
	color: ColorSchema,
	backgroundColor: ColorSchema.nullable().default(null),
	lineSpacing: z.number().min(1).max(200).default(6),
	lineWidth: z.number().min(0.1).max(50).default(1),
	hatchAngle: z.number().default(45),
	/** A second set of lines across the first. */
	isCrossed: z.boolean().default(false),
	span: PaintSpanSchema.default("surface"),
});

/**
 * Grain: specks of a colour, each its own strength, over a background or nothing (`doc/look/grain.ts`).
 * It's fixed to the page, as paper is: shapes side by side share one grain rather than each
 * repeating it from its own corner, and what moves, moves over it.
 */
const GrainPaintSchema = z.object({
	kind: z.literal("grain"),
	color: ColorSchema,
	backgroundColor: ColorSchema.nullable().default(null),
	/** How big one speck is. */
	grainSize: z.number().min(0.25).max(64).default(1.5),
	/** How strong the strongest speck is, from 0 to 1. */
	grainStrength: z.number().min(0).max(1).default(0.5),
	/** Which grain: each number gives its own, the same every time. */
	grainSeed: z.number().int().min(0).max(9999).default(1),
});

/** What fills a surface or colours a stroke. */
export const PaintSchema = z.discriminatedUnion("kind", [
	SolidPaintSchema,
	LinearPaintSchema,
	RadialPaintSchema,
	ConicPaintSchema,
	EdgePaintSchema,
	DotsPaintSchema,
	HatchPaintSchema,
	GrainPaintSchema,
]);
export type TPaint = z.output<typeof PaintSchema>;
export type TPaintKind = TPaint["kind"];

/** Strokes take colours and gradients, not patterns. */
export const StrokePaintSchema = z.discriminatedUnion("kind", [
	SolidPaintSchema,
	LinearPaintSchema,
	RadialPaintSchema,
	ConicPaintSchema,
]);
export type TStrokePaint = z.output<typeof StrokePaintSchema>;

export const StrokeSchema = z.object({
	enabled: z.boolean().default(true),
	paint: StrokePaintSchema.default({ kind: "solid", color: "#2ff0b4" }),
	width: z.number().min(0).max(200).default(2),
	cap: z.enum(["butt", "round", "square"]).default("round"),
	join: z.enum(["miter", "round", "bevel"]).default("round"),
	/** Length of each dash; 0 draws a solid line. */
	dashLength: z.number().min(0).max(5000).default(0),
	/** The space between dashes; 0 uses the dash's own length. */
	dashGap: z.number().min(0).max(5000).default(0),
	/** Slides the dashes along the line. Animate it for marching dashes. */
	dashOffset: z.number().default(0),
	/** Where the visible part of the line starts and ends, as shares of its whole length. */
	trimStart: z.number().min(0).max(1).default(0),
	trimEnd: z.number().min(0).max(1).default(1),
	/**
	 * How the width changes along each line: stops of [where along it, how much of `width`],
	 * both 0 to 1, with the width running straight between them. Empty is one width all along.
	 * See `doc/geometry/widthProfile.ts`.
	 */
	widthProfile: z
		.array(z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]))
		.max(16)
		.default([]),
	/**
	 * Whether a line whose points say how wide it is (`widthShare`) is outlined in curves instead of
	 * short straight pieces: for one that bends gently all along (`doc/geometry/curvedOutline.ts`).
	 */
	hasCurvedOutline: z.boolean().optional(),
});
export type TStroke = z.output<typeof StrokeSchema>;

export const LightSourceSchema = z.enum(["area", "lines", "middle", "point"]);

/**
 * How a shape shines when another shape's facets take it as a light (`facets.lightIds`). Its
 * colour is its fill's or its stroke's; it gives `strength` of its light, less as it's faded.
 */
export const LightSchema = z.object({
	/**
	 * Where its light leaves it: `area` is all of it (its lines and everything they enclose),
	 * `lines` its lines alone (a ring lights like a ring, dark in the middle), `middle` the
	 * middle of its box, `point` one of its points (`pointId`).
	 */
	source: LightSourceSchema.default("area"),
	/** The point it shines from when `source` is `point`; its middle when the point is gone. */
	pointId: z.string().nullable().default(null),
	/** Off for now: it lights nothing and has no beam, and the shape itself still shows. Not there for one that shines. */
	isOff: z.boolean().optional(),
	/** How much of its light it gives, from none to all. */
	strength: z.number().min(0).max(1).default(1),
	/**
	 * How far its light reaches, on the page. Null for as far as each shape it lights says
	 * (that shape's `facets.lightReach`).
	 */
	reach: z.number().min(1).nullable().default(null),
	/**
	 * A spotlight: it shines only within a cone that opens from its middle (or from its
	 * point, when `source` is `point`), and turns with the shape.
	 */
	cone: z
		.object({
			enabled: z.boolean().default(false),
			/** Which way the cone points, in degrees, on top of the shape's own rotation: 0 to the right, 90 down. */
			angle: z.number().default(0),
			/** How wide the cone opens, in degrees from one edge to the other. */
			width: z.number().min(1).max(360).default(60),
			/** How much of the cone, from its edge inwards, the light fades out over. */
			softness: z.number().min(0).max(1).default(0.6),
			/**
			 * How much the beam itself shows in the air, in the light's colour: none at 0. It's
			 * drawn just under the light, as long as the light reaches.
			 */
			beam: z.number().min(0).max(1).default(0.25),
		})
		.prefault({}),
});

/** Surfaces shaded as the faces of one lit solid, whenever the shape is drawn (`doc/look/facets.ts`). */
export const FacetsSchema = z.object({
	enabled: z.boolean().default(false),
	/** Where the light comes from, in degrees: 0 from the right, -90 from above. */
	lightAngle: z.number().default(-120),
	/** How far apart the lightest and darkest surfaces are, in lightness. */
	contrast: z.number().min(0).max(1).default(0.4),
	/** How much each surface strays from its neighbours. */
	variation: z.number().min(0).max(1).default(0.45),
	/**
	 * The shapes that are its lights; none for light from `lightAngle`, the same all over. With
	 * any, a surface is lighter the nearer it is to the middle of a light, wherever that shape
	 * is at the moment: so a light is moved, keyframed or sent along a line like any shape.
	 */
	lightIds: z.array(z.string()).default([]),
	/** How much of each light's own colour (its fill's, else its stroke's) shows on what it lights. */
	lightTint: z.number().min(0).max(1).default(0),
	/** How far a light that is a shape reaches, on the page: a surface that far away is the darkest. */
	lightReach: z.number().min(1).max(10000).default(300),
	/** Narrows what's lit: 0 grades evenly from the lightest surface to the darkest, 1 leaves a small bright patch. */
	focus: z.number().min(0).max(1).default(0),
	/**
	 * How finely the light is worked out: at each step every surface is shaded in four times
	 * as many pieces, so light grades across a surface and a light's edge is clean on a coarse
	 * mesh. The surfaces themselves stay as they are; 0 shades each as one.
	 */
	detail: z.number().int().min(0).max(3).default(0),
});
export type TFacets = z.output<typeof FacetsSchema>;
export type TLight = z.output<typeof LightSchema>;
export type TLightSource = z.output<typeof LightSourceSchema>;

export const GlowSchema = z.object({
	enabled: z.boolean().default(false),
	/** The glow's colour; null glows in the shape's own colours. */
	color: ColorSchema.nullable().default(null),
	/** How far it spreads. Past 200 it's a pattern's, shown nearer. */
	radius: z.number().min(0).max(2000).default(8),
	/** How bright: 1 is the shape's own brightness once more, 2 twice. */
	strength: z.number().min(0).max(3).default(1),
});
export type TGlow = z.output<typeof GlowSchema>;

export const DotShapeSchema = z.enum([
	"circle",
	"square",
	"diamond",
	"ring",
	"cross",
	"pill",
	"character",
]);
export type TDotShape = z.output<typeof DotShapeSchema>;
/** How many times as tall as wide a pill is to begin with. */
export const PILL_STRETCH = 3;

/** The most it can be: a stroke of a screen seen close by is as thin as a hair and very long. */
export const MOST_PILL_STRETCH = 400;

/** Markers drawn on a shape's points. */
export const DotsSchema = z.object({
	enabled: z.boolean().default(false),
	/** Which points get one: every point, only those marked as dots, or only where a line ends. */
	placement: z.enum(["everyPoint", "markedPoints", "lineEnds"]).default("everyPoint"),
	shape: DotShapeSchema.default("circle"),
	/** A dot's diameter, or how wide a pill is. Past 200 it's a pattern's, its largest shown nearer. */
	size: z.number().min(0.5).max(4000).default(6),
	/** How many times as tall as wide a pill is, `PILL_STRETCH` where it's not said. */
	stretch: z.number().min(0.1).max(MOST_PILL_STRETCH).optional(),
	/** The character each dot is, `size` its cell's height; one there's no outline of is an empty box. */
	character: z.string().max(2).optional(),
	isBold: z.boolean().optional(),
	/** The face a character is set in, where it isn't the typewriter's: letters, digits and a few signs. */
	face: z.enum(["plain", "serif", "italic"]).optional(),
	/** The dots' colour; null uses the stroke's. */
	color: ColorSchema.nullable().default(null),
});
export type TDots = z.output<typeof DotsSchema>;

export const PointSchema = z.object({
	id: z.string(),
	x: z.number(),
	y: z.number(),
	/** Marked to get a dot when the shape's dots are placed on marked points. */
	isDot: z.boolean().default(false),
	/** How far this corner is rounded off; null uses the shape's `cornerRadius`. */
	cornerRadius: z.number().min(0).max(10000).nullable().default(null),
	/**
	 * How wide the lines through here are at this point, as a share of their width: an edge runs
	 * from the share at one end to the one at the other. Left out, all of it.
	 */
	widthShare: z.number().min(0).max(1).optional(),
});
export type TPoint = z.output<typeof PointSchema>;

export const EdgeSchema = z.object({
	id: z.string(),
	/** The ids of the points it joins. */
	a: z.string(),
	b: z.string(),
	/** A curve's handle at each end, as an offset from that end's point; null is a straight end. */
	handleA: VecSchema.nullable().default(null),
	handleB: VecSchema.nullable().default(null),
	/** This edge's own colour and width; null uses the shape's stroke. */
	color: ColorSchema.nullable().default(null),
	width: z.number().min(0).max(200).nullable().default(null),
	/** Not drawn, but it still bounds surfaces. */
	isHidden: z.boolean().default(false),
});
export type TEdge = z.output<typeof EdgeSchema>;

export const TransformSchema = z.object({
	x: z.number().default(0),
	y: z.number().default(0),
	/** In degrees, clockwise. */
	rotation: z.number().default(0),
	scaleX: z.number().default(1),
	scaleY: z.number().default(1),
});
export type TTransform = z.output<typeof TransformSchema>;

export const SymmetrySchema = z.object({
	/** Copies of the shape drawn around its origin: mirrored, or turned. */
	kind: z.enum(["none", "mirrorX", "mirrorY", "mirrorBoth", "radial"]).default("none"),
	/** How many times it shows around the origin, the shape itself included. */
	copyCount: z.number().int().min(2).max(64).default(6),
	/** Every other copy around the origin is mirrored, like a kaleidoscope. */
	isMirrored: z.boolean().default(false),
});
export type TSymmetry = z.output<typeof SymmetrySchema>;

export const EffectKindSchema = z.enum([
	"pulse",
	"breathe",
	"spin",
	"sway",
	"float",
	"wiggle",
	"wave",
	"flow",
	"draw",
	"travel",
	"blink",
	"fade",
	"hue",
]);
export type TEffectKind = z.output<typeof EffectKindSchema>;

/** A looping motion a shape makes by itself, a whole number of times per loop. */
export const EffectSchema = z.object({
	id: z.string(),
	kind: EffectKindSchema,
	enabled: z.boolean().default(true),
	/** How strong, in the effect's own unit (see `EFFECTS`). */
	amount: z.number().default(1),
	/** How many times it happens during one loop of the animation. */
	cycleCount: z.number().int().min(1).max(64).default(1),
	/** Where in its cycle it starts, from 0 to 1. */
	phase: z.number().default(0),
	/** A direction in degrees, for the effects that have one. */
	angle: z.number().default(90),
	/** The distance from one crest to the next, for a wave. */
	waveLength: z.number().min(1).max(4000).default(120),
});
export type TEffect = z.output<typeof EffectSchema>;

export const EaseSchema = z.enum([
	"linear",
	"easeIn",
	"easeOut",
	"easeInOut",
	"backOut",
	"elasticOut",
	"bounceOut",
	"hold",
	"custom",
]);
export type TEase = z.output<typeof EaseSchema>;

/** The two handles of an ease's curve from (0, 0) to (1, 1): [x1, y1, x2, y2], time across and progress up. */
export const EaseCurveSchema = z.tuple([
	z.number().min(0).max(1),
	z.number(),
	z.number().min(0).max(1),
	z.number(),
]);

/** The stretch of its line a rider draws behind itself. */
export const TrailSchema = z.object({
	enabled: z.boolean().default(false),
	/** How much of the line behind it is drawn, in pixels along the line. */
	length: z.number().min(1).max(8000).default(120),
	/** How wide it is at the rider. */
	width: z.number().min(0.5).max(400).default(6),
	color: ColorSchema.default("#ffffff"),
	/** Narrows to nothing at its far end, instead of keeping its width. */
	tapers: z.boolean().default(true),
	/** Fades to nothing at its far end, instead of keeping its colour. */
	fades: z.boolean().default(true),
	/** Longer while the rider is fast and shorter while it's slow, as a streak of light is. */
	stretchesWithSpeed: z.boolean().default(false),
	/** How far it glows around itself; 0 is no glow. */
	glowRadius: z.number().min(0).max(200).default(0),
	blend: z.enum(["normal", "add", "screen", "multiply", "overlay"]).default("normal"),
});
export type TTrail = z.output<typeof TrailSchema>;

/**
 * Copies of another shape or group set along this shape's lines: a brush that paints with a
 * shape, and a repeat along a line that stays live. They're drawn as the stamped shape looks at
 * each moment, so a change to it (or its animation) shows in every copy.
 */
export const StampsSchema = z.object({
	enabled: z.boolean().default(false),
	/** The shape or group stamped along the line; "" until one is chosen. */
	sourceId: z.string().default(""),
	/** How they're spread along each line: a distance apart, or a number of them. */
	spread: z.enum(["bySpacing", "byCount"]).default("bySpacing"),
	/** From one to the next along the line, in the line's own units. */
	spacing: z.number().min(1).max(10000).default(40),
	/** How many along each line. */
	count: z.number().int().min(1).max(500).default(8),
	/** Their size, as a share of the stamped shape's. */
	size: z.number().min(0.01).max(20).default(1),
	/** Turns each one with the line, instead of keeping the stamped shape's way up. */
	turnsWithLine: z.boolean().default(true),
	/** How far to the side of the line they sit: positive is to the right of its direction. */
	offset: z.number().min(-10000).max(10000).default(0),
	/**
	 * How many times they travel the whole line in one loop; negative goes back. Each keeps its
	 * random variations as it travels, and the loop stays seamless.
	 */
	flowLaps: z.number().int().min(-16).max(16).default(0),
	/** How far each may stray to either side of the line, at random. */
	scatter: z.number().min(0).max(10000).default(0),
	/** How much smaller each may be, at random, as a share of its size. */
	sizeVariation: z.number().min(0).max(1).default(0),
	/** How far each may turn either way, at random, in degrees. */
	turnVariation: z.number().min(0).max(180).default(0),
	/** Degrees every stamp is turned by, on top of the line's direction when it turns with it. */
	turn: z.number().min(-360).max(360).default(0),
	/** Picks one throw of the random variations from another. */
	seed: z.number().int().min(0).max(1_000_000).default(1),
});
export type TStamps = z.output<typeof StampsSchema>;

/**
 * Rides a line: the shape or group is carried along another shape's line a whole number of
 * times per loop, so the motion loops. The line stays a shape of its own, to reshape after.
 */
export const FollowSchema = z.object({
	/** The shape whose line is followed. */
	lineId: z.string(),
	/** How many times it goes along the line during one loop of the animation. */
	lapCount: z.number().int().min(1).max(64).default(1),
	/** Where on the line it starts, as a share of the line's length. */
	startShare: z.number().min(0).max(1).default(0),
	/** Turns to face where it's going, instead of staying upright. */
	turnsWithLine: z.boolean().default(false),
	/** Goes along the line from its end to its start. */
	isReversed: z.boolean().default(false),
	/** Goes to the end and comes back, instead of starting over from the start. */
	goesBackAndForth: z.boolean().default(false),
	/**
	 * How its speed is set: `even` is the same speed all along the line; `byPoints` takes the
	 * same time between each pair of the line's points, so points set closer slow it down.
	 */
	pace: z.enum(["even", "byPoints"]).default("even"),
	/** How far from the line it rides, across and down the page. */
	offset: z.tuple([z.number(), z.number()]).default([0, 0]),
	/**
	 * How each lap is paced in time: `linear` keeps to the pace as it is, the others start slow,
	 * end slow, or follow a curve of their own (`easeCurve`, when `custom`).
	 */
	ease: EaseSchema.default("linear"),
	easeCurve: EaseCurveSchema.nullable().default(null),
	trail: TrailSchema.default(() => TrailSchema.parse({})),
});
export type TFollow = z.output<typeof FollowSchema>;

export const BlendSchema = z.enum(["normal", "add", "screen", "multiply", "overlay"]);
export type TBlend = z.output<typeof BlendSchema>;

/**
 * Text that can still be retyped. The shape's points and edges are the letters' outlines,
 * drawn again from these whenever they change (`editor/commands/text.ts`), so everything that draws or
 * exports a shape needs no font. Lines are laid out from the shape's own (0, 0): the first
 * baseline, at the side or middle the text is aligned to.
 */
/** The fonts that come with the app; `editor/commands/text.ts` has their names and files. */
export const FONT_IDS = ["inter", "grotesk", "serif", "anton", "mono"] as const;
export type TFontId = (typeof FONT_IDS)[number];

export const TextSchema = z.object({
	content: z.string(),
	/** One of the fonts that come with the app. A name that isn't one of them reads as the first. */
	fontId: z.enum(FONT_IDS).default("inter").catch("inter"),
	/** The height of the font's em box, in the shape's own units. */
	size: z.number().min(1).max(4000).default(64),
	/** Added between letters, as a share of the size. */
	letterSpacing: z.number().min(-1).max(4).default(0),
	/** From one line's baseline to the next, as a multiple of the size. */
	lineHeight: z.number().min(0.1).max(10).default(1.15),
	align: z.enum(["left", "center", "right"]).default("center"),
	/** The width lines are wrapped at, in the shape's own units; null leaves every line as typed. */
	boxWidth: z.number().min(1).max(100000).nullable().default(null),
	/**
	 * A line the letters follow instead of standing in rows: its curves (each four positions, in
	 * the shape's own space). While `lineId` names a shape that's still there, the curves are
	 * that shape's line as it is now, and the text has its place, turn and size.
	 */
	onPath: z
		.object({
			lineId: z.string().nullable().default(null),
			curves: z.array(z.tuple([VecSchema, VecSchema, VecSchema, VecSchema])).min(1),
			isClosed: z.boolean().default(false),
			/** Where the text starts, moved along the line by this share of its length. */
			offset: z.number().min(-1).max(1).default(0),
			/**
			 * How the letters stand on the line, kept so they can ride it as it moves during
			 * playback without the font: the run's whole width, and for each letter drawn the
			 * distance from the run's start to its middle, and its own width.
			 */
			width: z.number().default(0),
			letters: z.array(z.tuple([z.number(), z.number()])).default([]),
		})
		.nullable()
		.default(null),
});
export type TText = z.output<typeof TextSchema>;

/**
 * What one of a pattern's several (a hotspot, a ground) is called in its list: short, and with no
 * dot, since a keyframe's path goes through it (`heat.points.p1.x`).
 */
const ItemIdSchema = z.string().regex(/^[\w-]{1,24}$/);

/** Each of a list has a name of its own, or a keyframe or a connection couldn't tell which. */
const hasOwnIds = (items: { id: string }[]) =>
	new Set(items.map((one) => one.id)).size === items.length;
const OWN_IDS = "Each needs an id of its own";

/**
 * Finishes (`doc/finishes/index.ts`): what's done to a whole picture once it's drawn, so it looks
 * printed, lit or worn. Every length in one is in finish units, of which a picture has 1440 to
 * the side of a square as large as it is: a pixel in a picture of 1920 by 1080, two in one of 4K.
 * So a finish looks the same however large the picture is made.
 */
const FinishIdSchema = z.object({
	id: ItemIdSchema,
	/** Left out of the picture for now, its settings kept; not there for one that shows. */
	isHidden: z.boolean().optional(),
});

/** Grain in the ink: light specks where the picture is dark, dark ones where it's light. */
export const GrainFinishSchema = FinishIdSchema.extend({
	kind: z.literal("grain"),
	strength: z.number().min(0).max(1).default(0.4),
	/** How large a speck is. */
	size: z.number().min(0.5).max(12).default(1.5),
	/** How it's shared out: 0 the light specks alone, 1 the dark ones, 0.5 as many of each. */
	balance: z.number().min(0).max(1).default(0.5),
	/** Which throw of specks it is. */
	seed: z.number().int().min(0).max(9999).default(1),
	/** How far it has lived on, in turns: each whole one goes through twelve throws and is back. */
	shift: z.number().min(-1000).max(1000).default(0),
});

/** One plate of a misprint: how far it lies from its place, and how it's turned. */
export const PlateSchema = z.object({
	id: ItemIdSchema,
	/** As shares of the finish's `shift`, across and down. */
	x: z.number().min(-4).max(4).default(0),
	y: z.number().min(-4).max(4).default(0),
	/** In degrees round the middle of the picture. */
	turn: z.number().min(-10).max(10).default(0),
});

/** The picture printed in plates, one for each of its colors, each a little out of place. */
export const MisprintFinishSchema = FinishIdSchema.extend({
	kind: z.literal("misprint"),
	/** How far the plates lie out of place. */
	shift: z.number().min(0).max(60).default(4),
	/** A plate for each of the picture's own colors, or three that make every color between them. */
	inks: z.enum(["own", "three"]).default("own"),
	/** What it's printed on; null is the picture's own ground where that's light or dark enough. */
	paperColor: ColorSchema.nullable().default(null),
	/** Where each plate lies, in the order of the colors; empty while the seed deals them. */
	plates: z.array(PlateSchema).max(12).refine(hasOwnIds, OWN_IDS).default([]),
	seed: z.number().int().min(0).max(9999).default(1),
});

/** Light things shine softly over what's round them. */
export const GlowFinishSchema = FinishIdSchema.extend({
	kind: z.literal("glow"),
	strength: z.number().min(0).max(2).default(0.7),
	/** How far the light spreads. */
	reach: z.number().min(2).max(300).default(48),
	/** How light a thing has to be to shine, from 0 (everything does) to 1. */
	from: z.number().min(0).max(1).default(0.55),
});

/** One light on the picture. */
export const FinishLampSchema = z.object({
	id: ItemIdSchema,
	/** Off for now, its settings kept; not there for one that shines. */
	isHidden: z.boolean().optional(),
	/** A round pool of light, a band across, or the light of a window. */
	shape: z.enum(["pool", "sheen", "window"]).default("pool"),
	/** Where it falls, as shares of the way across and down. */
	x: z.number().min(-0.5).max(1.5).default(0.3),
	y: z.number().min(-0.5).max(1.5).default(0.25),
	/** How far it reaches, as a share of the picture's diagonal. */
	reach: z.number().min(0.05).max(2).default(0.6),
	/** Which way a band or a window lies, in degrees. */
	turn: z.number().min(-360).max(360).default(0),
	strength: z.number().min(0).max(2).default(1),
	color: ColorSchema.default("#fff1d6"),
});

/** Light falling on the picture, and the shade where it doesn't reach. */
export const LightFinishSchema = FinishIdSchema.extend({
	kind: z.literal("light"),
	/** How dark it is where no light reaches. */
	shade: z.number().min(0).max(1).default(0.55),
	shadeColor: ColorSchema.default("#1a1430"),
	/** How the shade is drawn: smooth, strewn in specks, or in printed dots. */
	texture: z.enum(["smooth", "specks", "dots"]).default("smooth"),
	/** How large those specks or dots are. */
	textureSize: z.number().min(0.5).max(40).default(1.6),
	lamps: z.array(FinishLampSchema).max(8).refine(hasOwnIds, OWN_IDS).default([]),
	seed: z.number().int().min(0).max(9999).default(1),
});

/** Ink that never took or has worn off: flecks where the paper shows. */
export const WearFinishSchema = FinishIdSchema.extend({
	kind: z.literal("wear"),
	amount: z.number().min(0).max(1).default(0.4),
	/** How large the largest flecks are. */
	size: z.number().min(1).max(80).default(9),
	/** How much they gather in patches, from evenly strewn at 0. */
	patchiness: z.number().min(0).max(1).default(0.7),
	/** How much more the picture's edges are worn than its middle. */
	edges: z.number().min(0).max(1).default(0.4),
	color: ColorSchema.default("#f3ecdf"),
	seed: z.number().int().min(0).max(9999).default(1),
});

/** One crease in the paper. */
export const CreaseSchema = z.object({
	id: ItemIdSchema,
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** Which way it runs, in degrees: 0 straight across, 90 straight down. */
	turn: z.number().min(-360).max(360).default(90),
	strength: z.number().min(0).max(2).default(1),
});

/** Paper that has been folded and laid flat again. */
export const FoldsFinishSchema = FinishIdSchema.extend({
	kind: z.literal("folds"),
	strength: z.number().min(0).max(1).default(0.6),
	/** How many panels it was folded into, across and down: 1 is no fold that way. */
	columns: z.number().int().min(1).max(8).default(4),
	rows: z.number().int().min(1).max(8).default(2),
	/** How much of the ink has cracked off along them. */
	wear: z.number().min(0).max(1).default(0.5),
	color: ColorSchema.default("#f3ecdf"),
	/** Creases besides those, each with a place of its own. */
	creases: z.array(CreaseSchema).max(24).refine(hasOwnIds, OWN_IDS).default([]),
	seed: z.number().int().min(0).max(9999).default(1),
});

/** The picture in shades of one ink, as a plate of a print is, whatever its colors are. */
export const InkFinishSchema = FinishIdSchema.extend({
	kind: z.literal("ink"),
	color: ColorSchema.default("#e4452f"),
	/** What it's printed on, which shows where there's no ink. */
	paperColor: ColorSchema.default("#ffffff"),
	/** How much ink there is where there's most of it. */
	strength: z.number().min(0).max(1).default(1),
	/** Which parts take the ink: the dark ones, the light ones, or whichever there are fewer of. */
	prints: z.enum(["auto", "dark", "light"]).default("auto"),
});

/** One stroke of light in each cell of a screen. */
export const ScreenFinishStrokeSchema = z.object({
	id: ItemIdSchema,
	color: ColorSchema.default("#e8f0ff"),
	/** Where in the cell it stands, and how wide it is, as shares of the cell. */
	x: z.number().min(0).max(1).default(0.5),
	width: z.number().min(0.05).max(2).default(0.33),
	/** How much lower than its row it hangs, in rows. */
	drop: z.number().min(-1).max(1).default(0),
	strength: z.number().min(0).max(1.5).default(1),
});

/** The picture shown on an old tube screen: drawn again in short upright strokes of light. */
export const ScreenFinishSchema = FinishIdSchema.extend({
	kind: z.literal("screen"),
	/** How high a row is. */
	size: z.number().min(5).max(200).default(13),
	/** Strokes of red, green and blue that make every color between them, or of one color alone. */
	tube: z.enum(["color", "mono"]).default("color"),
	/** What one color alone is. */
	tubeColor: ColorSchema.default("#9dffb8"),
	/** The glass where there's no light. */
	screenColor: ColorSchema.default("#030305"),
	/** How wide a cell is, in rows. */
	cellWidth: z.number().min(0.15).max(1).default(0.36),
	/** How much lower each color sits than the last, in rows. */
	fringeDrop: z.number().min(0).max(0.6).default(0.14),
	/** How much lower every other cell sits: 1 is half a row. */
	stagger: z.number().min(0).max(1).default(0),
	/** How much longer and wider a bright stroke is than a dim one. */
	swell: z.number().min(0).max(1).default(0.6),
	brightness: z.number().min(-1).max(1).default(0.15),
	contrast: z.number().min(0).max(1).default(0.68),
	/** How much the glass glows where the picture is dark. */
	screenGlow: z.number().min(0).max(1).default(0.04),
	/** How far bright strokes light the glass round them. */
	halo: z.number().min(0).max(1).default(0.4),
	/**
	 * Strokes of its own in place of the tube's. On a color tube those that can make red, green and
	 * blue between them show the picture's colors; any others all show how light it is.
	 */
	strokes: z.array(ScreenFinishStrokeSchema).max(6).refine(hasOwnIds, OWN_IDS).default([]),
});

/** The picture's light come apart: its colors each a step out of place, and the picture where they meet. */
export const SplitFinishSchema = FinishIdSchema.extend({
	kind: z.literal("split"),
	/** How far the first and the last color lie from the middle one, and which way. */
	distance: z.number().min(0).max(300).default(7),
	angle: z.number().min(-360).max(360).default(0),
	/** How much of the picture comes apart: the rest stays. */
	strength: z.number().min(0).max(1).default(1),
	/** How many colors it comes apart in: three are red, green and blue, more run as a rainbow. */
	copies: z.number().int().min(2).max(9).default(3),
	/** Which of the three stays in place. */
	middleColor: z.enum(["red", "green", "blue"]).default("green"),
	/** How much larger, further round (in degrees) and more aslant each is than the middle one. */
	zoom: z.number().min(-0.6).max(0.6).default(0),
	turn: z.number().min(-90).max(90).default(0),
	slant: z.number().min(-60).max(60).default(0),
	/** Where they grow from and turn round, as shares of the way across and down. */
	x: z.number().min(-0.5).max(1.5).default(0.5),
	y: z.number().min(-0.5).max(1.5).default(0.5),
	/** How far they've gone round each other: at each whole one they're back. */
	shift: z.number().min(-100).max(100).default(0),
});

/** What a picture made of pixels can be drawn in: its own colors, the pattern's alone, or a palette of `doc/pixels/ramps.ts`. */
export const PIXEL_FINISH_PALETTES = [
	"own",
	"set",
	"morning",
	"golden-hour",
	"dusk",
	"autumn",
	"night",
	"winter",
	"winter-night",
	"desert",
	"neon",
	"faded",
	"four-greens",
	"four-grays",
	"three-inks",
	"blueprint",
] as const;

/** The picture in large pixels and few colors, each pixel the color most of its place has. */
export const PixelsFinishSchema = FinishIdSchema.extend({
	kind: z.literal("pixels"),
	/** How high a pixel is, and how wide next to that. */
	size: z.number().min(3).max(300).default(8),
	stretch: z.number().min(0.25).max(4).default(1),
	palette: z.enum(PIXEL_FINISH_PALETTES).default("own"),
	/** The most of its own colors it's drawn in. */
	colorCount: z.number().min(2).max(64).default(16),
	/** How far a color between two there are is made of dots of both, and how those dots lie. */
	dither: z.number().min(0).max(1).default(0.6),
	ditherStyle: z.enum(["checks", "rows", "slants", "specks"]).default("checks"),
	brightness: z.number().min(-1).max(1).default(0),
	contrast: z.number().min(0.2).max(4).default(1),
	saturation: z.number().min(0).max(3).default(1),
	/** How slight an edge still gets a line along it, and the line's color; null is the darkest there is. */
	outline: z.number().min(0).max(1).default(0),
	outlineColor: ColorSchema.nullable().default(null),
	/** Pixels alone among others take the color round them. */
	isTidied: z.boolean().default(false),
	shape: z.enum(["square", "circle", "diamond"]).default("square"),
	/** How large each is in its place, and what's between them; null is the picture's own ground. */
	pixelScale: z.number().min(0.2).max(1).default(1),
	paperColor: ColorSchema.nullable().default(null),
	/** Every other row half a pixel along, as bricks lie. */
	isStaggered: z.boolean().default(false),
	/** How far each stands out, lit from the top left. */
	relief: z.number().min(0).max(1).default(0),
	/** How far its dots have changed places: at each whole one they're back where they started. */
	shift: z.number().min(-100).max(100).default(0),
});

/** The characters it can be typed with, each set from the one with least ink to the one with most. */
export const ASCII_SETS = [
	"classic",
	"code",
	"dots",
	"blocks",
	"binary",
	"numbers",
	"letters",
	"slashes",
	"brackets",
	"arrows",
	"cards",
	"stars",
] as const;

/** The picture typed in characters: each place of it gets one with as much ink as it stands out. */
export const AsciiFinishSchema = FinishIdSchema.extend({
	kind: z.literal("ascii"),
	/** How tall a character is. */
	size: z.number().min(5).max(300).default(18),
	characters: z.enum(ASCII_SETS).default("classic"),
	isBold: z.boolean().default(true),
	/** Whether characters take the picture's colors, each its place's, or are all of one ink. */
	inks: z.enum(["own", "one"]).default("own"),
	/** What the one ink is. */
	color: ColorSchema.default("#8dffb0"),
	/** What it's typed on; null is the picture's own ground. */
	paperColor: ColorSchema.nullable().default(null),
	brightness: z.number().min(-1).max(1).default(0),
	contrast: z.number().min(0.2).max(4).default(1),
	/** How far faint places sink into the paper; at none each has its color at its strongest. */
	fade: z.number().min(0).max(1).default(0.4),
	/** How much of a character's color its cell has behind it. */
	backlight: z.number().min(0).max(1).default(0.16),
	/** Lines along what's drawn, with characters that lean as it does. */
	edgeStrength: z.number().min(0).max(1).default(0),
	/** How much larger strong characters are than faint ones. */
	swell: z.number().min(0).max(2).default(0),
	/** How often a place takes a character a little lighter or heavier than its own. */
	unrest: z.number().min(0).max(1).default(0.2),
	/** How large a character is in its cell, and how far apart cells are across and down. */
	characterScale: z.number().min(0.3).max(3).default(1),
	letterSpacing: z.number().min(0.5).max(3).default(1),
	lineSpacing: z.number().min(0.4).max(3).default(1),
	/** Which throw of strays it is. */
	seed: z.number().int().min(0).max(9999).default(1),
	/** How far it's been typed over: at each whole one it's back where it started. */
	shift: z.number().min(-100).max(100).default(0),
});

/** Ribbed glass in front of the picture: each rib bends what's behind it. */
export const GlassFinishSchema = FinishIdSchema.extend({
	kind: z.literal("glass"),
	/** What a rib is like: round, rolling on into the next, or flat. */
	shape: z.enum(["round", "wave", "flat"]).default("round"),
	/** How wide a rib is. */
	size: z.number().min(4).max(800).default(56),
	/** Which way the ribs lie, in degrees: upright at 0. */
	turn: z.number().min(-180).max(180).default(0),
	/** How far a rib bends what's behind it: nothing at 0, turned over below. */
	bend: z.number().min(-2).max(2).default(0.8),
	/** How much the glass blurs what's behind it. */
	softness: z.number().min(0).max(100).default(5),
	/** How far red and blue are bent apart. */
	parting: z.number().min(0).max(1).default(0.25),
	/** How bright the light down each rib is. */
	shine: z.number().min(0).max(1).default(0.45),
	/** How dark it is where two ribs meet. */
	shade: z.number().min(0).max(1).default(0.35),
	/** How much some ribs are wider than others. */
	unevenness: z.number().min(0).max(1).default(0),
	/** Where the glass starts and ends across the picture, as shares of the way over it. */
	paneStart: z.number().min(0).max(1).default(0),
	paneEnd: z.number().min(0).max(1).default(1),
	/** Which throw of uneven ribs it is. */
	seed: z.number().int().min(0).max(9999).default(1),
	/** How far the ribs have moved on, in ribs: each whole one is back where it started. */
	shift: z.number().min(-1000).max(1000).default(0),
});

export const FinishSchema = z.discriminatedUnion("kind", [
	GrainFinishSchema,
	MisprintFinishSchema,
	GlowFinishSchema,
	LightFinishSchema,
	WearFinishSchema,
	FoldsFinishSchema,
	InkFinishSchema,
	ScreenFinishSchema,
	SplitFinishSchema,
	PixelsFinishSchema,
	AsciiFinishSchema,
	GlassFinishSchema,
]);
export type TFinish = z.output<typeof FinishSchema>;
export type TFinishKind = TFinish["kind"];

/** The most finishes a picture has. */
export const MOST_FINISHES = 12;
export const FinishesSchema = z.array(FinishSchema).max(MOST_FINISHES).refine(hasOwnIds, OWN_IDS);

/**
 * The finishes of what lies under a shape: of the group it's in, or of everything under it where
 * it's in none. The shape itself, a box, says where they show and draws nothing.
 */
export const FinishSheetSchema = z.object({
	finishes: FinishesSchema.default([]),
	/** The picture's own colors, its ground first: what a misprint has a plate for. */
	colors: z.array(ColorSchema).max(64).default([]),
});
export type TFinishSheet = z.output<typeof FinishSheetSchema>;

/**
 * How a shape's edges lay before some were moved across each other, kept for as long as they
 * cross: once they do, how they lie no longer says what surfaces they close (`doc/geometry/topology.ts`).
 */
export const CrossingSchema = z.object({
	/** The edges at each point where three or more meet, by the point's id, in their order round it. */
	around: z.record(z.string(), z.array(z.string())).default({}),
	/** The way round the outside, as steps along edges: `<edge id>><id of the point it goes to>`. */
	outside: z.array(z.string()).default([]),
});
export type TCrossing = z.output<typeof CrossingSchema>;

export const ShapeSchema = z.object({
	id: z.string(),
	name: z.string().default("Shape"),
	isHidden: z.boolean().default(false),
	isLocked: z.boolean().default(false),
	/** The group it's in (`doc.groups`), or null. A group's shapes lie together in the order. */
	groupId: z.string().nullable().default(null),
	points: z.array(PointSchema).default([]),
	edges: z.array(EdgeSchema).default([]),
	/**
	 * Each surface's own fill, by its key (the edges around it, see `surfaceKeyOf`). Null keeps
	 * a surface empty whatever the shape's fill is: the hole of a letter, a cut-out.
	 */
	surfaces: z.record(z.string(), PaintSchema.nullable()).default({}),
	/** Only while its edges cross: what its surfaces are worked out from then. */
	crossing: CrossingSchema.optional(),
	/** What fills the surfaces that have no fill of their own; null leaves them empty. */
	fill: PaintSchema.nullable().default(null),
	/** The words this shape spells, when it's text: its points are then drawn from them (`TextSchema`). */
	text: TextSchema.nullable().default(null),
	/**
	 * The radius its corners are rounded off by, where two edges meet at a point (`doc/geometry/corners.ts`).
	 * The corner stays a point in the document: only what's drawn is rounded.
	 */
	cornerRadius: z.number().min(0).max(10000).default(0),
	stroke: StrokeSchema.prefault({}),
	glow: GlowSchema.prefault({}),
	dots: DotsSchema.prefault({}),
	facets: FacetsSchema.prefault({}),
	light: LightSchema.prefault({}),
	stamps: StampsSchema.prefault({}),
	opacity: z.number().min(0).max(1).default(1),
	blend: BlendSchema.default("normal"),
	/** Turns every colour's hue by this many degrees. */
	hueShift: z.number().default(0),
	transform: TransformSchema.prefault({}),
	/** The point, in the shape's own space, that it turns, resizes and mirrors around. */
	origin: VecSchema.default([0, 0]),
	symmetry: SymmetrySchema.prefault({}),
	effects: z.array(EffectSchema).default([]),
	/** The line it rides, if any: its origin is carried along that line. */
	follow: FollowSchema.nullable().default(null),
	/**
	 * Shapes with the same one are linked copies: one drawing in several places, each with its
	 * own name, place and group (`doc/links.ts`). Null for a shape that's only itself.
	 */
	linkId: z.string().nullable().default(null),
	/** Only on a finishing sheet: what it does to what's under it (`doc/finishes/index.ts`). */
	finish: FinishSheetSchema.optional(),
	/** Only on a pixel picture: what's painted on it, laid across the box of its points. */
	pixels: PixelsSchema.optional(),
});
export type TShape = z.output<typeof ShapeSchema>;

/** A keyframe holds a number, a position, a colour, or a whole paint. */
export const KeyValueSchema = z.union([z.number(), VecSchema, ColorSchema, PaintSchema]);
export type TKeyValue = z.output<typeof KeyValueSchema>;

export const KeyframeSchema = z.object({
	id: z.string(),
	/** In seconds from the start of the loop. */
	time: z.number().min(0),
	value: KeyValueSchema,
	/** How the value gets from this keyframe to the next. */
	ease: EaseSchema.default("easeInOut"),
	/**
	 * The curve of a "custom" ease, as the two handles of a curve from (0, 0) to (1, 1):
	 * [x1, y1, x2, y2], time across and progress up.
	 */
	easeCurve: EaseCurveSchema.optional(),
});
export type TEaseCurve = NonNullable<z.output<typeof KeyframeSchema>["easeCurve"]>;
export type TKeyframe = z.output<typeof KeyframeSchema>;

export const TrackSchema = z.object({
	id: z.string(),
	shapeId: z.string(),
	/** Which setting it moves: its path in the shape (`stroke.width`, see `doc/animation/animatable.ts`), `pt:<point id>` or `surface:<key>`. */
	property: z.string(),
	/** Sorted by time. */
	keys: z.array(KeyframeSchema).default([]),
});
export type TTrack = z.output<typeof TrackSchema>;

/** The order the parts of a drawing go in: each waits its turn. `auto` goes by the drawing and the motion. */
export const MotionOrderSchema = z.enum([
	"auto",
	"drawing",
	"leftToRight",
	"rightToLeft",
	"topToBottom",
	"bottomToTop",
	"fromMiddle",
	"toMiddle",
	"largestFirst",
	"smallestFirst",
	"random",
]);
export type TMotionOrder = z.output<typeof MotionOrderSchema>;

/** What a motion takes as one part: what looks like one thing, every shape, every group, or all of it. */
export const MotionPartsSchema = z.enum(["auto", "shapes", "groups", "whole"]);
export type TMotionParts = z.output<typeof MotionPartsSchema>;

/**
 * A ready-made motion put on shapes and groups (`doc/readyMotions/`). What moves them is
 * ordinary: keyframes and effects whose ids begin with this one's id. This says which motion they
 * are and how it was set, so it can be changed or taken off again, and what else it changed, so
 * that's put back then.
 */
export const ReadyMotionSchema = z.object({
	id: z.string(),
	/** Which one: an id in `READY_MOTIONS`. */
	motionId: z.string(),
	/** The shapes and groups it's on; none for the whole drawing. */
	ownerIds: z.array(z.string()).default([]),
	partsBy: MotionPartsSchema.default("auto"),
	order: MotionOrderSchema.default("auto"),
	/** How long it takes, in seconds: all of it coming in, or once round for one that goes on. */
	length: z.number().min(0.1).max(60).default(1.5),
	/** How much of it there is, as a share of the usual. */
	amount: z.number().min(0).max(3).default(1),
	/** When it begins, in seconds from the start of the loop. */
	startTime: z.number().min(0).max(120).default(0),
	/** What comes in goes out again before the loop ends. Off, it stays. */
	goesOut: z.boolean().default(true),
	/** Settings of a shape or a group it changed, by their path, in the order it did. */
	changes: z
		.array(
			z.object({
				ownerId: z.string(),
				path: z.string(),
				before: z.unknown(),
				after: z.unknown(),
			}),
		)
		.default([]),
	/** Shapes and groups it added: letters cut from a word, a line to rise from behind. */
	madeIds: z.array(z.string()).default([]),
	/** What it made as it was made, in short: anything else there now was changed by hand. */
	fingerprint: z.string().default(""),
});
export type TReadyMotion = z.output<typeof ReadyMotionSchema>;

/**
 * A part of the loop with a name of its own, "Walk", to play and export alone (`clips.ts`). They may
 * share moments, and one past the loop's end is kept, as keyframes there are.
 */
export const AnimationClipSchema = z.object({
	id: z.string().min(1),
	name: z.string().max(80).default("Animation"),
	/** In seconds. */
	start: z.number().min(0).max(120),
	end: z.number().min(0).max(120),
});
export type TAnimationClip = z.output<typeof AnimationClipSchema>;

export const AnimationSchema = z.object({
	/** Length of one loop, in seconds. */
	duration: z.number().min(0.1).max(120).default(2),
	framesPerSecond: z.number().int().min(1).max(60).default(24),
	tracks: z.array(TrackSchema).default([]),
	clips: z.array(AnimationClipSchema).max(256).optional(),
	/** The ready-made motions in it, the first put on first. */
	readyMotions: z.array(ReadyMotionSchema).optional(),
});
export type TAnimation = z.output<typeof AnimationSchema>;

export const BackgroundSchema = z.object({
	color: ColorSchema.default("#07080b"),
	/** No background at all: exports keep it see-through. */
	isTransparent: z.boolean().default(false),
	/** A pattern drawn over the colour, as part of the picture. */
	pattern: z.enum(["none", "grid", "dots", "hexagons", "triangles"]).default("none"),
	patternColor: ColorSchema.default("#2ff0b422"),
	/** The size of one cell. */
	patternSize: z.number().min(2).max(500).default(24),
	patternLineWidth: z.number().min(0.1).max(20).default(1),
});
export type TBackground = z.output<typeof BackgroundSchema>;

/**
 * The name a track gives as its `shapeId` when its keyframes are the document's own: a setting
 * of the background, by its path (`background.patternSize`).
 */
export const DOCUMENT_ID = "document";

/** The document as what a track keyframes: its own settings, under the name its tracks use. */
export interface IDocOwner {
	id: typeof DOCUMENT_ID;
	background: TBackground;
}

export const docOwnerOf = (doc: { background: TBackground }): IDocOwner => ({
	id: DOCUMENT_ID,
	background: doc.background,
});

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

/** One thing that lies under a heat map's paths: their heat in bands, squares or hexagons. */
export const HeatGroundSchema = z.object({
	id: ItemIdSchema,
	style: z.enum(["none", "bands", "squares", "hexagons"]).default("bands"),
	/** How strongly it's coloured, from 0 to 1. */
	strength: z.number().min(0).max(1).default(0.55),
	/** How many steps of heat it shows: few read as a map, many as one soft glow. */
	steps: z.number().int().min(2).max(24).default(16),
	/** How far apart its squares or hexagons are, in px. */
	cellSize: z.number().min(4).max(200).default(24),
	/** The room between them, as a share of one. */
	cellGap: z.number().min(0).max(0.9).default(0.08),
});

/** One lot of specks strewn round a heat map's paths. */
export const HeatSpecksSchema = z.object({
	id: ItemIdSchema,
	count: z.number().int().min(0).max(4000).default(900),
	size: z.number().min(0.5).max(40).default(4),
	/** How much they differ in size, from 0 to 1. */
	variation: z.number().min(0).max(1).default(0.6),
	/** How far they lie from the paths, from 0 to 1. */
	spread: z.number().min(0).max(1).default(0.35),
	/** How much they shrink and grow in turn as `flowShift` goes, from 0 to 1. */
	twinkle: z.number().min(0).max(1).default(0.3),
});

/** What only a Heat map goes by: its paths, how hot they get, its specks and its ground. */
export const HeatSchema = z.object({
	pathCount: z.number().int().min(0).max(400).default(110),
	/** How much paths going the same way keep together: at 1 they run as one road. */
	bundling: z.number().min(0).max(1).default(0.6),
	/** How long paths mill about where they start and end, from 0 to 1. */
	linger: z.number().min(0).max(1).default(0.4),
	/** The share of paths that leave for open ground instead of another hotspot. */
	strayShare: z.number().min(0).max(1).default(0.25),
	/** How far heat spreads from a path, as a share of the shorter side. */
	reach: z.number().min(0.002).max(0.3).default(0.03),
	/** How hot it all is: at 1 the most travelled places just reach the last color. */
	exposure: z.number().min(0).max(4).default(1),
	/** How much of the ramp goes to the hottest places alone: 1 even, more keeps the rest cool. */
	contrast: z.number().min(0.2).max(4).default(0.8),
	/** How much wider paths are where they're hottest: 1 is twice as wide. */
	swell: z.number().min(0).max(6).default(1),
	glowStrength: z.number().min(0).max(3).default(1.2),
	/** How far the glow spreads, in px. */
	glowReach: z.number().min(0).max(120).default(14),
	/** What lies under the paths, the first lowest: the fields work the first. */
	grounds: z
		.array(HeatGroundSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [HeatGroundSchema.parse({ id: "g1" })]),
	/** The specks strewn round the paths, the first lowest: the fields work the first. */
	specks: z
		.array(HeatSpecksSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [HeatSpecksSchema.parse({ id: "s1" })]),
	/** How strongly heat runs along the paths in pulses (`flowShift` moves them), from 0 to 1. */
	pulseStrength: z.number().min(0).max(1).default(0.35),
	pulseCount: z.number().int().min(1).max(12).default(2),
	/**
	 * Hotspots put where they're wanted, as shares of the way across and down the box. They're
	 * the first of the pattern's `count`, so with as many here as that, none is thrown.
	 */
	points: z
		.array(
			z.object({
				id: ItemIdSchema,
				x: z.number().min(0).max(1).default(0.5),
				y: z.number().min(0).max(1).default(0.5),
				/** How strongly it draws the paths to it, from 0 (not at all) to 1. */
				pull: z.number().min(0).max(1).default(0.7),
			}),
		)
		.max(24)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/**
	 * Lines drawn from one of `points` to another, over and above the paths, each a bundle of its
	 * own. A hotspot that's gone is passed over, and one with fewer than two left isn't drawn.
	 */
	connections: z
		.array(
			z.object({
				id: ItemIdSchema,
				/** The hotspots it goes through, from its start to its end. */
				pointIds: z.array(z.string()).max(24),
				route: z.enum(["straight", "curved", "wavy", "wandering"]).default("curved"),
				/** How far it bends off the straight way, and to which side: -1 to 1. */
				bend: z.number().min(-1).max(1).default(0.35),
				/** How many waves a wavy one has. */
				waveCount: z.number().min(0.5).max(20).default(3),
				/** How many paths run along it. */
				pathCount: z.number().int().min(1).max(100).default(14),
				/** How far apart they run midway, from 0 (one line) to 1. */
				fan: z.number().min(0).max(1).default(0.2),
				/** How strongly heat runs along it in pulses. */
				pulseStrength: z.number().min(0).max(1).default(0.6),
				pulseCount: z.number().int().min(1).max(12).default(2),
				/** How many places its pulses move on for each turn of `flowShift`; below 0, they run back. */
				pulseSpeed: z.number().int().min(-8).max(8).default(1),
				/** Whether its paths pulse together, instead of each in its own time. */
				isInStep: z.boolean().default(false),
				/** How far it swings from side to side as `flowShift` goes, from 0 to 1. */
				sway: z.number().min(0).max(1).default(0),
			}),
		)
		.max(48)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
});

/** A mark drawn large on a sheet of Nu Industrial. */
export const NuIndustrialHeroSchema = z.object({
	id: ItemIdSchema,
	/** What it is: an icon, a code in large letters, an instrument's dial, a ribbed plate or a fan. */
	subject: z.enum(["icon", "number", "dial", "ribs", "burst", "none"]).default("icon"),
	/** Which one of its kind it is: another number is another icon, code or dial. */
	take: z.number().int().min(1).max(999).default(1),
	/** How large, as a share of the shorter side. */
	size: z.number().min(0.1).max(2).default(0.6),
	/** Where its middle is, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.62),
	y: z.number().min(0).max(1).default(0.5),
	/** How far it's turned, in degrees. */
	turn: z.number().min(-360).max(360).default(0),
	/** How deep the grooves are that cut across it, from none at 0 to all but through it at 1. */
	grooveDepth: z.number().min(0).max(1).default(0),
	/** Measured and labeled, as on a drawing of it. */
	hasCallouts: z.boolean().default(true),
});

/** Marks at even steps across a sheet of Nu Industrial, which everything on it lines up with. */
export const NuIndustrialGridSchema = z.object({
	id: ItemIdSchema,
	style: z.enum(["squares", "crosses", "corners", "lines", "none"]).default("crosses"),
	/** How many cells lie from one mark to the next. */
	step: z.number().int().min(1).max(12).default(2),
	/** How large a mark is, as a share of a cell. */
	size: z.number().min(0.01).max(1).default(0.12),
	/** How strongly it stands out from what it lies on. */
	strength: z.number().min(0).max(1).default(0.5),
});

/** What only Nu Industrial goes by: what's printed on the sheet, how much of it, and how it's cut. */
export const NuIndustrialSchema = z.object({
	/** How much of the sheet has something on it, from 0 to 1. */
	fullness: z.number().min(0).max(1).default(0.15),
	/** How much of it takes the later colors as its ground, from 0 to 1. */
	accentShare: z.number().min(0).max(1).default(0.25),
	/** Where a Poster's few things are: `auto` leaves it to the seed. */
	composition: z
		.enum(["auto", "corner", "band", "crop", "split", "row", "block", "middle", "stripe"])
		.default("auto"),
	/** How many different marks there are: a few that come again read as calm, many as busy. */
	markKinds: z.number().int().min(1).max(12).default(4),
	/** How often each sort of mark is dealt, against the others. */
	iconShare: z.number().min(0).max(1).default(0.6),
	codeShare: z.number().min(0).max(1).default(0.4),
	gaugeShare: z.number().min(0).max(1).default(0.4),
	textureShare: z.number().min(0).max(1).default(0.4),
	letteringShare: z.number().min(0).max(1).default(0.5),
	/** Which icons are dealt: all, machine parts, marks that stand for nothing, or signs. */
	iconSet: z.enum(["all", "parts", "marks", "signs"]).default("all"),
	/** Icons solid, cut out of a plate, or as outlines alone. */
	iconStyle: z.enum(["solid", "plate", "outline", "mixed"]).default("solid"),
	/** How often plates carry small print, from 0 to 1. */
	finePrint: z.number().min(0).max(1).default(0.5),
	cornerStyle: z.enum(["square", "cut", "round"]).default("square"),
	/** How much of a plate's corners is taken off, as a share of a cell. */
	cornerSize: z.number().min(0).max(0.5).default(0.18),
	/** The marks drawn large, the first lowest: the fields work the first. */
	heroes: z
		.array(NuIndustrialHeroSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [NuIndustrialHeroSchema.parse({ id: "h1" })]),
	/** The grids of marks, the first lowest: the fields work the first. */
	grids: z
		.array(NuIndustrialGridSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [NuIndustrialGridSchema.parse({ id: "g1" })]),
});

/** A sun, a moon or a planet behind the land of Ridgelines. */
export const RidgelinesOrbSchema = z.object({
	id: ItemIdSchema,
	/** How it's drawn: filled, fading out downward, as a ring, or in level lines like the land. */
	style: z.enum(["full", "fading", "ring", "lines"]).default("full"),
	/** How far its lines are turned clockwise, or the way it fades: level, and downward, at 0. */
	angle: z.number().min(-180).max(180).default(0),
	/** How wide, as a share of the shorter side. */
	size: z.number().min(0.02).max(1.5).default(0.36),
	/** Where its middle is, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.3),
	/** Which color it takes, from the second at 0 to the last at 1. */
	tone: z.number().min(0).max(1).default(1),
	/** How much of what's behind it a ring, lines or a fade hides: all at 1, none at 0. */
	fillOpacity: z.number().min(0).max(1).default(1),
	/** How clearly it stands out from what's behind it: at 0 two of one color melt into one. */
	separation: z.number().min(0).max(1).default(0.5),
	/** How strongly the air round it is lit, from 0 to 1. */
	halo: z.number().min(0).max(1).default(0),
	/** How much of its light falls on the lines in front of it, from 0 to 1. */
	shine: z.number().min(0).max(1).default(0.5),
	/** How strongly it lights the slopes that face it, and leaves the others in shade. */
	slopeLight: z.number().min(0).max(1).default(0),
	/** Someone put it there or changed it, so a throw keeps the sky it's in, placed for the new land. */
	isPlaced: z.boolean().default(false),
});

/** A peak or a valley of the land of Ridgelines. */
export const RidgelinesLandformSchema = z.object({
	id: ItemIdSchema,
	/** What rises there: a mountain with lower summits round it, or a ring of them. */
	shape: z.enum(["mountain", "crater"]).default("mountain"),
	/** Where its foot stands in the picture, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How high it rises, or below 0 how deep it's sunk, as a share of what fits a picture. */
	height: z.number().min(-1).max(1).default(0.5),
	/** How wide it is, as a share of the land's width. */
	width: z.number().min(0.03).max(2).default(0.545),
	/** In the Waves style, how much of it is made of the lines' waves: at 0 it stands still. */
	waveShare: z.number().min(0).max(1).default(1),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** The most peaks and valleys a land can be given. */
export const MOST_LANDFORMS = 12;

/** A color the land of Ridgelines takes from some height up, as snow lies on peaks. */
export const RidgelinesPeakBandSchema = z.object({
	id: ItemIdSchema,
	/** How high up it begins, as a share of the highest: it ends where a higher one begins. */
	from: z.number().min(0.05).max(1).default(0.6),
	/** Which color it takes, from the second at 0 to the last at 1. */
	tone: z.number().min(0).max(1).default(1),
});

/** A light on the land of Ridgelines from beside the picture. */
export const RidgelinesLightSchema = z.object({
	id: ItemIdSchema,
	/** How strongly the slopes are lit: from the left below 0, from the right above it. */
	strength: z.number().min(-1).max(1).default(0),
	/** How much of a color its light has: at 0 it's as good as white. */
	tint: z.number().min(0).max(1).default(0),
	/** Which color that is, from the second at 0 to the last at 1. */
	tone: z.number().min(0).max(1).default(1),
});

/** The most orbs a land can have behind it. */
export const MOST_ORBS = 12;

/** The most waves the lines of a land can run in, and the most rims round it. */
export const MOST_LINE_WAVES = 8;
export const MOST_RIMS = 6;

/** One of the waves that Ridgelines' lines run in, in the Waves style: they add up. */
export const RidgelinesWaveSchema = z.object({
	id: ItemIdSchema,
	/** How high it rises, on a land as high as its Height says: the waves of one add up. */
	height: z.number().min(0).max(2).default(0.6),
	/** How far it is from one crest to the next, in times the land's own size. */
	length: z.number().min(0.05).max(4).default(1),
	/** Where it's highest: across the land from the left at 0, and from its back at 0 to its front. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.42),
	/** How far it spreads from there, across and back to front, in times what the land's Spread says. */
	width: z.number().min(0.1).max(6).default(1),
	depth: z.number().min(0.1).max(6).default(1),
	/** Which way it rolls, in degrees: along the lines at 0, and to the front at 90. */
	angle: z.number().min(-180).max(180).default(0),
	/**
	 * How many of its lengths it runs along the line for each turn of `flowShift`; below 0, back.
	 * One half as long that runs twice as many keeps up with the other, so they go as one.
	 */
	turns: z.number().int().min(-120).max(120).default(24),
	/** What of it is where it's highest when the lines are in step: 0 a crest, 0.5 a trough. */
	place: z.number().min(0).max(1).default(0.5),
	/** Whether someone put it there or changed it: a throw then leaves the waves alone. */
	isPlaced: z.boolean().default(false),
});

/** A line round the whole land, as round a slab cut out of it. */
export const RidgelinesRimSchema = z.object({
	id: ItemIdSchema,
	/** How wide it is, in times the nearest line's own width. */
	width: z.number().min(0.1).max(12).default(1.4),
	/** How far out from the land it runs, as a share of the picture's shorter side. */
	offset: z.number().min(0).max(0.3).default(0),
	/** How far down the front of the slab goes, as a share of the picture's height. */
	drop: z.number().min(0).max(1).default(0),
	/** Which of the colors it takes, from the second at 0 to the last at 1. */
	tone: z.number().min(0).max(1).default(1),
	opacity: z.number().min(0).max(1).default(1),
	/** Whether someone put it there or changed it: a throw then leaves the rims alone. */
	isPlaced: z.boolean().default(false),
});

/** What only Ridgelines go by: how the land lies, how it's seen, and what it's drawn with. */
export const RidgelinesSchema = z.object({
	/** The peaks and valleys put on the land. Massif and Crater are a plain without them. */
	landforms: z
		.array(RidgelinesLandformSchema)
		.max(MOST_LANDFORMS)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [RidgelinesLandformSchema.parse({ id: "p1" })]),
	/** In the Waves style, the waves each line runs in. */
	waves: z
		.array(RidgelinesWaveSchema)
		.max(MOST_LINE_WAVES)
		.refine(hasOwnIds, OWN_IDS)
		.default(() =>
			[
				{ id: "w1" },
				{ id: "w2", height: 0.25, length: 0.5, turns: 48 },
				{ id: "w3", height: 0.1, length: 0.25, turns: 96 },
			].map((wave) => RidgelinesWaveSchema.parse(wave)),
		),
	/** How far each line goes its own way: the same waves at the same pace for all of them at 0. */
	waveDrift: z.number().min(0).max(1).default(0.8),
	/** When in a turn of `flowShift` all lines are in step, as a share of it. */
	inStepAt: z.number().min(0).max(1).default(0.3),
	/** How much of the land itself rises, from a hill or two at 0 to nearly all of it at 1. */
	spread: z.number().min(0).max(1).default(0.45),
	/** How far on over the land it's looked at: another stretch of the same one, back below 0. */
	landShift: z.number().min(-3).max(3).default(0),
	/** How alike a line and the next are: each its own at 0, one smooth land at 1. */
	likeness: z.number().min(0).max(1).default(0.5),
	/** How pointed the peaks are, from rounded at 0 to sharp at 1. */
	sharpness: z.number().min(0).max(1).default(0.35),
	/** How much every line trembles, the flat ones too. */
	tremble: z.number().min(0).max(1).default(0.25),
	/** How far off the back is: at 0 the lines are evenly apart, at 1 they crowd at the horizon. */
	depth: z.number().min(0).max(1).default(0.35),
	/** How far the way through the land winds from side to side. */
	winding: z.number().min(0).max(1).default(0),
	/** How far the lines bow down towards their ends, as on a small planet. */
	horizonCurve: z.number().min(0).max(1).default(0),
	/** The room over the farthest line and under the nearest, as shares of the height. */
	roomAbove: z.number().min(0).max(0.9).default(0.44),
	/** Below 0 the land runs on past the bottom edge. */
	roomBelow: z.number().min(-0.4).max(0.9).default(-0.12),
	/** The room at either end of the lines, as a share of the width: at 0 they run off the edges. */
	roomBeside: z.number().min(0).max(0.45).default(0),
	/** How wide the back of the land is, as a share of its front. */
	backWidth: z.number().min(0.1).max(1).default(1),
	/** The lines round the land. */
	rims: z
		.array(RidgelinesRimSchema)
		.max(MOST_RIMS)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => []),
	/** How much wider the nearest line is than the farthest: 1 is twice as wide. */
	widthGrowth: z.number().min(0).max(6).default(1.2),
	/** How many lines run from the back to the front, across the others: a net over the land. */
	crossLineCount: z.number().int().min(0).max(80).default(0),
	/** What becomes of lines where nearer land hides them. */
	hiddenLines: z.enum(["cut", "covered", "shown"]).default("cut"),
	/** What the land takes its colors by. */
	colorsBy: z.enum(["line", "height", "peaks", "one"]).default("line"),
	/** Colored by height, how high up the last color is reached, as a share of the highest. */
	peakLine: z.number().min(0.05).max(1).default(0.6),
	/** Colored by line but for its peaks, the colors those take: the fields work the first. */
	peakBands: z
		.array(RidgelinesPeakBandSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [RidgelinesPeakBandSchema.parse({ id: "b1" })]),
	/** How much the far lines fade into the ground. */
	haze: z.number().min(0).max(1).default(0),
	/** The lights from beside the picture: the fields work the first. */
	lights: z
		.array(RidgelinesLightSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [RidgelinesLightSchema.parse({ id: "l1" })]),
	/** What fills the land under each line: the ground's own color, the line's, or that in mist. */
	landFill: z.enum(["none", "flat", "mist"]).default("none"),
	/** How much the sky lights up towards the horizon. */
	skyLight: z.number().min(0).max(1).default(0),
	glowStrength: z.number().min(0).max(3).default(0),
	/** How far the glow spreads, in px. */
	glowReach: z.number().min(0).max(120).default(16),
	/** The suns, moons and planets behind it, the first farthest away: each hides those before it. */
	orbs: z
		.array(RidgelinesOrbSchema)
		.max(MOST_ORBS)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [RidgelinesOrbSchema.parse({ id: "o1" })]),
});

/** Something put on the plan of an Isometric city, which the city is laid out round. */
export const CityPlaceSchema = z.object({
	id: ItemIdSchema,
	/** What it is: where the city grows tall (or, below 0, stays low), one tower, a park or a lake. */
	kind: z.enum(["center", "tower", "park", "lake"]).default("center"),
	/** Where on the ground it is, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How tall it makes the city, or the tower is; a center below 0 keeps it low. */
	height: z.number().min(-1).max(1).default(0.8),
	/** How far it reaches, as a share of the picture's shorter side. */
	reach: z.number().min(0.02).max(2).default(0.45),
	/** What a tower is topped with. */
	top: z.enum(["spire", "crown", "dome", "steps"]).default("spire"),
	/** What's built round a center: as in the rest of the city, or in a style of its own. */
	style: z.enum(["city", "metropolis", "blocks", "oldTown"]).default("city"),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** The most places a city can be given. */
export const MOST_CITY_PLACES = 24;

/** One sort of tree in an Isometric city. */
export const CityTreesSchema = z.object({
	id: ItemIdSchema,
	/** A round crown, a point as a fir has, or a slim tall one. */
	kind: z.enum(["round", "pointed", "tall"]).default("round"),
	/** How many of its trees are of this sort, against the others. */
	share: z.number().min(0).max(1).default(0.5),
	size: z.number().min(0.4).max(2).default(1),
	/** Without one they're in the color of its parks. */
	color: PatternColorSchema.nullable().default(null),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** What goes by in an Isometric city: a sort of it, on its streets or its lakes. */
export const CityVehiclesSchema = z.object({
	id: ItemIdSchema,
	kind: z.enum(["cars", "buses", "boats"]).default("cars"),
	/** How many there are, of all there's room for. */
	amount: z.number().min(0).max(1).default(0.5),
	/** Without one they're in the colors of its buildings, and boats have white sails. */
	color: PatternColorSchema.nullable().default(null),
	isPlaced: z.boolean().default(false),
});

/** Lights that come on in an Isometric city: in its windows, along its streets or on its tallest roofs. */
export const CityLightsSchema = z.object({
	id: ItemIdSchema,
	kind: z.enum(["windows", "lamps", "beacons"]).default("windows"),
	/** How many windows are lit, how brightly lamps shine, or how many roofs have a beacon. */
	amount: z.number().min(0).max(1).default(0.3),
	/** Without one, windows and lamps are lit warmly in the city's own lightest color, and beacons are red. */
	color: PatternColorSchema.nullable().default(null),
	isPlaced: z.boolean().default(false),
});

/** Clouds that go over an Isometric city, all about as large. */
export const CityCloudsSchema = z.object({
	id: ItemIdSchema,
	amount: z.number().min(0).max(1).default(0.35),
	size: z.number().min(0.3).max(2.5).default(1),
	/** Without one they're nearly white, tinted by the city's lightest color. */
	color: PatternColorSchema.nullable().default(null),
	isPlaced: z.boolean().default(false),
});

/** Colors of their own for some of an Isometric city's buildings, over the pattern's. */
export const CityColorSetSchema = z.object({
	id: ItemIdSchema,
	/** From its lowest buildings' color to its tallest's. */
	colors: z.array(PatternColorSchema).min(1).max(6).default(["#d8694c"]),
	covers: z.enum(["all", "walls", "roofs"]).default("roofs"),
	/** The place whose buildings have them (`places`), or null for those all over the city. */
	placeId: ItemIdSchema.nullable().default(null),
	/** How many of those buildings do. */
	share: z.number().min(0).max(1).default(1),
	isPlaced: z.boolean().default(false),
});

/** The most of each a city can be given. */
export const MOST_CITY_TREES = 8;
export const MOST_CITY_VEHICLES = 8;
export const MOST_CITY_LIGHTS = 12;
export const MOST_CITY_CLOUDS = 6;
export const MOST_CITY_COLOR_SETS = 12;

/** What only an Isometric city goes by: how it's laid out, what stands in it and how it's lit. */
export const CitySchema = z.object({
	/** Its centers, towers, parks and lakes. */
	places: z
		.array(CityPlaceSchema)
		.max(MOST_CITY_PLACES)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [
			CityPlaceSchema.parse({ id: "p1", x: 0.62, y: 0.52, reach: 0.5, height: 0.9 }),
			CityPlaceSchema.parse({ id: "p2", kind: "park", x: 0.36, y: 0.7, reach: 0.16 }),
			CityPlaceSchema.parse({ id: "p3", kind: "lake", x: 0.19, y: 0.33, reach: 0.26 }),
			CityPlaceSchema.parse({ id: "p4", kind: "tower", x: 0.55, y: 0.6, height: 0.85 }),
		]),
	/** How much of it is built, from a few blocks at 0 to all of them at 1. */
	fullness: z.number().min(0).max(1).default(0.8),
	/** How many plots a block is along each side, about. */
	blockSize: z.number().min(2).max(8).default(4),
	/** How wide its avenues are, in plots; the side streets are half as wide. */
	streetWidth: z.number().min(0.2).max(3).default(1),
	/** How flat it's seen: a plot's height on the page as a share of its width. */
	tilt: z.number().min(0.3).max(0.85).default(0.577),
	/** How much there is on its walls and roofs. */
	detail: z.number().min(0).max(1).default(0.7),
	/** How many trees there are, and what sorts of them. */
	greenery: z.number().min(0).max(1).default(0.6),
	trees: z
		.array(CityTreesSchema)
		.max(MOST_CITY_TREES)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [
			CityTreesSchema.parse({ id: "t1", share: 0.65 }),
			CityTreesSchema.parse({ id: "t2", kind: "pointed", share: 0.35 }),
		]),
	/** What goes by on its streets and its lakes. */
	traffic: z
		.array(CityVehiclesSchema)
		.max(MOST_CITY_VEHICLES)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [
			CityVehiclesSchema.parse({ id: "v1", amount: 0.5 }),
			CityVehiclesSchema.parse({ id: "v2", kind: "buses", amount: 0.06 }),
			CityVehiclesSchema.parse({ id: "v3", kind: "boats", amount: 0.75 }),
		]),
	/** What's lit in it. */
	lights: z
		.array(CityLightsSchema)
		.max(MOST_CITY_LIGHTS)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [
			CityLightsSchema.parse({ id: "l1" }),
			CityLightsSchema.parse({ id: "l2", kind: "lamps", amount: 0.7 }),
			CityLightsSchema.parse({ id: "l3", kind: "beacons", amount: 0.5 }),
		]),
	/** What time it is, from 0 to 24; past that it's the same hour of a later day, so a day can go round. */
	hour: z.number().min(0).max(240).default(9),
	/** How dark the shadows on the ground are. */
	shadowStrength: z.number().min(0).max(1).default(0.45),
	/** The clouds over it, those of one size together. */
	clouds: z.array(CityCloudsSchema).max(MOST_CITY_CLOUDS).refine(hasOwnIds, OWN_IDS).default([]),
	/** How far apart a building's three tones are. */
	contrast: z.number().min(0).max(1.5).default(1),
	/** What buildings take their colors by: how tall they are, or the quarter they're in. */
	colorsBy: z.enum(["height", "quarter"]).default("height"),
	/** Colors of their own for some of its buildings: where two of these meet, the later one's. */
	colorSets: z
		.array(CityColorSetSchema)
		.max(MOST_CITY_COLOR_SETS)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
});

/** A place where Op art's figure is bent. */
export const OpArtWarpSchema = z.object({
	id: ItemIdSchema,
	/** What it does: swells or shrinks its middle, turns it, does the first along a line, or waves. */
	kind: z.enum(["bulge", "twirl", "roll", "wave"]).default("bulge"),
	/** Where its middle is, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How wide it is, as a share of the picture's shorter side. */
	size: z.number().min(0.05).max(3).default(0.9),
	/** How strong: below 0 a bulge is a pinch and a roll a fold, and the others go the other way. */
	strength: z.number().min(-1).max(1).default(0.7),
	/** How it ends: running out like a hill at 0, at an edge like a ball's at 1. */
	rim: z.number().min(0).max(1).default(0.7),
	/** Which way a roll bends or a wave runs: 0 to the right, 90 down. */
	angle: z.number().min(-180).max(180).default(0),
	/** How many waves there are across it, and how many they've run on by. */
	waveCount: z.number().min(0.5).max(12).default(3),
	waveShift: z.number().min(-100).max(100).default(0),
	/** How much of a color gathers in its middle, and which: the second at 0, the last at 1. */
	accentStrength: z.number().min(0).max(1).default(0),
	tone: z.number().min(0).max(1).default(1),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** The most warps there can be. */
export const MOST_WARPS = 12;

/** Where a tunnel of Op art's ends, far off. */
export const OpArtTunnelSchema = z.object({
	id: ItemIdSchema,
	/** As shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How far the way in winds round it, and which way: 0 goes straight in. */
	twist: z.number().min(-1).max(1).default(0.4),
	/** How much of a color gathers round it, and which: the second at 0, the last at 1. */
	accentStrength: z.number().min(0).max(1).default(0),
	tone: z.number().min(0).max(1).default(1),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** The most tunnels there can be. */
export const MOST_TUNNELS = 6;

/** A light on Op art's bulges and rolls. */
export const OpArtLightSchema = z.object({
	id: ItemIdSchema,
	/** Where it comes from: 0 from above, 90 from the right. */
	angle: z.number().min(-180).max(180).default(-40),
	strength: z.number().min(0).max(1).default(0),
});

/** What only Op art goes by: where its figure is bent, and what it's inked in. */
export const OpArtSchema = z.object({
	warps: z
		.array(OpArtWarpSchema)
		.max(MOST_WARPS)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [
			OpArtWarpSchema.parse({
				id: "w1",
				x: 0.35,
				y: 0.46,
				size: 1.05,
				strength: 0.75,
				accentStrength: 1,
			}),
			OpArtWarpSchema.parse({ id: "w2", x: 0.76, y: 0.66, size: 0.85, strength: -0.7, rim: 0.3 }),
		]),
	/** What the Tunnel style winds round: each has an end of its own, all in one board. */
	tunnels: z
		.array(OpArtTunnelSchema)
		.max(MOST_TUNNELS)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [OpArtTunnelSchema.parse({ id: "t1", accentStrength: 1 })]),
	/** How strongly all of them bend it together, beside the strength of each: 1 as each says, 0 flat. */
	overallStrength: z.number().min(0).max(2).default(1),
	/** How much of the figure is ink, the rest being ground. */
	inkShare: z.number().min(0.1).max(0.9).default(0.5),
	/** Whether it's all inked in the second color, or in each but the first in turn. */
	inksBy: z.enum(["one", "turn"]).default("one"),
	/** The lights on it: the fields work the first. */
	lights: z
		.array(OpArtLightSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [OpArtLightSchema.parse({ id: "l1" })]),
});

/** What can be put in a Pixel land. */
export const PIXEL_THING_SORTS = [
	"sun",
	"moon",
	"cloud",
	"birds",
	"peak",
	"island",
	"tree",
	"house",
	"boat",
	"range",
	"hills",
	"shore",
	"rock",
	"bank",
	"reeds",
	"trunk",
	"branch",
	"undergrowth",
] as const;

/** What comes down over a Pixel land: one kind of it. */
export const PixelFallSchema = z.object({
	id: ItemIdSchema,
	sort: z.enum(["none", "rain", "snow"]).default("none"),
	/** How thickly it comes down. */
	amount: z.number().min(0).max(1).default(0.4),
});

/** A deck of heavy cloud over a Pixel land. */
export const PixelCloudDeckSchema = z.object({
	id: ItemIdSchema,
	/** How much of the sky it covers. */
	cover: z.number().min(0).max(1).default(0),
	/** How much it lies in layers, with light between them, and not in heaps. */
	layering: z.number().min(0).max(1).default(0),
});

/** One kind of flower that stands in a thing's undergrowth. */
export const PixelFlowerSchema = z.object({
	id: ItemIdSchema,
	/** How many of it there are. */
	amount: z.number().min(0).max(1).default(0.4),
	/** Its color, or null for the palest of the ground's. */
	color: ColorSchema.nullable().default(null),
});

/** One thing in a Pixel land, where it stands: a moon, a cloud, a mountain, a grove, a boat. */
export const PixelThingSchema = z.object({
	id: ItemIdSchema,
	sort: z.enum(PIXEL_THING_SORTS).default("tree"),
	/**
	 * Where its foot stands, or the middle of what's in the sky, as shares of the way across and down.
	 * Past an edge too, as a seed deals some of them: a hill then comes in from outside the picture.
	 */
	x: z.number().min(-0.5).max(1.5).default(0.5),
	y: z.number().min(-0.5).max(1.5).default(0.5),
	/** How tall it is, as a share of the picture's shorter side, or a cloud or a flock how wide. */
	size: z.number().min(0.01).max(1.5).default(0.12),
	/** Which of its sort's looks it has: `auto` is the one that suits the land, or the seed's. */
	look: z
		.enum([
			"auto",
			"full",
			"crescent",
			"striped",
			"puffy",
			"flat",
			"rocky",
			"round",
			"mesa",
			"pine",
			"leafy",
			"palm",
			"cactus",
			"bare",
			"cabin",
			"lighthouse",
			"sail",
			"rowing",
			"canoe",
			"low",
			"fir",
			"tall",
			"wooded",
			"sharp",
			"spruce",
			"young",
			"broad",
			"headland",
			"massif",
			"slope",
			"stony",
			"even",
			"crest",
			"summit",
		])
		.default("auto"),
	/** How many stand together: a grove, a flock, a fleet. */
	count: z.number().int().min(1).max(24).default(1),
	/** How many people are in it: a canoe. */
	people: z.number().int().min(0).max(4).default(2),
	/** Whether those people just sit and paddle, or turn to each other, wave and point. */
	crewMood: z.enum(["calm", "lively"]).default("lively"),
	/** How much moss grows on it: a trunk near by. */
	moss: z.number().min(0).max(1).default(0.5),
	/** The flowers in it: undergrowth. */
	flowers: z
		.array(PixelFlowerSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [PixelFlowerSchema.parse({ id: "f1" })]),
	/** What it's painted in: a boat's hull. */
	color: ColorSchema.nullable().default(null),
	/** What it's made of in a color of its own, where that isn't the land's; null is the land's. */
	rockColor: ColorSchema.nullable().default(null),
	treeColor: ColorSchema.nullable().default(null),
	groundColor: ColorSchema.nullable().default(null),
	/** How much grows on it, how far down its snow lies and how rugged it is; null is as the land. */
	growth: z.number().min(0).max(1).nullable().default(null),
	snowCover: z.number().min(0).max(1).nullable().default(null),
	roughness: z.number().min(0).max(1).nullable().default(null),
	/** It faces the other way. */
	isFlipped: z.boolean().default(false),
});

/** The most things a Pixel land can be given. */
export const MOST_PIXEL_THINGS = 40;

/** What only a Pixel land goes by: the hour and the weather, how the land lies, what's in it. */
export const PixelLandSchema = z.object({
	/** The time of day, in hours: 6 is dawn, 12 noon, 19 dusk, and 0 and 24 are both midnight. */
	hour: z.number().min(0).max(24).default(19),
	/** How far on from there it has gone, in whole days: back at each, so a day and a night loop. */
	dayShift: z.number().min(-100).max(100).default(0),
	/** Where the sky meets the land or the water, as a share of the way down. */
	horizon: z.number().min(0.1).max(0.95).default(0.62),
	/** How much of the far land the air hides. */
	mist: z.number().min(0).max(1).default(0.3),
	/** How far down from the summits the snow lies. */
	snowCover: z.number().min(0).max(1).default(0.35),
	/** The color the air gives what's far off; null is the sky's own, low down. */
	hazeColor: ColorSchema.nullable().default(null),
	/** What comes down from the sky: the fields work the first. */
	falls: z
		.array(PixelFallSchema)
		.max(4)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [PixelFallSchema.parse({ id: "f1" })]),
	/** How many stars show once it's dark. */
	starAmount: z.number().min(0).max(1).default(0.5),
	/** How much grows on the land: none, a tree or two, a forest. */
	growth: z.number().min(0).max(1).default(0.5),
	/** How restless the water is, from a mirror to waves. */
	waterStir: z.number().min(0).max(1).default(0.4),
	/** How far out the bottom shows through water with a color of its own. */
	clearness: z.number().min(0).max(1).default(0.5),
	/** The heavy cloud over it, the farthest deck first: the fields work the first. */
	cloudDecks: z
		.array(PixelCloudDeckSchema)
		.max(4)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [PixelCloudDeckSchema.parse({ id: "d1" })]),
	/** A color of its own for what the land is made of; null for one of the land's colors. */
	rockColor: ColorSchema.nullable().default(null),
	treeColor: ColorSchema.nullable().default(null),
	waterColor: ColorSchema.nullable().default(null),
	groundColor: ColorSchema.nullable().default(null),
	/** The grid a tone between two colors is laid by. */
	ditherGrid: z.enum(["none", "checks", "fine", "smooth", "lines"]).default("fine"),
	/** The seed deals the things in it, as long as nobody has. */
	dealsThings: z.boolean().default(true),
	/** The things in it once somebody has, those later in front where two stand equally near. */
	things: z.array(PixelThingSchema).max(MOST_PIXEL_THINGS).refine(hasOwnIds, OWN_IDS).default([]),
});

/** One of the waves along an edge of a guilloche's ring: petals round a rosette, scallops along a border. */
export const GuillocheWaveSchema = z.object({
	id: ItemIdSchema,
	/** How many there are, once round or from end to end. */
	count: z.number().int().min(1).max(400).default(12),
	/** How far it swings, as a share of the rosette's radius or the band's width. Below 0, the other way. */
	depth: z.number().min(-1).max(1).default(0.1),
	/** How far along it starts, in waves. */
	shift: z.number().min(-100).max(100).default(0),
	/** Even at 0; at 1 its crests are pointed, at -1 they're round and what's between them is. */
	tip: z.number().min(-1).max(1).default(0),
});

/** One side of a guilloche's ring: where it lies, and the waves it takes together. */
const GuillocheEdgeSchema = z.object({
	/** From the middle out to the rim, or from a band's one side to its other. */
	at: z.number().min(0).max(1).default(0.5),
	waves: z.array(GuillocheWaveSchema).max(6).refine(hasOwnIds, OWN_IDS).default([]),
});

/** One of the inks a part of a guilloche takes, by its place among the pattern's colors. */
export const GuillocheInkSchema = z.object({
	id: ItemIdSchema,
	/** The second color at 0, the last at 1. */
	tone: z.number().min(0).max(1).default(0),
});
/** Which inks a part takes, in their order; empty is all of the pattern's but the ground. */
const GuillocheInksSchema = z
	.array(GuillocheInkSchema)
	.max(8)
	.refine(hasOwnIds, OWN_IDS)
	.default([]);

/** One set of lines that fills a guilloche's ring from side to side. */
export const GuillocheWeaveSchema = z.object({
	id: ItemIdSchema,
	/**
	 * `strands` swing from one side to the other and cross each other, `courses` run along beside
	 * each other, and `rays` run straight across.
	 */
	kind: z.enum(["strands", "courses", "rays"]).default("strands"),
	/** How many times a line swings, once round or from end to end; a ray, from side to side. */
	waveCount: z.number().int().min(1).max(600).default(12),
	/** How far courses and rays swing, in the distance between two: at 0.5 they touch their neighbors. */
	depth: z.number().min(0).max(20).default(0.5),
	/** How far on along its waves each course or ray is than the one before, in waves: 0.5 makes grains. */
	step: z.number().min(-1).max(1).default(0),
	/** How many of them in a row lie alike before that step is taken. */
	run: z.number().int().min(1).max(48).default(1),
	/** How close its lines lie, beside the pattern's own Size: 2 is twice as many. */
	density: z.number().min(0.05).max(6).default(1),
	/** How far strands curl round as they turn back: loops from about 0.4. */
	loop: z.number().min(-1).max(1).default(0),
	/** How far along they all start, in waves. */
	shift: z.number().min(-100).max(100).default(0),
	/** How wide its lines are, beside the pattern's Line width. */
	lineScale: z.number().min(0.2).max(8).default(1),
	/** Its own inks, where they aren't those of what it's in. */
	inks: GuillocheInksSchema,
});

/** One of the rings a rosette is made of, or of the strips side by side in a band. */
export const GuillocheRingSchema = z.object({
	id: ItemIdSchema,
	inner: GuillocheEdgeSchema.prefault({}),
	outer: GuillocheEdgeSchema.prefault({ at: 1 }),
	weaves: z.array(GuillocheWeaveSchema).max(6).refine(hasOwnIds, OWN_IDS).default([]),
	/** How many waves on it goes each time what runs through the pattern comes round, and which way. */
	pace: z.number().int().min(-12).max(12).default(1),
	/** Its own inks, where they aren't those of what it's in. */
	inks: GuillocheInksSchema,
});

/** The rings a part is made of, from the first at the bottom; empty while its design deals them. */
const GuillocheRingsSchema = z
	.array(GuillocheRingSchema)
	.max(12)
	.refine(hasOwnIds, OWN_IDS)
	.default([]);

/** How a part of a guilloche shares its inks out. */
const GuillocheColoringSchema = z.enum(["strands", "rings", "outward", "across"]);

/** What a rosette, a border and a ribbon of a guilloche all go by. */
const guillochePart = {
	id: ItemIdSchema,
	/** How close its lines lie, beside the pattern's own Size: 2 is twice as many. */
	density: z.number().min(0.2).max(4).default(1),
	/** How far its strands curl round as they turn back. */
	loop: z.number().min(0).max(1).default(0),
	/** How wide its lines are, beside the pattern's Line width. */
	lineScale: z.number().min(0.2).max(8).default(1),
	/** How much of its inks it takes, the rest being ground: faint at 0.1. */
	strength: z.number().min(0).max(1).default(1),
	/** Its inks in turn from strand to strand or ring to ring, or run out from its middle or across the picture. */
	coloring: GuillocheColoringSchema.default("strands"),
	inks: GuillocheInksSchema,
	/** Whether the ground covers what's under it. */
	isBacked: z.boolean().default(true),
	rings: GuillocheRingsSchema,
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
};

export const GUILLOCHE_ROSETTES = ["lace", "petals", "star", "bloom", "loops", "wheel"] as const;
export const GUILLOCHE_BANDS = ["braid", "scallops", "chain", "lace", "loops", "grain"] as const;
export const GUILLOCHE_FIELDS = ["silk", "waves", "moire", "net", "grain", "basket"] as const;

/** A rosette of a guilloche. */
export const GuillocheRosetteSchema = z.object({
	...guillochePart,
	design: z.enum(GUILLOCHE_ROSETTES).default("lace"),
	/** Where its middle is, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How wide it is, as a share of the picture's shorter side. */
	size: z.number().min(0.03).max(4).default(0.8),
	/** How wide it is beside how tall: 1 is round. */
	stretch: z.number().min(0.25).max(4).default(1),
	/** In degrees. */
	turn: z.number().min(-360).max(360).default(0),
	petalCount: z.number().int().min(2).max(72).default(12),
	/** How deep the petals are cut, beside its design's own. */
	petalDepth: z.number().min(0).max(2).default(1),
	/** How much of it is left open in the middle, as a share of its width. */
	hole: z.number().min(0).max(0.9).default(0.2),
	/** Whether it lies behind the fields, ribbons and borders, as one that fills the picture does. */
	isBehind: z.boolean().default(false),
});

/** A band woven along a line of its own: round the picture, or through it. */
const guillocheBand = {
	...guillochePart,
	design: z.enum(GUILLOCHE_BANDS).default("braid"),
	/** How wide it is, as a share of the picture's shorter side. */
	width: z.number().min(0.01).max(1).default(0.08),
	/** How long each of its waves is, as a share of its width. */
	waveLength: z.number().min(0.2).max(12).default(1.6),
};

/** A border of a guilloche, all round the picture. */
export const GuillocheBorderSchema = z.object({
	...guillocheBand,
	/** How far in from the edge it lies, as a share of the picture's shorter side. */
	inset: z.number().min(0).max(0.45).default(0.05),
	/** How round its corners are, from square to as round as there's room for. */
	cornerRoundness: z.number().min(0).max(1).default(0.2),
	/** Whether the ground covers the fields and ribbons outside it, up to the picture's edge. */
	clearsOutside: z.boolean().default(false),
});

/** The most places a ribbon of a guilloche runs through. */
export const MOST_RIBBON_PLACES = 12;

/** A ribbon of a guilloche: a band along a line through places of its own. */
export const GuillocheRibbonSchema = z.object({
	...guillocheBand,
	/** The places it runs through, in order, as shares of the way across and down; they may lie outside. */
	points: z
		.array(
			z.object({
				id: ItemIdSchema,
				x: z.number().min(-1).max(2),
				y: z.number().min(-1).max(2),
			}),
		)
		.min(2)
		.max(MOST_RIBBON_PLACES)
		.refine(hasOwnIds, OWN_IDS)
		.default([
			{ id: "p1", x: -0.05, y: 0.7 },
			{ id: "p2", x: 0.35, y: 0.4 },
			{ id: "p3", x: 0.65, y: 0.62 },
			{ id: "p4", x: 1.05, y: 0.3 },
		]),
});

/** One of the fine fields of lines behind the rest. */
export const GuillocheFieldSchema = z.object({
	...guillochePart,
	design: z.enum(GUILLOCHE_FIELDS).default("silk"),
	/** Which way its lines run: 0 is across. */
	angle: z.number().min(-180).max(180).default(0),
	/** How long its waves are, as a share of the picture's shorter side, and how deep beside its design's own. */
	waveLength: z.number().min(0.01).max(4).default(0.8),
	depth: z.number().min(0).max(3).default(1),
});

/** A light that lies across a guilloche. */
export const GuillocheShineSchema = z.object({
	id: ItemIdSchema,
	strength: z.number().min(0).max(1).default(0.6),
	/** How wide it is, as a share of the picture. */
	width: z.number().min(0.05).max(2).default(0.5),
	/** Which way it goes as `flowShift` does, in degrees: 0 to the right, 90 down. */
	angle: z.number().min(-360).max(360).default(30),
	/** Where it lies along that way, as a share of the picture. */
	place: z.number().min(0).max(1).default(0.35),
});

/** The most parts of each sort a guilloche has. */
export const MOST_GUILLOCHE = { fields: 6, ribbons: 16, rosettes: 24, borders: 6 };
/** What only a Guilloche goes by: what it's made of, drawn in this order. */
export const GuillocheSchema = z.object({
	fields: z
		.array(GuillocheFieldSchema)
		.max(MOST_GUILLOCHE.fields)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	ribbons: z
		.array(GuillocheRibbonSchema)
		.max(MOST_GUILLOCHE.ribbons)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	rosettes: z
		.array(GuillocheRosetteSchema)
		.max(MOST_GUILLOCHE.rosettes)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	borders: z
		.array(GuillocheBorderSchema)
		.max(MOST_GUILLOCHE.borders)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/** How much its lines swell where they turn, thinner between. */
	swell: z.number().min(0).max(1).default(0),
	/** How deep every wave and petal in it is, beside what each is set to. */
	relief: z.number().min(0).max(2).default(1),
	/** The lights that lie across it: the lines under one gleam, and it goes over them as `flowShift` does. */
	shines: z
		.array(GuillocheShineSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default([GuillocheShineSchema.parse({ id: "l1", strength: 0 })]),
});

/** Which of the pattern's colors something takes, counted as the panel does: 1 is the background's. */
const colorNumber = (number: number) => z.number().int().min(1).max(64).default(number);
/** The same, or 0 for a shade that goes with what it lies on. */
const colorNumberOrAuto = z.number().int().min(0).max(64).default(0);
/** How often one of a list comes up, beside the others in it. */
const dealtShare = (share: number) => z.number().min(0).max(1).default(share);

/** One sort of leaf on a Botanical plant. */
export const BotanicalLeafSchema = z.object({
	id: ItemIdSchema,
	share: dealtShare(1),
	/** One plain surface, one cut into lobes, fingers from one place, or leaflets in pairs. */
	form: z.enum(["blade", "lobed", "palm", "frond"]).default("blade"),
	/** How long it is, as a share of the pattern's size, and how wide, as a share of that. */
	sizeScale: z.number().min(0.1).max(4).default(1),
	width: z.number().min(0.04).max(1.2).default(0.42),
	/** Where along it it's widest, and how drawn out its tip is: round at 0. */
	belly: z.number().min(0.12).max(0.88).default(0.4),
	tip: z.number().min(0).max(1).default(0.6),
	/** Pairs of lobes or leaflets, or how many fingers; how deep it's cut and how pointed they are. */
	partCount: z.number().int().min(2).max(24).default(5),
	cutDepth: z.number().min(0).max(1).default(0.5),
	sharpness: z.number().min(0).max(1).default(0.4),
	/** How toothed the edge of a plain one is. */
	teeth: z.number().min(0).max(1).default(0),
	/** How far it arches, back from the stem below 0, and how much of an edge folds over. */
	arch: z.number().min(-1).max(1).default(0.3),
	fold: z.number().min(0).max(1).default(0.4),
	colorNumber: colorNumber(2),
	/** Its half in shade, and the back an edge shows where it folds. */
	shadeColorNumber: colorNumberOrAuto,
	backColorNumber: colorNumberOrAuto,
});

/** One ring of a flower's petals. */
export const BotanicalPetalsSchema = z.object({
	id: ItemIdSchema,
	form: z.enum(["round", "pointed", "notched", "frilled", "narrow"]).default("round"),
	petalCount: z.number().int().min(3).max(40).default(5),
	/**
	 * How far out it reaches, as a share of the flower, and how much of its room each petal takes:
	 * past 1 they lie over each other.
	 */
	reach: z.number().min(0.1).max(1.5).default(1),
	width: z.number().min(0.2).max(1.7).default(0.92),
	/** How far it's turned, as a share of the way to the next petal. */
	turn: z.number().min(0).max(1).default(0),
	colorNumber: colorNumber(4),
	/** The second tone at the foot of each petal, and how far out it goes. */
	footColorNumber: colorNumberOrAuto,
	footReach: z.number().min(0).max(1).default(0.5),
});

/** One sort of flower on a Botanical plant. */
export const BotanicalFlowerSchema = z.object({
	id: ItemIdSchema,
	/** How often a stem ends in one. */
	share: dealtShare(0.5),
	/** Open to us, a cup from the side, many small ones up a stem, or a spray of them on spokes. */
	form: z.enum(["open", "cup", "spike", "umbel"]).default("open"),
	sizeScale: z.number().min(0.1).max(4).default(1),
	/** How many are turned away from us, and how far: at 0 every one is full face. */
	tilt: z.number().min(0).max(1).default(0.5),
	/** How far its petals stand up round its heart: 0 lies flat, 1 is a closed cup. */
	cup: z.number().min(0).max(1).default(0.25),
	/** How many of them are still in bud or half open. */
	closedShare: z.number().min(0).max(1).default(0.25),
	/** Its rings of petals, the outermost first. */
	petals: z
		.array(BotanicalPetalsSchema)
		.max(8)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [BotanicalPetalsSchema.parse({ id: "p1" })]),
	/** The heart: how large, as a share of the flower, its color, and the dots round it. */
	heartSize: z.number().min(0).max(0.8).default(0.2),
	heartColorNumber: colorNumber(5),
	stamenCount: z.number().int().min(0).max(40).default(12),
});

/** Berries or buds on a Botanical plant, some to a twig. */
export const BotanicalBerriesSchema = z.object({
	id: ItemIdSchema,
	share: dealtShare(0.3),
	form: z.enum(["berry", "bud", "seed"]).default("berry"),
	sizeScale: z.number().min(0.1).max(4).default(1),
	berryCount: z.number().int().min(1).max(24).default(5),
	colorNumber: colorNumber(5),
});

/** Tendrils on a Botanical plant. */
export const BotanicalTendrilsSchema = z.object({
	id: ItemIdSchema,
	share: dealtShare(0.2),
	sizeScale: z.number().min(0.1).max(4).default(1),
	/** How many times each curls round. */
	turns: z.number().min(0.25).max(4).default(1.4),
	colorNumber: colorNumberOrAuto,
});

/** One of the plants a Botanical pattern is grown from: how it grows, and all that's on it. */
export const BotanicalSpeciesSchema = z.object({
	id: ItemIdSchema,
	/** The plant it started as, which is what it's called; every setting below says what it is now. */
	plantName: z.enum(PLANT_NAMES).nullable().default(null),
	/** How much of the picture it takes, beside the others. */
	share: z.number().min(0).max(3).default(1),
	/** How its leaves sit on a stem. */
	leafOrder: z.enum(["alternate", "opposite", "whorled"]).default("alternate"),
	/** How far apart they sit, as a share of a leaf, and how far they stand out, in degrees. */
	leafSpacing: z.number().min(0.08).max(3).default(0.42),
	leafAngle: z.number().min(5).max(120).default(52),
	/** How far its stems arch, and how thick they are. */
	arch: z.number().min(0).max(1).default(0.5),
	stemThickness: z.number().min(0.1).max(4).default(1),
	stemColorNumber: colorNumber(2),
	leaves: z
		.array(BotanicalLeafSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [BotanicalLeafSchema.parse({ id: "l1" })]),
	flowers: z.array(BotanicalFlowerSchema).max(6).refine(hasOwnIds, OWN_IDS).default([]),
	berries: z.array(BotanicalBerriesSchema).max(6).refine(hasOwnIds, OWN_IDS).default([]),
	tendrils: z.array(BotanicalTendrilsSchema).max(6).refine(hasOwnIds, OWN_IDS).default([]),
});

/** A plant someone put in the picture: its root and its tip, as shares of the way across and down. */
export const BotanicalPlantSchema = z.object({
	id: ItemIdSchema,
	/** Which of the species it is; one that isn't there is the first. */
	speciesId: z.string().max(24).default(""),
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.9),
	tipX: z.number().min(0).max(1).default(0.5),
	tipY: z.number().min(0).max(1).default(0.4),
	/** How far it arches on its way there, and to which side. */
	arch: z.number().min(-1).max(1).default(0.4),
	/** How large its leaves and flowers are, as a share of the rest's. */
	sizeScale: z.number().min(0.2).max(4).default(1),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** Leaves behind the rest, all in one tone near the ground's. */
export const BotanicalShadowSchema = z.object({
	id: ItemIdSchema,
	/** How far its tone is from the ground: 0 shows nothing. */
	strength: z.number().min(0).max(1).default(0.14),
	sizeScale: z.number().min(0.3).max(4).default(1.5),
	fullness: z.number().min(0).max(1).default(0.5),
});

/** The most plants there can be of someone's own. */
export const MOST_PLANTS = 24;
/** The most species. */
export const MOST_SPECIES = 8;

/** What only Botanical goes by: what grows, where it's planted, how full it is and how it's drawn. */
export const BotanicalSchema = z.object({
	species: z
		.array(BotanicalSpeciesSchema)
		.min(1)
		.max(MOST_SPECIES)
		.refine(hasOwnIds, OWN_IDS)
		.default(() =>
			[plantNamed("peony", "s1"), plantNamed("willow", "s2", 1)].map((one) =>
				BotanicalSpeciesSchema.parse(one),
			),
		),
	/** Those planted by hand; the style plants the rest round them. */
	plants: z.array(BotanicalPlantSchema).max(MOST_PLANTS).refine(hasOwnIds, OWN_IDS).default([]),
	/** What lies behind the rest: the fields work the first. */
	shadows: z
		.array(BotanicalShadowSchema)
		.max(4)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [BotanicalShadowSchema.parse({ id: "d1" })]),
	/** How much of the room is grown into, and how far things lie over each other. */
	fullness: z.number().min(0).max(1).default(0.8),
	overlap: z.number().min(0).max(1).default(0.35),
	/** How a leaf is drawn: one color, light and shade, or lines alone. */
	drawing: z.enum(["flat", "shaded", "line"]).default("shaded"),
	/** How many veins and other fine lines there are. */
	detail: z.number().min(0).max(1).default(0.5),
	/** How far a breeze bends the plants as it runs through, and how far they've grown. */
	breeze: z.number().min(0).max(1).default(0.4),
	growth: z.number().min(0).max(1).default(1),
});

/** The solid things that can stand in an Engraving. */
export const ENGRAVING_FORM_KINDS = ["ball", "ring", "shell", "knot", "cloud"] as const;

/** One of the things in an Engraving, lit and shaded where it is. */
export const EngravingFormSchema = z.object({
	id: ItemIdSchema,
	kind: z.enum(ENGRAVING_FORM_KINDS).default("ball"),
	/** Where its middle is, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How large it is, as a share of the picture's shorter side. */
	size: z.number().min(0.04).max(2).default(0.5),
	/** How far it's turned in the page, and how far it's leant back from it. */
	turn: z.number().min(-180).max(180).default(0),
	tilt: z.number().min(-80).max(80).default(20),
	/** How many rings hang in each other, for a ring: from two on it's a chain. */
	links: z.number().int().min(1).max(9).default(1),
	/** How low and long a cloud lies: a heap at 0, a thin bank with a level foot at 1. */
	flatness: z.number().min(0).max(1).default(0),
	/** How much darker it is in itself than white plaster, or below 0 lighter. */
	darkness: z.number().min(-1).max(1).default(0),
	/** Which ink it's cut in: the second color at 0, the last at 1. */
	tone: z.number().min(0).max(1).default(0),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** The most things there can be in one. */
export const MOST_ENGRAVING_FORMS = 16;

/** A light on an Engraving, near enough that everything is lit from its own side. */
export const EngravingLightSchema = z.object({
	id: ItemIdSchema,
	/** Where it hangs over the page, as shares of the way across and down; it can be off it. */
	x: z.number().min(-0.5).max(1.5).default(0.2),
	y: z.number().min(-0.5).max(1.5).default(0.05),
	/** How high over the page, as a share of the shorter side: low, and shadows are long. */
	height: z.number().min(0.05).max(3).default(0.8),
	strength: z.number().min(0).max(2).default(1),
	/** How strongly the sky round it shows its rays, where there's a sky. */
	rayStrength: z.number().min(0).max(1).default(0.6),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** One laying of lines over an Engraving: the first carries the form, the rest cross it in the dark. */
export const EngravingHatchSchema = z.object({
	id: ItemIdSchema,
	/** How it's turned from the way the form runs, in degrees. */
	angle: z.number().min(-90).max(90).default(0),
	/** How far apart its lines are, against the pattern's own size. */
	spacing: z.number().min(0.4).max(4).default(1),
	/** How much of the paper it covers where it's darkest. */
	weight: z.number().min(0).max(0.9).default(0.56),
	/** How dark it has to be before it begins: 0 nearly everywhere, 1 nowhere. */
	startsAt: z.number().min(0).max(1).default(0.08),
	/** Which ink it's printed in, on from its form's own: that one at 0, the last color at 1. */
	tone: z.number().min(0).max(1).default(0),
	/** How far off its place its plate was printed, in shares of the pattern's size. */
	shiftX: z.number().min(-4).max(4).default(0),
	shiftY: z.number().min(-4).max(4).default(0),
	/** Someone added or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** Folds across an Engraving's cloth, or a swell over its sea: several lie over each other. */
export const EngravingFoldSchema = z.object({
	id: ItemIdSchema,
	/** Which way they run: 0 straight down on cloth, and towards the viewer on the sea. */
	angle: z.number().min(-90).max(90).default(12),
	/** How far apart they are, as a share of the picture's shorter side. */
	size: z.number().min(0.03).max(2).default(0.26),
	/** How deep, from flat at 0. */
	depth: z.number().min(0).max(2).default(1),
	/** How far they wander, part and run together, from 0 to 1. */
	wander: z.number().min(0).max(1).default(0.6),
	/** Someone added or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** What only an Engraving goes by: what's in it, the light on it, and how its lines are cut. */
export const EngravingSchema = z.object({
	/** What stands in it: at first four balls, as its first style has. */
	forms: z
		.array(EngravingFormSchema)
		.max(MOST_ENGRAVING_FORMS)
		.refine(hasOwnIds, OWN_IDS)
		.default(() =>
			[
				[0.36, 0.5, 0.62],
				[0.7, 0.62, 0.36],
				[0.82, 0.26, 0.2],
				[0.13, 0.78, 0.16],
			].map(([x, y, size], i) =>
				EngravingFormSchema.parse({ id: `o${i + 1}`, x, y, size, turn: -18, tilt: -20 }),
			),
		),
	lights: z
		.array(EngravingLightSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [EngravingLightSchema.parse({ id: "l1" })]),
	hatches: z
		.array(EngravingHatchSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [
			EngravingHatchSchema.parse({ id: "h1" }),
			EngravingHatchSchema.parse({
				id: "h2",
				angle: 58,
				spacing: 1.1,
				weight: 0.36,
				startsAt: 0.42,
			}),
			EngravingHatchSchema.parse({
				id: "h3",
				angle: -52,
				spacing: 1.2,
				weight: 0.34,
				startsAt: 0.68,
			}),
		]),
	folds: z
		.array(EngravingFoldSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [EngravingFoldSchema.parse({ id: "f1", size: 0.5, depth: 0.25 })]),
	/** How far lines bend over the form they lie on: 0 runs them straight across it. */
	bend: z.number().min(0).max(1.5).default(0.55),
	/** How much ink all of its lines carry together. */
	lineStrength: z.number().min(0.3).max(1.8).default(1),
	contrast: z.number().min(0.3).max(2.5).default(1.1),
	brightness: z.number().min(-1).max(1).default(0),
	/** How dark the shadows are that things throw on each other and on what's under them. */
	shadowStrength: z.number().min(0).max(1).default(0.85),
	/** How heavy the line round each thing is. */
	outlineStrength: z.number().min(0).max(3).default(1),
	/** How far into the light lines break up into flicks and dots before they stop. */
	flicks: z.number().min(0).max(1).default(0.4),
	/** From ruled by a machine at 0 to cut by hand at 1. */
	handStrength: z.number().min(0).max(1).default(0.15),
	/** How far down a sea begins, as a share of the picture. */
	horizon: z.number().min(0).max(1).default(0.42),
});

/** The sounds a Spectrogram can hold. */
export const SPECTROGRAM_SOUNDS = [
	"call",
	"voice",
	"glide",
	"string",
	"beat",
	"hiss",
	"signal",
	"data",
] as const;

/** One sound in a Spectrogram: where it is in time and pitch, and what it's like. */
export const SpectrogramVoiceSchema = z.object({
	id: ItemIdSchema,
	sound: z.enum(SPECTROGRAM_SOUNDS).default("call"),
	/** Where its middle is, as a share of the way across. */
	x: z.number().min(0).max(1).default(0.5),
	/** How far down its lowest line is, or the middle of a noise: low notes are at the bottom. */
	y: z.number().min(0).max(1).default(0.8),
	/** How long it lasts, as a share of the picture's width, all its repeats together. */
	length: z.number().min(0.005).max(1).default(0.3),
	/** The way its pitch goes, and by how many octaves: below 0 the other way up. */
	curve: z.enum(["level", "arch", "slide", "hook", "wave", "song"]).default("arch"),
	bend: z.number().min(-3).max(3).default(0.4),
	/** How far it trembles up and down as it goes, and how many times in a tenth of the picture. */
	wobble: z.number().min(0).max(1).default(0),
	wobblePace: z.number().min(0.2).max(12).default(2),
	/** How many lines it has over each other, itself with them, and how soon the higher ones fade. */
	echoes: z.number().int().min(1).max(60).default(1),
	echoFade: z.number().min(0).max(1).default(0.4),
	/** How much louder some of its lines are than others. */
	resonance: z.number().min(0).max(1).default(0.7),
	/** How much breath there is between its lines, or how dense a noise is. */
	breath: z.number().min(0).max(1).default(0.3),
	/** How far up and down a noise reaches, as a share of the height. */
	reach: z.number().min(0.01).max(2).default(0.4),
	/** How many times it comes, and how much of the time between is silent. */
	repeats: z.number().int().min(1).max(64).default(1),
	repeatGap: z.number().min(0).max(0.95).default(0.4),
	/** How thick its lines are, and how loud it is. */
	thickness: z.number().min(0.3).max(8).default(1),
	strength: z.number().min(0).max(2).default(1),
});

/** The most sounds there can be in one. */
export const MOST_SPECTROGRAM_VOICES = 40;

/** A line that goes over a Spectrogram and lights what it passes, which fades until it's back. */
export const SpectrogramSweepSchema = z.object({
	id: ItemIdSchema,
	/** Where it is, in ways across: at a whole number it's off the picture, which is whole then. */
	at: z.number().min(-100).max(100).default(0),
	/** How much of the picture has faded ahead of it. */
	fade: z.number().min(0).max(1).default(0.45),
	/** How strong the line itself is. */
	strength: z.number().min(0).max(1).default(0.8),
});

/** What only a Spectrogram goes by: the sounds in it, and how loudness is drawn. */
export const SpectrogramSchema = z.object({
	/** The seed puts the sounds in, until somebody takes hold of one: then they're `voices`. */
	dealsVoices: z.boolean().default(true),
	voices: z
		.array(SpectrogramVoiceSchema)
		.max(MOST_SPECTROGRAM_VOICES)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/** How loudness is drawn: cells of a color, lines that swell with it, or dots. */
	drawnAs: z.enum(["cells", "lines", "dots"]).default("cells"),
	/** Time runs straight across with pitch upward, or round a middle with pitch outward. */
	layout: z.enum(["straight", "round"]).default("straight"),
	/** How large a round one is, as a share of the shorter side, and how much of that the middle is. */
	roundSize: z.number().min(0.3).max(2.5).default(0.92),
	holeSize: z.number().min(0).max(0.9).default(0.28),
	/** How many recordings lie over each other, or inside each other in a round one. */
	laneCount: z.number().int().min(1).max(8).default(1),
	/** How much more room low notes have than high ones: 0 none, 1 as much as in music. */
	pitchStretch: z.number().min(0).max(1).default(0),
	/** How many times as long as it's tall a cell is. */
	cellStretch: z.number().min(0.5).max(12).default(1),
	/** How many colors loudness is drawn in, from the quietest to the loudest. */
	colorSteps: z.number().int().min(2).max(24).default(14),
	/** How far apart quiet and loud are, and how much of the quiet shows at all. */
	contrast: z.number().min(0).max(1).default(0.5),
	brightness: z.number().min(-1).max(1).default(0),
	/** How far lines glow, up and down. */
	glowStrength: z.number().min(0).max(3).default(1),
	/** How torn lines and noises are, from smooth at 0. */
	frayStrength: z.number().min(0).max(2).default(1),
	/** How long sounds go on ringing after they end, as a share of the width. */
	tailLength: z.number().min(0).max(0.5).default(0.04),
	/** How much noise there is where nothing sounds. */
	noiseStrength: z.number().min(0).max(1).default(0.15),
	sweeps: z
		.array(SpectrogramSweepSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [SpectrogramSweepSchema.parse({ id: "s1" })]),
});

/** What can be on the screen of Scanlines. */
export const SCANLINES_PICTURES = [
	"sun",
	"moon",
	"ball",
	"ring",
	"globe",
	"cross",
	"polygon",
	"star",
	"heart",
	"letter",
	"spiral",
	"tunnel",
	"boxes",
	"floor",
	"hills",
	"trace",
	"waves",
	"ramp",
	"bars",
	"slashes",
	"stars",
	"clock",
	"grid",
] as const;

/** One picture on a screen: what it is, where, and how it's lit. */
export const ScanlinesPictureSchema = z.object({
	id: ItemIdSchema,
	picture: z.enum(SCANLINES_PICTURES).default("sun"),
	/** Where its middle is, as shares of the screen across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How tall it is, as a share of the screen's shorter side, and how many times as wide as tall. */
	size: z.number().min(0.02).max(4).default(0.6),
	stretch: z.number().min(0.1).max(10).default(1),
	/** How far it's turned, in degrees. */
	angle: z.number().min(-360).max(360).default(0),
	/** How many of what it's made of: a sun's bars, a star's points, boxes, waves. */
	count: z.number().int().min(1).max(40).default(6),
	/** How thick its lines are or how much of it is there, 0.5 as it is by itself. */
	thickness: z.number().min(0).max(1).default(0.5),
	/** How bright it is; below 0 it takes light away from what's behind it. */
	strength: z.number().min(-1).max(1.5).default(1),
	/** How much darker it gets towards its foot, or below 0 towards its top. */
	fade: z.number().min(-1).max(1).default(0),
	/** A color of its own; null lights it in its inks. */
	color: ColorSchema.nullable().default(null),
	/**
	 * Which of the pattern's colors light it, 1 the first after the ground, so it goes along when
	 * they change; none is all of them.
	 */
	inks: z.array(z.number().int().min(1).max(8)).max(8).default([]),
	/** Its light adds to what's behind it, rather than covering that. */
	addsLight: z.boolean().default(false),
	/** Which letter or digit, where it's one. */
	letter: z
		.string()
		.regex(/^[A-Z0-9]$/)
		.default("A"),
	/** The time a clock shows. */
	hour: z.number().int().min(0).max(23).default(12),
	minute: z.number().int().min(0).max(59).default(0),
	/** How many times it turns, or goes by, while the pattern flows once. */
	pace: z.number().int().min(-8).max(8).default(1),
});

/** The most pictures there can be on one screen. */
export const MOST_SCANLINES_PICTURES = 24;

/** The most strokes a cell can have, and the most of each thing that spoils a screen. */
export const MOST_SCANLINES_STROKES = 8;
export const MOST_SCANLINES_BANDS = 8;

/** One of the strokes of light each cell of a screen has. */
export const ScanlinesStrokeSchema = z.object({
	id: ItemIdSchema,
	/** Null takes the pattern's own color in its place. */
	color: ColorSchema.nullable().default(null),
	/** Where in the cell it stands, and how wide it is, as shares of the cell. */
	x: z.number().min(0).max(1).default(0.5),
	width: z.number().min(0.05).max(2).default(0.5),
	/** How much lower than the row it hangs, in rows. */
	drop: z.number().min(-1).max(1).default(0),
	/** How bright it is. */
	strength: z.number().min(0).max(1.5).default(1),
});

/** A band of light that rolls over a screen. */
export const ScanlinesBandSchema = z.object({
	id: ItemIdSchema,
	/** Where its lower edge is, and how tall it is, as shares of the screen's height. */
	y: z.number().min(0).max(1).default(0.5),
	height: z.number().min(0.02).max(1).default(0.3),
	/** How much brighter it is; below 0 it's a band of dark. */
	strength: z.number().min(-1).max(1).default(0.5),
	/** How many times it goes down the screen while the pattern rolls once; below 0 up it. */
	pace: z.number().int().min(-8).max(8).default(1),
	/** Put there or changed by somebody, so a throw leaves it alone. */
	isPlaced: z.boolean().default(false),
});

/** Rows of a screen that went wrong: slid to a side, torn, or a color short. */
export const ScanlinesFaultSchema = z.object({
	id: ItemIdSchema,
	/** Where its middle is, and how tall it is, as shares of the screen's height. */
	y: z.number().min(0).max(1).default(0.5),
	height: z.number().min(0.005).max(1).default(0.12),
	/** How far its rows are slid, as a share of the screen's width. */
	slide: z.number().min(-1).max(1).default(0.08),
	/** How unlike each other its rows are: 0 leans as one, 1 is torn row by row. */
	tear: z.number().min(0).max(1).default(0.5),
	/** Which stroke of a cell its rows lose, 0 for none. */
	lostStroke: z.number().int().min(0).max(8).default(0),
	/** How many times it goes down the screen while the pattern's faults pass once. */
	pace: z.number().int().min(-8).max(8).default(1),
	/** Put there or changed by somebody, so a throw leaves it alone. */
	isPlaced: z.boolean().default(false),
});

/** An earlier picture that hasn't quite left the screen. */
export const ScanlinesGhostSchema = z.object({
	id: ItemIdSchema,
	/** How far from the picture it is, in shares of the screen. */
	x: z.number().min(-1).max(1).default(0.03),
	y: z.number().min(-1).max(1).default(0),
	/** How long ago it was, as a share of a turn of what flows. */
	lag: z.number().min(0).max(1).default(0.03),
	strength: z.number().min(0).max(1).default(0.35),
	/** Put there or changed by somebody, so a throw leaves it alone. */
	isPlaced: z.boolean().default(false),
});

/** What only Scanlines goes by: what's on the screen, and the strokes of light it's drawn with. */
export const ScanlinesSchema = z.object({
	/** The seed puts the pictures on, until somebody takes hold of one: then they're `pictures`. */
	dealsPictures: z.boolean().default(true),
	pictures: z
		.array(ScanlinesPictureSchema)
		.max(MOST_SCANLINES_PICTURES)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/** The strokes of a cell stand beside each other, one color each, or one hangs out under another. */
	strokeLayout: z.enum(["beside", "over"]).default("beside"),
	/** The strokes of a cell; with none, one of each of the pattern's colors. */
	strokes: z
		.array(ScanlinesStrokeSchema)
		.max(MOST_SCANLINES_STROKES)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/** How wide a cell is, as a share of a row's height. */
	cellWidth: z.number().min(0.12).max(1.5).default(0.3),
	/** How much lower every other cell sits, 1 for half a row. */
	stagger: z.number().min(0).max(1).default(0),
	/** How much lower each color of a cell sits than the last, in rows. */
	fringeDrop: z.number().min(0).max(0.6).default(0.2),
	/** How wide and how long strokes are, 1 as they are by themselves. */
	strokeWidth: z.number().min(0.3).max(2).default(1),
	strokeLength: z.number().min(0.3).max(1.6).default(1),
	/** How much smaller a dim stroke is than a bright one. */
	swell: z.number().min(0).max(1).default(0.55),
	/** How dark the ends of a stroke are, and how pale the middle of a bright one. */
	tipFade: z.number().min(0).max(1).default(0.7),
	heat: z.number().min(0).max(1).default(0.5),
	/** How far bright strokes light the glass round them. */
	halo: z.number().min(0).max(1).default(0.3),
	/** How much the whole screen glows by itself. */
	screenGlow: z.number().min(0).max(1).default(0.08),
	brightness: z.number().min(-1).max(1).default(0),
	contrast: z.number().min(0).max(1).default(0.5),
	/** How wide a pixel of the picture is, in cells: 0 as fine as the cells are. */
	pixelWidth: z.number().min(0).max(12).default(0),
	/** How much of the shading is broken into dots, for a picture with pixels of its own. */
	ditherStrength: z.number().min(0).max(1).default(0),
	/** How soft an edge is, in cells. */
	softness: z.number().min(0).max(6).default(1.2),
	/** How many steps of brightness strokes come in. */
	lightSteps: z.number().int().min(2).max(16).default(8),
	/** How round the glass is, and how dark towards its edges. */
	bulge: z.number().min(0).max(1).default(0),
	edgeFade: z.number().min(0).max(1).default(0.15),
	noiseStrength: z.number().min(0).max(1).default(0),
	flickerStrength: z.number().min(0).max(1).default(0),
	bands: z
		.array(ScanlinesBandSchema)
		.max(MOST_SCANLINES_BANDS)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	faults: z
		.array(ScanlinesFaultSchema)
		.max(MOST_SCANLINES_BANDS)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	ghosts: z
		.array(ScanlinesGhostSchema)
		.max(MOST_SCANLINES_BANDS)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/** How far the bands have rolled, the faults passed and the static flickered, in whole turns. */
	rollShift: z.number().min(-100).max(100).default(0),
	faultShift: z.number().min(-100).max(100).default(0),
	flickerShift: z.number().min(-100).max(100).default(0),
});

/** What only Growth goes by: its beds, each of which grows one way, and the rods in them. */
/** What Split color can draw: flat, solid with sides, or round and see-through. */
export const SPLIT_FIGURES = [
	"ring",
	"knot",
	"ball",
	"shell",
	"spring",
	"vase",
	"goblet",
	"pawn",
	"cloth",
	"cube",
	"gem",
	"crystal",
	"column",
	"pyramid",
	"disc",
	"donut",
	"crescent",
	"heart",
	"star",
	"flower",
	"drop",
	"arch",
	"person",
	"letter",
] as const;

/** One figure of a Split color: what it is, where, and how it's turned. */
export const SplitFigureSchema = z.object({
	id: ItemIdSchema,
	figure: z.enum(SPLIT_FIGURES).default("ring"),
	/** Where its middle is, as shares of the picture across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How tall it is, as a share of the picture's shorter side. */
	size: z.number().min(0.02).max(4).default(0.9),
	/** How it's turned, in degrees: about its upright middle, towards us, and in the picture. */
	turn: z.number().min(-360).max(360).default(0),
	tilt: z.number().min(-180).max(180).default(0),
	angle: z.number().min(-360).max(360).default(0),
	/** How far apart its lines are, next to the pattern's own. */
	lineScale: z.number().min(0.2).max(12).default(1),
	/** Which letter or digit, where it's one. */
	letter: z
		.string()
		.regex(/^[A-Z0-9]$/)
		.default("A"),
	/** How many times it turns round while the pattern flows once. */
	pace: z.number().int().min(-8).max(8).default(1),
});

/** The most figures there can be in one Split color. */
export const MOST_SPLIT_FIGURES = 16;

/** What each copy of a row of light is shaped as. */
export const LIGHT_SHAPES = [
	"bar",
	"petal",
	"circle",
	"hoop",
	"arch",
	"block",
	"diamond",
	"triangle",
	"drop",
	"wave",
] as const;

/** How the copies of a row are laid out. */
export const LIGHT_LAYOUTS = ["side", "fan", "bloom", "nested", "wave", "spiral"] as const;

export const MOST_LIGHT_ROWS = 12;

/** A row of light: one shape many times over, each a step further on, their colors adding up. */
export const LightRowSchema = z.object({
	id: ItemIdSchema,
	layout: z.enum(LIGHT_LAYOUTS).default("side"),
	shape: z.enum(LIGHT_SHAPES).default("bar"),
	/** Its middle, or what a fan and a bloom are round, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How long and how wide each copy is, as shares of the picture's shorter side. */
	length: z.number().min(0.02).max(4).default(0.8),
	width: z.number().min(0.01).max(4).default(0.16),
	/** How far the row goes: side by side, in shorter sides; round, in half turns. */
	spread: z.number().min(0).max(8).default(1),
	/** How far from the middle of a fan or a bloom its copies begin, in shorter sides. */
	inset: z.number().min(0).max(2).default(0.1),
	angle: z.number().min(-360).max(360).default(0),
	/** How many copies it has, next to the pattern's own count. */
	countScale: z.number().min(0.1).max(4).default(1),
	strength: z.number().min(0).max(2).default(1),
	/** How far along the colors it begins, in whole turns of them. */
	colorShift: z.number().min(-4).max(4).default(0),
	/** How many times its colors go round while Flow goes once, below 0 the other way. */
	pace: z.number().int().min(-8).max(8).default(1),
});

export const MOST_GLASS_PIECES = 24;

export const GLASS_SHAPES = [
	"bubble",
	"triangle",
	"square",
	"star",
	"flower",
	"heart",
	"drop",
	"blob",
] as const;

/** A piece of glass: dark inside, lit along its rim. */
export const GlassLightSchema = z.object({
	id: ItemIdSchema,
	/** Its outline, or the pattern's own. */
	shape: z.enum(["auto", ...GLASS_SHAPES]).default("auto"),
	x: z.number().min(-3).max(4).default(0.5),
	y: z.number().min(-3).max(4).default(0.5),
	/** How large it is across, as a share of the picture's shorter side. */
	size: z.number().min(0.01).max(8).default(0.5),
	strength: z.number().min(0).max(3).default(1),
	/** How far in from its rim the light reaches, and how much its film glows, next to the pattern's own. */
	rim: z.number().min(0.1).max(4).default(1),
	film: z.number().min(0).max(1).default(0),
	/** How far it's turned, in degrees, next to the pattern's own turn. */
	turn: z.number().min(-360).max(360).default(0),
	/** Which way its light comes from, next to the pattern's own angle. */
	angle: z.number().min(-360).max(360).default(0),
	/** How far along the colors it begins. */
	colorShift: z.number().min(-2).max(2).default(0),
	/** How many times its light goes round while Flow goes once, below 0 the other way. */
	pace: z.number().int().min(-8).max(8).default(1),
});

/** What Turing grows. */
export const CORAL_STYLES = [
	"coral",
	"brain",
	"colony",
	"snowflake",
	"polyps",
	"ages",
	"ring",
	"heart",
	"reef",
	"ripples",
	"frame",
	"beads",
	"small",
] as const;
export type TCoralStyle = (typeof CORAL_STYLES)[number];

export const CORAL_STARTS = [
	"auto",
	"circle",
	"ring",
	"square",
	"triangle",
	"star",
	"heart",
	"bar",
] as const;
export const CORAL_GROWS = ["auto", "everywhere", "tips", "outside", "patches", "along"] as const;
export const CORAL_DRAWN = ["filled", "lines", "dots"] as const;
export const CORAL_COLORINGS = ["auto", "across", "outward", "each", "one"] as const;
export const CORAL_PIECES = [
	"circle",
	"ring",
	"square",
	"triangle",
	"star",
	"heart",
	"bar",
	"stone",
] as const;
export const MOST_CORAL_PIECES = 16;

/** A coral put on the picture, or a stone that corals grow round. */
export const CoralPieceSchema = z.object({
	id: z.string(),
	kind: z.enum(CORAL_PIECES).default("circle").catch("circle"),
	/** Where its middle is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How wide it is as it starts, as a share of the picture's shorter side. */
	size: z.number().min(0.01).max(3).default(0.16),
	turn: z.number().min(-360).max(360).default(0),
});

/** The settings of Coral. */
export const CoralSchema = z.object({
	/** How far through its life it is. */
	grown: z.number().min(0).max(1).default(1),
	/** How much there will be of it in the end, next to what there's room for. */
	reach: z.number().min(0.02).max(1.5).default(0.55),
	startsFrom: z.enum(CORAL_STARTS).default("auto").catch("auto"),
	startSize: z.number().min(0.05).max(4).default(1),
	growsAt: z.enum(CORAL_GROWS).default("auto").catch("auto"),
	/** How close together its folds are let, from open branches to a tangle. */
	crowding: z.number().min(0).max(1).default(0.5),
	/** How much more it grows there than anywhere else. */
	growthBias: z.number().min(0).max(1).default(0.8),
	stiffness: z.number().min(0).max(1).default(0.4),
	/** How square its folds are, how far they swirl, and what carries it along. */
	boxiness: z.number().min(0).max(1).default(0),
	twist: z.number().min(-1).max(1).default(0),
	current: z.number().min(0).max(1).default(0),
	currentSize: z.number().min(0.05).max(4).default(1),
	/** How many times it repeats itself round its middle; at 1 it doesn't. */
	symmetry: z.number().int().min(1).max(16).default(1),
	/** How far it keeps from the picture's sides, as a share of the shorter one; below 0 it goes past them. */
	inset: z.number().min(-0.5).max(0.45).default(0.05),
	drawnAs: z.enum(CORAL_DRAWN).default("filled").catch("filled"),
	coloring: z.enum(CORAL_COLORINGS).default("auto").catch("auto"),
	/** How fat its folds are, from thin threads to nearly touching. */
	fatness: z.number().min(-1).max(1).default(0),
	/** How many ages of it lie on each other; 0 leaves it to the style. */
	layerCount: z.number().int().min(0).max(9).default(0),
	layerGap: z.number().min(0.02).max(0.6).default(0.14),
	/** Hairs along its outline: how long, next to a fold's width, and how close. */
	bristleLength: z.number().min(0).max(3).default(0),
	bristleSpacing: z.number().min(1).max(12).default(2),
	bristleWidth: z.number().min(0.02).max(1).default(0.12),
	relief: z.number().min(0).max(1).default(0),
	/** Waves that go through it, and a slow sway. */
	ripple: z.number().min(0).max(1).default(0.35),
	rippleLength: z.number().min(0.05).max(4).default(0.7),
	sway: z.number().min(0).max(3).default(0.35),
	mirror: z.enum(["none", "sides", "ends", "four"]).default("none").catch("none"),
	/** What's been put in place by hand. */
	pieces: z.array(CoralPieceSchema).max(MOST_CORAL_PIECES).default([]),
});
export type TCoral = z.output<typeof CoralSchema>;
export type TCoralPiece = z.output<typeof CoralPieceSchema>;

/** The trades a map is drawn for, each with its own inks, signs and lettering. */
export const MAP_STYLES = [
	"hiking",
	"military",
	"flight",
	"sea",
	"orienteering",
	"atlas",
	"geology",
	"ski",
	"oldWorld",
	"weather",
	"survey",
	"relief",
	"cutPaper",
	"laserScan",
	"recon",
	"moon",
] as const;
export type TMapStyle = (typeof MAP_STYLES)[number];

export const MAP_LANDS = [
	"auto",
	"hills",
	"mountains",
	"plains",
	"canyon",
	"coast",
	"islands",
	"island",
	"volcano",
	"craters",
] as const;
export type TMapLand = (typeof MAP_LANDS)[number];

export const MAP_LETTERINGS = ["auto", "plain", "serif", "italic", "typewriter"] as const;

export const MAP_PIECES = [
	"hill",
	"volcano",
	"crater",
	"town",
	"airfield",
	"flag",
	"cross",
	"target",
	"zone",
	"compass",
] as const;
export const MOST_MAP_PIECES = 24;

/** Something put on a map: a hill that shapes its land, or a town, a sign or an area on it. */
export const MapPieceSchema = z.object({
	id: z.string(),
	kind: z.enum(MAP_PIECES).default("hill").catch("hill"),
	/** Where it is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How wide it is, as a share of the picture's shorter side. */
	size: z.number().min(0.01).max(3).default(0.4),
	/** How high a hill is, and below 0 how deep a hollow. */
	height: z.number().min(-1).max(2).default(0.6),
});

/**
 * How much there is of a part of a map: 1 is what its style has, 0 none, and 2 all it can hold.
 */
const MapShareSchema = z.number().min(0).max(2).default(1);

/** The settings of Map. */
export const MapSchema = z.object({
	land: z.enum(MAP_LANDS).default("auto").catch("auto"),
	/** How much rain has cut the land down, and how rough it was before. */
	rain: z.number().min(0).max(1).default(0.6),
	roughness: z.number().min(0).max(1).default(0.5),
	/** How high the water stands, as a share of the highest top; below 0 it draws back from its shores. */
	seaLevel: z.number().min(-0.4).max(1).default(0),
	/** How far the land is stepped in shelves, and stirred round its middle. */
	terraces: z.number().min(0).max(1).default(0),
	swirl: z.number().min(-1).max(1).default(0),
	/** How far the land rises off the paper. */
	lift: z.number().min(0).max(1).default(0),
	shading: MapShareSchema,
	heightColors: MapShareSchema,
	woods: MapShareSchema,
	rivers: MapShareSchema,
	towns: MapShareSchema,
	roads: MapShareSchema,
	railways: MapShareSchema,
	/** The signs a style strews over its map, and what it prints on top. */
	symbols: MapShareSchema,
	overprint: MapShareSchema,
	names: MapShareSchema,
	letterSize: z.number().min(0.4).max(4).default(1),
	lettering: z.enum(MAP_LETTERINGS).default("auto").catch("auto"),
	grid: MapShareSchema,
	/** How far its lines are apart, next to what the style has. */
	gridSpacing: z.number().min(0.25).max(4).default(1),
	/** A border with degrees along it, a title and a scale. */
	hasFrame: z.boolean().default(false),
	/** How many heavy contour lines' worth the lines climb as it flows once. */
	climb: z.int().min(0).max(4).default(0),
	/** How many travel over it as it flows. */
	travelers: MapShareSchema,
	clouds: z.number().min(0).max(1).default(0),
	/** The marks of a map that's been used: folds, and inks printed out of place. */
	folds: z.number().min(0).max(1).default(0),
	misprint: z.number().min(0).max(1).default(0),
	mirror: z.enum(["none", "sides", "ends", "four"]).default("none").catch("none"),
	/** What's been put in place by hand. */
	pieces: z.array(MapPieceSchema).max(MOST_MAP_PIECES).default([]),
});
export type TMap = z.output<typeof MapSchema>;
export type TMapPiece = z.output<typeof MapPieceSchema>;

export const CIRCUIT_STYLES = [
	"board",
	"processor",
	"round",
	"modules",
	"traces",
	"bus",
	"ribbon",
	"vortex",
	"windings",
	"streets",
	"honey",
	"calm",
] as const;
export type TCircuitStyle = (typeof CIRCUIT_STYLES)[number];

export const CIRCUIT_CORNERS = ["auto", "eighths", "square", "hex"] as const;
export const CIRCUIT_TRACES = ["solid", "hollow", "dashed", "dotted"] as const;
export const CIRCUIT_COLORINGS = ["one", "bundles", "across", "lengths"] as const;
export const CIRCUIT_PADS = ["rings", "dots", "squares"] as const;
export const CIRCUIT_PARTS = ["chip", "round", "strip", "hole", "bare"] as const;
export const MOST_CIRCUIT_PARTS = 24;

/** Something on a Circuit board that traces go round. */
export const CircuitPartSchema = z.object({
	id: z.string(),
	kind: z.enum(CIRCUIT_PARTS).default("chip").catch("chip"),
	/** Where its middle is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How tall it is, as a share of the picture's shorter side, and how much wider than that. */
	size: z.number().min(0.01).max(3).default(0.3),
	stretch: z.number().min(0.1).max(10).default(1.3),
});

/** The settings of Circuit board. */
export const CircuitBoardSchema = z.object({
	/** How much of the board has traces on it. */
	fullness: z.number().min(0).max(1).default(0.6),
	/** How long traces are, in places. */
	traceLength: z.number().min(2).max(300).default(26),
	straightness: z.number().min(0).max(1).default(0.6),
	/** How closely traces keep to those beside them. */
	togetherness: z.number().min(0).max(1).default(0.6),
	/** How often a trace runs back and forth on its way. */
	windings: z.number().min(0).max(1).default(0),
	corners: z.enum(CIRCUIT_CORNERS).default("auto").catch("auto"),
	cornerRounding: z.number().min(0).max(1).default(0),
	/** How wide a trace is, as a share of the way to the next, and how unlike they are. */
	traceWidth: z.number().min(0.04).max(1).default(0.26),
	widthVariation: z.number().min(0).max(1).default(0.15),
	traceStyle: z.enum(CIRCUIT_TRACES).default("solid").catch("solid"),
	traceColoring: z.enum(CIRCUIT_COLORINGS).default("one").catch("one"),
	/** How many traces are of the accent. */
	accentShare: z.number().min(0).max(1).default(0.12),
	pads: z.enum(CIRCUIT_PADS).default("rings").catch("rings"),
	padSize: z.number().min(0).max(2).default(0.72),
	/** How large the chips are, how unlike in size, and how much is drawn on them. */
	chipSize: z.number().min(0.1).max(4).default(1),
	chipDetail: z.number().min(0).max(1).default(0.6),
	/** How many traces have a small part on them, and how many free places a hole. */
	partShare: z.number().min(0).max(1).default(0.12),
	viaShare: z.number().min(0).max(1).default(0),
	/** How far traces have been drawn. */
	drawn: z.number().min(0).max(1).default(1),
	/** How many traces light runs along, how long each light is, and how it glows. */
	lightShare: z.number().min(0).max(1).default(0.3),
	lightLength: z.number().min(0.2).max(60).default(5),
	lightRounds: z.number().int().min(1).max(8).default(1),
	glow: z.number().min(0).max(3).default(0.8),
	/** How high traces stand over the board, by the shadow under them. */
	relief: z.number().min(0).max(1).default(0),
	/** How far the whole board is melted out of shape, and how far it swells in the middle. */
	melt: z.number().min(0).max(1).default(0),
	bulge: z.number().min(-1).max(1).default(0),
	mirror: z.enum(["none", "sides", "ends", "four"]).default("none").catch("none"),
	/** What's been put in place by hand. */
	parts: z.array(CircuitPartSchema).max(MOST_CIRCUIT_PARTS).default([]),
});
export type TCircuitBoard = z.output<typeof CircuitBoardSchema>;
export type TCircuitPart = z.output<typeof CircuitPartSchema>;

export const TURING_STYLES = [
	"maze",
	"spots",
	"holes",
	"stripes",
	"fingerprint",
	"rosettes",
	"circuit",
	"honey",
	"rings",
	"fade",
	"ridges",
	"scales",
] as const;
export type TTuringStyle = (typeof TURING_STYLES)[number];

export const TURING_COURSES = ["auto", "none", "straight", "waves", "print", "rings"] as const;
export const TURING_TURNS = ["auto", "free", "square", "hex", "octagon"] as const;
export const TURING_STARTS = ["noise", "middle", "rows", "grid", "star"] as const;
export const TURING_DRAWN = ["filled", "lines", "dots"] as const;
export const TURING_COLORINGS = ["across", "islands", "layers", "patches"] as const;
export const TURING_PLACES = ["ink", "bare", "coarse", "fine", "whorl"] as const;
export const MOST_TURING_PLACES = 24;

/** Somewhere the pattern is made to grow otherwise. */
export const TuringPlaceSchema = z.object({
	id: z.string(),
	kind: z.enum(TURING_PLACES).default("ink").catch("ink"),
	/** Where it is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How far it reaches, as a share of the picture's shorter side. */
	size: z.number().min(0.01).max(4).default(0.5),
	strength: z.number().min(0).max(2).default(1),
});

/** The settings of Turing: what spots, stripes and mazes grow from. */
export const TuringSchema = z.object({
	/** How much of the picture is inked. */
	ink: z.number().min(0.04).max(0.96).default(0.5),
	/** How far ink runs out past where it grew; below 0 it dries in. */
	bleed: z.number().min(-1).max(1).default(0),
	/** How much more there is towards one end of the picture; below 0, less. */
	inkDrift: z.number().min(-1).max(1).default(0),
	/** How much larger everything is towards that end. */
	sizeDrift: z.number().min(-1).max(1).default(0),
	/** How long it has grown, from blots to all settled. */
	age: z.number().min(0).max(1).default(1),
	course: z.enum(TURING_COURSES).default("auto").catch("auto"),
	/** How strongly ridges run that way. */
	courseStrength: z.number().min(0).max(2).default(1),
	/** How far that way wanders. */
	wander: z.number().min(0).max(2).default(0.4),
	turns: z.enum(TURING_TURNS).default("auto").catch("auto"),
	startsFrom: z.enum(TURING_STARTS).default("noise").catch("noise"),
	drawnAs: z.enum(TURING_DRAWN).default("filled").catch("filled"),
	inkColoring: z.enum(TURING_COLORINGS).default("across").catch("across"),
	/** How many layers each ridge has, one inside the other; 0 leaves it to the style. */
	layerCount: z.number().int().min(0).max(9).default(0),
	/** How much of each middle is left empty. */
	hollow: z.number().min(0).max(1).default(0),
	/** How far ridges are broken up. */
	wear: z.number().min(0).max(1).default(0),
	/** How much ridges swell and thin as waves go through them, and how long those are. */
	swell: z.number().min(0).max(1).default(0.15),
	swellLength: z.number().min(0.05).max(5).default(1),
	/** How far everything is swayed. */
	sway: z.number().min(0).max(3).default(0.2),
	mirror: z.enum(["none", "sides", "ends", "four"]).default("none").catch("none"),
	/** How far apart dots are, next to a ridge's own width. */
	dotGap: z.number().min(0.2).max(2).default(0.5),
	/** Places that grow otherwise. */
	places: z.array(TuringPlaceSchema).max(MOST_TURING_PLACES).default([]),
});
export type TTuring = z.output<typeof TuringSchema>;
export type TTuringPlace = z.output<typeof TuringPlaceSchema>;

/** What only Glass lights goes by. */
export const GlassLightsSchema = z.object({
	/** Whether the seed places the pieces, by the pattern's style; else they're `pieces`. */
	dealsPieces: z.boolean().default(true),
	pieces: z.array(GlassLightSchema).max(MOST_GLASS_PIECES).default([]),
	/** The outline of every piece without one of its own; mixed, the seed gives each another. */
	shape: z.enum([...GLASS_SHAPES, "mixed"]).default("bubble"),
	/** How far each is turned, in degrees. */
	turn: z.number().min(-180).max(180).default(0),
	scale: z.number().min(0.1).max(4).default(1),
	brightness: z.number().min(0).max(4).default(1),
	/** How far in the light of a rim reaches, as a share of the piece's radius. */
	rimWidth: z.number().min(0.04).max(1).default(0.45),
	/** How much of the rim is lit. */
	litShare: z.number().min(0.05).max(1).default(0.45),
	/** How far each color lies from the last, across the rim, and how often they change along it. */
	split: z.number().min(0).max(1).default(0.35),
	filmBands: z.number().min(0).max(8).default(1.5),
	/** How much the film itself glows, across the whole piece. */
	film: z.number().min(0).max(1).default(0.12),
	/** The rims seen again inside: how many, how bright, and how far off to one side. */
	echoCount: z.number().int().min(0).max(8).default(2),
	echoStrength: z.number().min(0).max(1).default(0.55),
	lopsided: z.number().min(-1).max(1).default(0.45),
	/** The light that gets out: a glow round each rim, sparks along it, and clouds behind. */
	glow: z.number().min(0).max(1).default(0.35),
	sparkAmount: z.number().min(0).max(1).default(0.25),
	hazeStrength: z.number().min(0).max(1).default(0.2),
	mixing: z.enum(["auto", "light", "ink"]).default("auto"),
	/** Bent out of round: how flat, how many corners and how sharp, how many swells and how deep. */
	squash: z.number().min(-0.8).max(0.8).default(0),
	cornerCount: z.number().int().min(3).max(9).default(3),
	angularity: z.number().min(0).max(1).default(0),
	wobbleCount: z.number().int().min(2).max(16).default(5),
	wobbleDepth: z.number().min(0).max(0.5).default(0),
	/** How far the light has turned at a rim's inner side, in degrees. */
	swirl: z.number().min(-720).max(720).default(0),
	/** Fainter copies of each trailing off behind it, and how far apart. */
	trailCount: z.number().int().min(0).max(8).default(0),
	trailStep: z.number().min(0).max(2).default(0.3),
	/** How far they float about as they flow. */
	drift: z.number().min(0).max(1).default(0.25),
	grainStrength: z.number().min(0).max(1).default(0.2),
	grainSize: z.number().min(0.5).max(8).default(1.1),
});

/** What an ASCII picture can be of (`patternAsciiScenes.ts`). */
export const ASCII_SCENES = [
	"planet",
	"fire",
	"rain",
	"donut",
	"links",
	"cube",
	"gem",
	"sea",
	"tunnel",
	"clouds",
	"galaxy",
	"lava",
	"mountains",
	"heart",
	"eye",
	"ripples",
	"head",
] as const;

export const MOST_ASCII_SCENES = 12;

/** One of the scenes of an ASCII picture. */
export const AsciiSceneSchema = z.object({
	id: ItemIdSchema,
	scene: z.enum(ASCII_SCENES).default("planet"),
	/** Where its middle is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How large it is, 1 filling the picture's shorter side. */
	size: z.number().min(0.05).max(8).default(1),
	/** How bright, next to the others. */
	strength: z.number().min(0).max(3).default(1),
	angle: z.number().min(-360).max(360).default(0),
	/** How many times it goes round its loop while Flow goes once, below 0 the other way. */
	pace: z.number().int().min(-8).max(8).default(1),
});

/** What a card of Readouts can show, each an instrument drawn from numbers of its own. */
export const READOUT_INSTRUMENTS = [
	"field",
	"trace",
	"sweep",
	"merge",
	"lattice",
	"punch",
	"strata",
	"aperture",
	"orbits",
	"spectrum",
	"globe",
	"figure",
	"drum",
	"phases",
	"sky",
	"seedhead",
	"lens",
	"pendulum",
	"dial",
	"wake",
	"coil",
	"cube",
	"gauges",
	"relief",
] as const;

/** The most cards one Readouts can have. */
export const MOST_READOUT_CARDS = 48;

/** A card of Readouts: where it is, and what it shows. */
export const ReadoutCardSchema = z.object({
	id: ItemIdSchema,
	instrument: z.enum(READOUT_INSTRUMENTS).default("trace"),
	/** Where its middle is and how large it is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	width: z.number().min(0.03).max(2).default(0.5),
	height: z.number().min(0.03).max(2).default(0.5),
	/** Its ground: the picture's paper, its ink turned round, or its own accent. */
	ground: z.enum(["paper", "ink", "accent"]).default("paper"),
	/** Which reading of its instrument it has. */
	reading: z.number().int().min(0).max(999).default(0),
	/** Which accent it takes, counted from the first one. */
	colorShift: z.number().int().min(0).max(5).default(0),
	/** How many times it goes round its loop while Flow goes once, below 0 the other way. */
	pace: z.number().int().min(-8).max(8).default(1),
});

/** What only Readouts goes by. */
export const ReadoutsSchema = z.object({
	/** Whether the pattern's style and seed lay the cards out; else they're `cards`. */
	dealsCards: z.boolean().default(true),
	cards: z.array(ReadoutCardSchema).max(MOST_READOUT_CARDS).default([]),
	/** What every card shows, or a mix of them all. */
	instrument: z.enum(["mixed", ...READOUT_INSTRUMENTS]).default("mixed"),
	frame: z.enum(["corners", "line", "both", "ruler", "crosses", "none"]).default("corners"),
	/** The room round every card, and inside its frame, as shares of the picture's shorter side. */
	gap: z.number().min(0).max(0.2).default(0.03),
	padding: z.number().min(0).max(0.2).default(0.03),
	/** How much of the words and readings is there: none, only names, or all. */
	captions: z.number().min(0).max(1).default(1),
	textSize: z.number().min(0.4).max(4).default(1),
	/** How large each card's number is. */
	numberSize: z.number().min(0).max(1).default(0),
	/** How thick lines are. */
	lineWeight: z.number().min(0.2).max(8).default(1),
	/** How fine an instrument is drawn: how many needles, rings, bars. */
	detail: z.number().min(0).max(1).default(0.5),
	/** How large an instrument is in its room: past 1 it's cut off by the frame. */
	zoom: z.number().min(0.2).max(4).default(1),
	/** How much of each drawing takes the accent. */
	accentShare: z.number().min(0).max(1).default(0.25),
	/** How many cards have a ground of another color. */
	mixedGrounds: z.number().min(0).max(1).default(0),
	/** Graph paper under the instruments. */
	gridStrength: z.number().min(0).max(1).default(0),
	/** Earlier readings left behind, fainter each, and how much of a loop lies between them. */
	echoCount: z.number().int().min(0).max(12).default(0),
	echoStep: z.number().min(0.002).max(0.25).default(0.02),
	/** Another instrument drawn faintly over each. */
	overlap: z.number().min(0).max(1).default(0),
	/** How unsteady the hand is, and how coarse the steps every line is drawn in. */
	wobble: z.number().min(0).max(1).default(0),
	stepped: z.number().min(0).max(1).default(0),
	/** How far instruments are wound round their middle, and how far they swell there. */
	twist: z.number().min(-2).max(2).default(0),
	bulge: z.number().min(-1).max(1).default(0),
	glowStrength: z.number().min(0).max(2).default(0),
});

/** What Figures can draw. */
export const FIGURES = [
	"rosette",
	"rings",
	"nested",
	"blocks",
	"dots",
	"pleats",
	"orb",
	"knot",
	"whorl",
	"burst",
	"stack",
	"slats",
	"moire",
	"emblem",
] as const;

/** The words Figures sets large: no others, so that a link never holds what someone typed. */
export const FIGURE_WORDS = [
	"CORONA",
	"BLOOM",
	"AUREOLE",
	"WREATH",
	"TIDE",
	"ECHO",
	"DRIFT",
	"BASALT",
	"DEPTH",
	"SHAFT",
	"INWARD",
	"VAULT",
	"CITADEL",
	"QUARRY",
	"MASS",
	"TERRACE",
	"GRAIN",
	"CHORUS",
	"SWARM",
	"TEMPO",
	"CREASE",
	"FAN",
	"PLISSE",
	"LOUVER",
	"ECLIPSE",
	"NOON",
	"GLOBE",
	"DUSK",
	"TETHER",
	"KNOT",
	"LOOP",
	"BOND",
	"VORTEX",
	"MAELSTROM",
	"NAUTILUS",
	"TURBINE",
	"NOVA",
	"SIGNAL",
	"FLARE",
	"ZENITH",
	"TOTEM",
	"COLUMN",
	"SPINDLE",
	"TOWER",
	"ORBIT",
	"CAROUSEL",
	"GYRE",
	"HOOP",
	"BEAT",
	"TREMOLO",
	"SHIMMER",
	"PHASE",
	"SEAL",
	"EMBLEM",
	"MOSAIC",
	"CREST",
] as const;

export const MOST_FIGURE_CARDS = 36;

/** One card of Figures: a figure alone in a room, and its word. */
export const FigureCardSchema = z.object({
	id: ItemIdSchema,
	figure: z.enum(FIGURES).default("rosette"),
	/** Where its middle is and how large it is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	width: z.number().min(0.03).max(2).default(0.5),
	height: z.number().min(0.03).max(2).default(0.5),
	/** Its ground: the picture's paper, its ink turned round, or its own accent. */
	ground: z.enum(["paper", "ink", "accent"]).default("paper"),
	/** Which throw of its figure it has. */
	reading: z.number().int().min(0).max(999).default(0),
	word: z.enum(["auto", "none", ...FIGURE_WORDS]).default("auto"),
	/** Which accent it takes, counted from the first one. */
	colorShift: z.number().int().min(0).max(5).default(0),
	/** How far its figure is turned, and how large it is next to the others. */
	turn: z.number().min(-360).max(360).default(0),
	size: z.number().min(0.1).max(4).default(1),
	/** How many times it goes round its loop while Flow goes once, below 0 the other way. */
	pace: z.number().int().min(-8).max(8).default(1),
});

/** What only Figures goes by. */
export const FiguresSchema = z.object({
	/** Whether the pattern's style, layout and seed deal the cards; else they're `cards`. */
	dealsCards: z.boolean().default(true),
	cards: z.array(FigureCardSchema).max(MOST_FIGURE_CARDS).default([]),
	layout: z.enum(["sheet", "strip", "board"]).default("sheet"),
	/** How many of the cards show another figure than the style's. */
	mixedFigures: z.number().min(0).max(1).default(0),
	/** How many parts a figure is made of: leaves, rings, blocks, dots. */
	density: z.number().min(0).max(1).default(0.45),
	/** How heavy its lines and parts are. */
	weight: z.number().min(0.1).max(8).default(1),
	/** How many corners, waves or lobes it has; 0 leaves that to the seed. */
	lobeCount: z.number().int().min(0).max(24).default(0),
	/** How large the empty middle is. */
	hole: z.number().min(0).max(0.95).default(0.3),
	/** How far it's bent out of its regular outline. */
	bend: z.number().min(0).max(1).default(0.35),
	/** How much thicker parts are on one side than on the other. */
	swell: z.number().min(0).max(1).default(0.5),
	/** How far off the middle it leans. */
	lean: z.number().min(0).max(1).default(0.3),
	/** How much of it takes the accent. */
	accentShare: z.number().min(0).max(1).default(0),
	/** How large a figure is in its room: past 1 it runs off the card. */
	size: z.number().min(0.1).max(4).default(1),
	turn: z.number().min(-360).max(360).default(0),
	/** Where the word is, which one it is, how large, and how far apart its letters are. */
	wordPlace: z.enum(["auto", "below", "centered", "beside", "stacked", "behind"]).default("auto"),
	word: z.enum(["auto", "none", ...FIGURE_WORDS]).default("auto"),
	wordSize: z.number().min(0).max(3).default(1),
	wordFont: z.enum(["plain", "wide", "tall"]).default("plain"),
	letterSpacing: z.number().min(0.5).max(3).default(0.96),
	/** Whether what bends and cuts the figure does the same to its word. */
	bendsWord: z.boolean().default(false),
	/** How much small type there is: none, the number, or what's counted too. */
	captions: z.number().min(0).max(1).default(1),
	textSize: z.number().min(0.4).max(4).default(1),
	frame: z.enum(["none", "line", "corners", "both", "ruler", "crosses"]).default("none"),
	/** Whether thin lines part the small type from the figure and its word. */
	showsRules: z.boolean().default(true),
	gap: z.number().min(0).max(0.2).default(0.04),
	padding: z.number().min(0).max(0.2).default(0.05),
	mixedGrounds: z.number().min(0).max(1).default(0),
	/** Copies of the figure left behind it: each turned and scaled a step from the last. */
	copyCount: z.number().int().min(0).max(12).default(0),
	copyTurn: z.number().min(-180).max(180).default(12),
	copyScale: z.number().min(0.3).max(1.6).default(0.9),
	/** How far strips of it have slid aside, and how many strips there are. */
	sliced: z.number().min(0).max(1).default(0),
	sliceCount: z.number().int().min(2).max(40).default(9),
	wobble: z.number().min(0).max(1).default(0),
	stepped: z.number().min(0).max(1).default(0),
	twist: z.number().min(-2).max(2).default(0),
	bulge: z.number().min(-1).max(1).default(0),
});

/** What only ASCII goes by. */
export const AsciiSchema = z.object({
	/** Whether the pattern's style and seed say what it's of; else it's `scenes`. */
	dealsScenes: z.boolean().default(true),
	scenes: z.array(AsciiSceneSchema).max(MOST_ASCII_SCENES).default([]),
	characters: z.enum(ASCII_SETS).default("classic"),
	isBold: z.boolean().default(true),
	/** What says which of the set a place gets: how bright it is, chance, or both. */
	pickedBy: z.enum(["brightness", "chance"]).default("brightness"),
	/** How large a character is in its cell, and how far apart cells are across and down. */
	characterScale: z.number().min(0.3).max(3).default(1),
	letterSpacing: z.number().min(0.5).max(3).default(1),
	lineSpacing: z.number().min(0.4).max(3).default(1),
	brightness: z.number().min(-1).max(1).default(0),
	contrast: z.number().min(0.2).max(4).default(1),
	/** What's typed: where it's light, where it's in shadow, or whichever suits the ground. */
	typed: z.enum(["auto", "light", "shadow"]).default("auto"),
	/** What the colors go by. */
	colorBy: z.enum(["brightness", "down", "across", "round", "chance"]).default("brightness"),
	/** How far dim characters sink into the ground. */
	fade: z.number().min(0).max(1).default(0.45),
	/** How much of a character's color its cell has behind it. */
	backlight: z.number().min(0).max(1).default(0.22),
	/** Whether a scene's second thing (a ring, a moon) takes the last color for itself. */
	hasAccent: z.boolean().default(true),
	glowStrength: z.number().min(0).max(2).default(0.45),
	glowReach: z.number().min(0).max(200).default(16),
	/** How much larger bright characters are than dim ones. */
	swell: z.number().min(0).max(2).default(0),
	/** Lines along what's drawn, with characters that lean as it does. */
	edgeStrength: z.number().min(0).max(1).default(0),
	/** How often a place takes a character a little lighter or heavier than its own. */
	unrest: z.number().min(0).max(1).default(0.25),
	/** Faint characters where there's nothing, and characters left out where there's something. */
	dust: z.number().min(0).max(1).default(0.04),
	loss: z.number().min(0).max(1).default(0),
	/** How many characters wide the pieces are that the scene is seen in. */
	chunk: z.number().int().min(1).max(24).default(1),
	/** How far lines slide aside: some of them at random, or all in a wave. */
	glitch: z.number().min(0).max(1).default(0),
	wave: z.number().min(0).max(1).default(0),
	/** How far the scene is wound round its middle, and how many times it's seen round it. */
	twist: z.number().min(-2).max(2).default(0),
	mirrorCount: z.number().int().min(0).max(12).default(0),
	/** How far the page bulges, as an old screen does. */
	bulge: z.number().min(-1).max(1).default(0),
	/** How many pictures a turn of Flow is made of: characters change that often. None is smooth. */
	beatCount: z.number().int().min(0).max(240).default(48),
});

/** What only Light bars go by. */
export const LightBarsSchema = z.object({
	/** Whether the seed lays the rows out, by the pattern's style; else they're `rows`. */
	dealsRows: z.boolean().default(true),
	shape: z.enum(["any", ...LIGHT_SHAPES]).default("any"),
	rowCount: z.number().int().min(1).max(4).default(1),
	rows: z.array(LightRowSchema).max(MOST_LIGHT_ROWS).default([]),
	/** How long, how wide and how far apart copies are, next to what each row says. */
	length: z.number().min(0.1).max(3).default(1),
	width: z.number().min(0.05).max(6).default(1),
	spread: z.number().min(0).max(3).default(1),
	brightness: z.number().min(0).max(3).default(1),
	/** How much of a copy the colors take once through, and how far they've slid on at the last. */
	colorSpan: z.number().min(0.15).max(4).default(1),
	slide: z.number().min(-4).max(4).default(0.55),
	/** How much of the way round the colors is dark. */
	darkShare: z.number().min(0).max(0.9).default(0.4),
	/** How far a row fades towards its first and last, and a copy towards its ends. */
	sideFade: z.number().min(0).max(1).default(0.8),
	endFade: z.number().min(0).max(1).default(0.25),
	mixing: z.enum(["auto", "light", "ink"]).default("auto"),
	/** The thin bright line round each copy. */
	edgeStrength: z.number().min(0).max(1).default(0.6),
	/** Grain over all of it, which also hides the steps in a dark gradient. */
	grainStrength: z.number().min(0).max(1).default(0.05),
	grainSize: z.number().min(0.5).max(8).default(1.4),
	/** How much further each copy is turned round its own middle than the last, all of it in degrees. */
	twist: z.number().min(-720).max(720).default(0),
	/** How far the last stands along its own length from the first, in lengths. */
	climb: z.number().min(-2).max(2).default(0),
	/** How much shorter copies are in the troughs of a wave that runs along the row. */
	waveDepth: z.number().min(0).max(1).default(0),
	waveCount: z.number().min(0.5).max(12).default(2),
	/** How far every other copy stands out from the rest, in lengths. */
	stagger: z.number().min(-1).max(1).default(0),
	/** How much of every copy is cut away in bands across it, how many, and how far they step on. */
	cutShare: z.number().min(0).max(0.9).default(0),
	cutCount: z.number().int().min(1).max(16).default(5),
	cutStep: z.number().min(-4).max(4).default(1),
	/** How much smaller the first is than the last. */
	taper: z.number().min(-1).max(1).default(0),
});

/** Split color's own settings: what it draws, how its lines run, how they part and come loose. */
export const SplitSchema = z.object({
	/** The seed deals the figures, `figureCount` of one `subject` ("any": it picks that too). */
	dealsFigures: z.boolean().default(true),
	subject: z.enum(["any", ...SPLIT_FIGURES]).default("any"),
	figureCount: z.number().int().min(1).max(9).default(1),
	/** How much finer each figure of a row is drawn than the one before it. */
	finerBy: z.number().min(0).max(1).default(0),
	/** How much smaller each is than the one before it, as if the row went off into the distance. */
	smallerBy: z.number().min(0).max(0.6).default(0),
	/** What's there where they aren't dealt. */
	figures: z
		.array(SplitFigureSchema)
		.max(MOST_SPLIT_FIGURES)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/** Lines on the far side of a round figure show through it, as through glass. */
	showsFarSide: z.boolean().default(false),
	/** How far the first and the last color lie from each other, as a share of the shorter side. */
	distance: z.number().min(0).max(0.3).default(0.028),
	/** Which way they part, in degrees: 0 along, 90 down. */
	angle: z.number().min(-360).max(360).default(0),
	/** How far each color is turned against the next, in degrees. */
	twist: z.number().min(-45).max(45).default(0),
	/** How much of the parting is on one side alone, the other staying together. */
	fan: z.number().min(0).max(1).default(0),
	/** How colors mix: as light, which adds up to white, or as ink, which adds up to black. */
	mixing: z.enum(["auto", "light", "ink"]).default("auto"),
	/** Which way lines run across a figure, in degrees, and how far they bend. */
	lineAngle: z.number().min(-180).max(180).default(-28),
	lineBend: z.number().min(-1).max(1).default(0),
	/** How far a line's turns are straight pieces with corners between, `cornerCount` to a turn. */
	angularity: z.number().min(0).max(1).default(0),
	cornerCount: z.number().int().min(3).max(12).default(6),
	/** How far a figure is wrung round its own height, 1 being half a turn from top to bottom. */
	wring: z.number().min(-2).max(2).default(0),
	/** How far it swells and thins along its height, and how many times. */
	rippleDepth: z.number().min(0).max(1).default(0),
	rippleCount: z.number().min(0.5).max(12).default(3),
	/** How far slices of it have slid aside, and how many there are. */
	slipDistance: z.number().min(0).max(1).default(0),
	slipCount: z.number().int().min(2).max(40).default(9),
	/** How much further each color's figure is turned than the one before, in degrees. */
	turnLag: z.number().min(-60).max(60).default(0),
	/** How much closer lines lie towards one end: the far one, or below 0 the near one. */
	crowding: z.number().min(-1).max(1).default(0),
	/** How uneven the ends of separate lines are. */
	raggedness: z.number().min(0).max(1).default(0.25),
	/** How much of a figure has come loose, from which side in degrees, and how far it has gone. */
	looseShare: z.number().min(0).max(1).default(0),
	looseAngle: z.number().min(-360).max(360).default(-40),
	looseReach: z.number().min(0).max(2).default(0.7),
	/** How far pieces draw together as they go, into a stream, or below 0 fan out. */
	looseGather: z.number().min(-1).max(1).default(0),
	/** How long the pieces are, in lines' spacings, how far they turn, and how many are lost. */
	pieceLength: z.number().min(0.3).max(8).default(1.4),
	pieceSpin: z.number().min(0).max(1).default(0.5),
	pieceLoss: z.number().min(0).max(1).default(0.5),
});

/** Growth's own settings: its beds, its rods, its glints and its gradient. */
export const GrowthSchema = z.object({
	/** The side it grows from, where the first color is. */
	growsFrom: z.enum(["top", "bottom", "left", "right"]).default("top"),
	/** The right half is the left one's reflection. */
	isMirrored: z.boolean().default(false),
	/** How far it has grown: all the way at 1. */
	grown: z.number().min(0).max(1).default(1),
	/** How large the large beds are. */
	bedSize: z.number().min(0).max(1).default(0.62),
	/** How many small beds lie among them. */
	fineBeds: z.number().min(0).max(1).default(0.35),
	/** How many of the beds that grow sideways, and at a slant, there are beside what the style has. */
	asideShare: z.number().min(0).max(1).default(0.5),
	slantShare: z.number().min(0).max(1).default(0.5),
	/** How many rods there are: cells that begin with a color of their own. */
	rodAmount: z.number().min(0).max(1).default(0.3),
	/** How many cells wide a rod is. */
	rodWidth: z.number().int().min(1).max(12).default(1),
	/** The share of the beds with no rods at all. */
	calmShare: z.number().min(0).max(1).default(0.55),
	/** How far a rod's color is from the gradient. */
	colorStray: z.number().min(0).max(1).default(0.5),
	/** How far a bed's color is from the gradient where the bed begins. */
	bedStray: z.number().min(0).max(1).default(0.4),
	/** How flat a bed's color is: at 0 the gradient shows through all of it. */
	flatness: z.number().min(0).max(1).default(0.75),
	/** How soon a color goes back to the gradient's. */
	gradientHold: z.number().min(0).max(1).default(0.4),
	/** How far the gradient leans, in degrees. */
	gradientTilt: z.number().min(-75).max(75).default(0),
	/** How many shades the colors are blended in. */
	shadeCount: z.number().int().min(2).max(64).default(40),
	/** How bright the glints are that run through beds and rods the way they grew. */
	glintStrength: z.number().min(0).max(1).default(0.25),
	/** How many cells lie from one glint to the next. */
	glintLength: z.number().min(6).max(240).default(70),
});

/** What only a Dither goes by: how its picture is lit, and how that's broken into specks. */
export const DitherSchema = z.object({
	/** Which specks go on first as the tone rises: an ordered grid, a screen of dots or lines, noise, or error passed on from speck to speck. */
	method: z
		.enum(["bayer2", "bayer4", "bayer8", "dots", "lines", "crosshatch", "noise", "smooth", "crisp"])
		.default("bayer4"),
	/** How much of each step between two colors is broken up: 0 gives flat bands. */
	strength: z.number().min(0).max(1).default(1),
	/** How large what's drawn is, as a share of its usual size. */
	scale: z.number().min(0.1).max(5).default(1),
	brightness: z.number().min(-1).max(1).default(0),
	contrast: z.number().min(0).max(5).default(1.2),
	/** How far the picture is pulled out of shape by noise, from 0 to 1. */
	warp: z.number().min(0).max(1).default(0),
	inverts: z.boolean().default(false),
	/** How much it fades out towards the edges, from 0 to 1. */
	edgeFade: z.number().min(0).max(1).default(0),
	/** How much smaller specks are where the picture is dark, from 0 to 1. */
	shrink: z.number().min(0).max(1).default(0),
	/** How far rows are pushed sideways out of step, from 0 to 1. */
	glitch: z.number().min(0).max(1).default(0),
	glowStrength: z.number().min(0).max(3).default(0),
	/** How far the glow spreads, in px. */
	glowReach: z.number().min(0).max(120).default(12),
});

/** The motifs Sashiko is stitched in, which are its styles too. */
export const SASHIKO_MOTIF_IDS = [
	"hemp",
	"circles",
	"waves",
	"tortoiseshell",
	"nested",
	"feathers",
	"persimmon",
	"steps",
	"mountains",
	"net",
	"squares",
	"crosses",
	"fence",
	"rice",
] as const;

/** One of the motifs a patchwork of Sashiko is sewn with. */
export const SashikoMotifSchema = z.object({
	id: ItemIdSchema,
	motif: z.enum(SASHIKO_MOTIF_IDS).default("hemp"),
	/** How often it comes up, against the others. */
	share: z.number().min(0).max(1).default(0.5),
	/** How large it is against the pattern's own size, its stitches staying as long. */
	scale: z.number().min(0.25).max(4).default(1),
	/** How far it's turned from the pattern's own angle, in degrees. */
	turn: z.number().min(-180).max(180).default(0),
});

/** Rows of stitches round the edge of a Sashiko, which its motifs stop at. */
export const SashikoHemSchema = z.object({
	id: ItemIdSchema,
	rowCount: z.number().int().min(0).max(8).default(1),
	/** How much farther in than right at the edge it starts, in motif sizes. */
	inset: z.number().min(0).max(3).default(0),
	/** How far apart its rows are: 1 is close together, as sewn. */
	spacing: z.number().min(0.5).max(6).default(1),
	/** How long its stitches are against the pattern's. */
	stitchScale: z.number().min(0.4).max(3).default(1),
	/** How many thread colors on from its cloth's own it's sewn in. */
	threadOffset: z.number().int().min(0).max(8).default(0),
});

/** A line of stitches along the edges of Sashiko's pieces of cloth. */
export const SashikoSeamSchema = z.object({
	id: ItemIdSchema,
	/** Beside the seam in running stitch, or over it. */
	style: z.enum(["none", "running", "whip", "cross"]).default("running"),
	/** How much farther in from the seam a running one is, in motif sizes. */
	inset: z.number().min(0).max(1).default(0),
	/** How long its stitches are against the pattern's. */
	stitchScale: z.number().min(0.4).max(3).default(1),
	/** How many thread colors on from its cloth's own it's sewn in. */
	threadOffset: z.number().int().min(0).max(8).default(0),
});

/** Striped cloth that some of Sashiko's pieces are cut from; one cut from two of them is checked. */
export const SashikoStripesSchema = z.object({
	id: ItemIdSchema,
	/** The share of pieces cut from it. */
	share: z.number().min(0).max(1).default(0.15),
	/** Which way it runs: each piece its own, all up and down, or all across. */
	direction: z.enum(["mixed", "upright", "across"]).default("mixed"),
	/** How far apart its stripes are, and how thick, against what's thrown for each piece. */
	spacing: z.number().min(0.3).max(6).default(1),
	thickness: z.number().min(0.2).max(3).default(1),
});

/** A lot of smaller pieces of cloth sewn on over the rest of a Sashiko. */
export const SashikoMendsSchema = z.object({
	id: ItemIdSchema,
	count: z.number().int().min(0).max(60).default(3),
	/** How large they are, as a share of the shorter side. */
	size: z.number().min(0.04).max(0.6).default(0.26),
	/** How far the loose threads at their raw edges reach, from 0 to 1. */
	frayLength: z.number().min(0).max(1).default(0.4),
});

/** What only Truchet goes by: how its lines swell. */
export const TruchetSchema = z.object({
	/** How far its lines swell and thin out from place to place, from 0 (one width all along) to 1. */
	swell: z.number().min(0).max(1).default(0),
	/** How large the places are where they do. */
	swellScale: z.number().min(0.3).max(3).default(1),
});

/** What only Sashiko goes by: how it's stitched, the patches it's pieced from, and the cloth. */
export const SashikoSchema = z.object({
	/** How long a stitch is, as a share of the motif's size; each line takes a whole number of them. */
	stitchLength: z.number().min(0.04).max(0.4).default(0.11),
	/** The room between stitches, as a share of a stitch. */
	stitchGap: z.number().min(0.15).max(2).default(0.55),
	/** The room left where lines meet: at 1 the threads just don't touch, however many there are. */
	meetingGap: z.number().min(0).max(3).default(1),
	/** How many threads each stitch has, side by side. */
	strandCount: z.number().int().min(1).max(3).default(1),
	/** How much stitches differ in length, from 0 to 1. */
	lengthVariation: z.number().min(0).max(1).default(0.25),
	/** How far stitches stray from their line, from 0 to 1. */
	wobble: z.number().min(0).max(1).default(0.2),
	/** How loosely the thread lies, from 0 (pulled straight) to 1. */
	slack: z.number().min(0).max(1).default(0.15),
	/** How strongly the thread stands up from the cloth, from 0 to 1. */
	relief: z.number().min(0).max(1).default(0.5),
	/** What decides a thread's color: nothing, its patch, its motif, its line in the motif, or where it is. */
	threadColoring: z.enum(["one", "patch", "motif", "line", "blend"]).default("patch"),
	/** How many pieces of cloth it's pieced from: 1 is one cloth. */
	patchCount: z.number().int().min(1).max(60).default(1),
	/** How much those pieces differ in size, from 0 to 1. */
	patchVariation: z.number().min(0).max(1).default(0.5),
	/** How far seams and mends lie from straight, from 0 to 1. */
	crookedness: z.number().min(0).max(1).default(0.15),
	/** How many different motifs there are, the style's own first, where `motifs` lists none. */
	motifCount: z.number().int().min(1).max(14).default(7),
	/** The motifs it's sewn with, in place of the style's own and the `motifCount` dealt beside it. */
	motifs: z.array(SashikoMotifSchema).max(24).refine(hasOwnIds, OWN_IDS).default([]),
	/** The share of patches whose motif is turned a quarter. */
	turnedShare: z.number().min(0).max(1).default(0),
	/** How the edges of the cloth are sewn down, all of them on every edge: the fields work the first. */
	seams: z
		.array(SashikoSeamSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [SashikoSeamSchema.parse({ id: "s1" })]),
	/** What's sewn round the picture's own edge: the fields work the first. */
	hems: z
		.array(SashikoHemSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [SashikoHemSchema.parse({ id: "h1", rowCount: 0 })]),
	/** The mends, a lot over the one before it: the fields work the first. */
	mends: z
		.array(SashikoMendsSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [SashikoMendsSchema.parse({ id: "m1", count: 0 })]),
	/** How much the pieces of cloth differ in shade, from 0 to 1. */
	shadeVariation: z.number().min(0).max(1).default(0.5),
	/** The share of pieces cut from cloth in the later colors. */
	accentShare: z.number().min(0).max(1).default(0.12),
	/** The striped cloths some pieces are cut from: the fields work the first. */
	stripes: z
		.array(SashikoStripesSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [SashikoStripesSchema.parse({ id: "t1" })]),
	/** How much of the cloth's weave shows, from 0 to 1. */
	weaveStrength: z.number().min(0).max(1).default(0.4),
	/** How much the cloth has faded with wear, from 0 to 1. */
	fadeStrength: z.number().min(0).max(1).default(0.3),
	/** How strongly the lines marked on the cloth to sew along show, from 0 to 1. */
	chalkStrength: z.number().min(0).max(1).default(0),
	/** How much of it is without stitches at once as `flowShift` goes. */
	unpickedShare: z.number().min(0.05).max(1).default(0.35),
});

/** Stretches of another color along some of a Weave's strands, which slide as `flowShift` goes. */
export const WeaveStreaksSchema = z.object({
	id: ItemIdSchema,
	/** How many of the strands have them, from 0 to 1. */
	share: z.number().min(0).max(1).default(0.3),
	/** Which strands can: those that run down (the warp), those that run across (the weft), or both. */
	strands: z.enum(["both", "warp", "weft"]).default("both"),
	/** How long one is, and how far it is from one to the next, in strands crossed. */
	length: z.number().min(0.5).max(80).default(7),
	spacing: z.number().min(0.5).max(80).default(14),
	/** How much of a streak's length it fades in and out over, from 0 to 1. */
	softness: z.number().min(0).max(1).default(0),
	/**
	 * What it's drawn in: the strand's next color, the last of them all, or a lighter shade of its
	 * own. Never a key that ends in "color": a link's are read as CSS colors, and these aren't.
	 */
	colorFrom: z.enum(["next", "last", "light"]).default("next"),
	/** How many places they slide on for each turn of `flowShift`; below 0, they run back. */
	speed: z.number().int().min(-8).max(8).default(1),
});

/** How a Weave's strands are spun: all of them, one stripe's, or some spun another way than the rest. */
const weaveFinish = (roundness: number, gloss: number) => ({
	/** How round a strand is: a flat ribbon at 0, a cord at 1. */
	roundness: z.number().min(0).max(1).default(roundness),
	/** How strong the light along the middle of a strand is. */
	gloss: z.number().min(0).max(1).default(gloss),
	/** How many fine lines run along each strand. */
	fiberCount: z.number().int().min(0).max(16).default(0),
});

/** Some of a Weave's strands spun another way than the rest: a weft of straw, a shiny thread now and then. */
export const WeaveFinishSchema = z.object({
	id: ItemIdSchema,
	/** How many of the strands are, from 0 to 1. */
	share: z.number().min(0).max(1).default(1),
	/** Which strands can be: those that run down (the warp), those that run across (the weft), or both. */
	strands: z.enum(["both", "warp", "weft"]).default("weft"),
	...weaveFinish(0.8, 0.6),
	/** How round the ends of each stretch on top are, from 0 to 1. */
	endRoundness: z.number().min(0).max(1).default(0),
	/** How wide each is, as a share of a usual one in its place: less leaves more open beside it. */
	widthShare: z.number().min(0.1).max(1).default(1),
	/** How much they differ in width, as those spun by hand do, from 0 to 1. */
	stray: z.number().min(0).max(1).default(0),
});

/** A light that lies across a Weave, brighter on its strands and leaving what's between them. */
export const WeaveShineSchema = z.object({
	id: ItemIdSchema,
	strength: z.number().min(0).max(1).default(0.3),
	/** How wide it is, as a share of the picture. */
	width: z.number().min(0.05).max(2).default(0.6),
	/** Which way it goes as `flowShift` does, in degrees: 0 to the right, 90 down. */
	angle: z.number().min(-360).max(360).default(35),
	/** Where it lies along that way, as a share of the picture. */
	place: z.number().min(0).max(1).default(0.35),
});

/** What says how strands cross, along with a style: a Weave's own, and that of each area of it woven another way. */
const WEAVE_DRAFT = {
	/** How many strands one goes over, and then under, before it comes again. */
	overCount: z.number().int().min(1).max(16).default(2),
	underCount: z.number().int().min(1).max(16).default(2),
	/** How far a twill moves on from one strand to the next: 1 is the usual diagonal, more is steeper. */
	twillStep: z.number().int().min(1).max(16).default(1),
	/** Whether its diagonal climbs to the left instead of the right. */
	leansLeft: z.boolean().default(false),
	/** How many strands a herringbone or a diamond has before it turns back. */
	turnEvery: z.number().int().min(1).max(64).default(8),
	/**
	 * A structure of one's own: a row per strand across, a character per strand down, `1` where
	 * the one that runs down is on top.
	 */
	ownDraft: z
		.array(z.string().regex(/^[01]{1,16}$/))
		.min(1)
		.max(16)
		.default(["1100", "0110", "0011", "1001"]),
};

/** The styles of Weave that are a draft: which strand is on top wherever two cross. */
export const WEAVE_DRAFT_IDS = [
	"twill",
	"plain",
	"herringbone",
	"diamond",
	"satin",
	"basket",
	"own",
] as const;

/** A part of a Weave woven another way than the rest: a border, bands, squares by turns. */
export const WeaveAreaSchema = z.object({
	id: ItemIdSchema,
	/** How it's woven, by the settings under it. */
	style: z.enum(WEAVE_DRAFT_IDS).default("plain"),
	...WEAVE_DRAFT,
	/**
	 * Where it is: bands that run down or across, squares (where such bands would cross), checks
	 * (where one of the two would run and not the other), diamonds, or a border round the picture.
	 */
	shape: z.enum(["down", "across", "squares", "checks", "diamonds", "border"]).default("border"),
	/** How wide each is, and how far it is from one to the next, in strands. */
	strandCount: z.number().int().min(1).max(200).default(12),
	spacing: z.number().int().min(0).max(200).default(12),
	/** How far it's moved from the middle, or a border in from the edge, in strands. */
	offset: z.number().int().min(0).max(200).default(0),
});

/** Strands of a Weave side by side that are alike, as a weaver writes down the order they're set up in. */
export const WeaveStripeSchema = z.object({
	id: ItemIdSchema,
	strandCount: z.number().int().min(1).max(64).default(4),
	/** Which of the pattern's colors they are, counted as the panel does: 1 is the background's. */
	colorNumber: z.number().int().min(1).max(64).default(2),
	/** How wide each is, as a share of the pattern's own. */
	widthScale: z.number().min(0.2).max(8).default(1),
	/** What they're spun as, where it isn't what the rest are. */
	finish: z
		.object({
			enabled: z.boolean().default(false),
			...weaveFinish(0.8, 0.6),
		})
		.prefault({}),
});

const WeaveStripesSchema = z
	.array(WeaveStripeSchema)
	.max(64)
	.refine(hasOwnIds, OWN_IDS)
	.default([]);

/** What only a Weave goes by: how its strands cross, their colors, how deep they lie, what runs along them. */
export const WeaveSchema = z.object({
	...WEAVE_DRAFT,
	/** The parts of it woven another way, each over the ones before it. */
	areas: z.array(WeaveAreaSchema).max(12).refine(hasOwnIds, OWN_IDS).default([]),
	/** How the strands that run down (the warp) and across (the weft) take the colors. */
	warpOrder: z
		.enum(["single", "turns", "tartan", "cabin", "mixed", "fade", "blend"])
		.default("turns"),
	weftOrder: z
		.enum(["same", "single", "turns", "tartan", "cabin", "mixed", "fade", "blend"])
		.default("same"),
	/** How many strands side by side take one color. */
	warpRun: z.number().int().min(1).max(64).default(2),
	weftRun: z.number().int().min(1).max(64).default(2),
	/** Whether the warp and the weft each have colors of their own, instead of both having them all. */
	splitsColors: z.boolean().default(true),
	/**
	 * The stripes the strands lie in, over and over from the middle of the picture, in place of
	 * what the order and run above deal. The weft takes the warp's where it's the same and has none
	 * of its own, unless the colors are split.
	 */
	warpStripes: WeaveStripesSchema,
	weftStripes: WeaveStripesSchema,
	/** Whether they run to the last strand and back, neither end twice over, as a tartan's do. */
	mirrorsWarpStripes: z.boolean().default(false),
	mirrorsWeftStripes: z.boolean().default(false),
	/** How wide the strands across are, as a share of those that run down. */
	weftScale: z.number().min(0.2).max(5).default(1),
	/** Whether strands go on under each other, instead of each stretch on top being cut free. */
	tucksUnder: z.boolean().default(true),
	/** How round the ends of each stretch on top are, from 0 to 1. */
	endRoundness: z.number().min(0).max(1).default(0),
	/** How much darker a strand is where it goes under another, from 0 (flat) to 1. */
	depth: z.number().min(0).max(1).default(0.5),
	/** How far from there it's darker, as a share of the way to the middle of the stretch on top. */
	depthReach: z.number().min(0.05).max(1).default(0.6),
	/** How they're spun, but for those a stripe or one of `finishes` spins another way. */
	...weaveFinish(0.3, 0.2),
	/** What runs along the strands, the first lowest: the fields work the first. */
	streaks: z
		.array(WeaveStreaksSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [WeaveStreaksSchema.parse({ id: "s1", share: 0 })]),
	/** The lights that lie across it: the fields work the first. */
	shines: z
		.array(WeaveShineSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [WeaveShineSchema.parse({ id: "l1" })]),
	/** Strands spun another way than the rest, the last over the ones before: the fields work the first. */
	finishes: z
		.array(WeaveFinishSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [WeaveFinishSchema.parse({ id: "f1", share: 0 })]),
});

/** The most shapes one line can hold. */
export const MOST_SHAPES = 6;

/** A shape in the picture of One line, inside which the line runs finer, thicker or closer. */
export const OneLineFocusSchema = z.object({
	id: ItemIdSchema,
	/** What it looks like: a lit ball, a flat outline, a band right across, or soft hills all over. */
	shape: z
		.enum(["heart", "star", "ball", "disc", "ring", "moon", "band", "hills"])
		.default("heart"),
	/** Where its middle is, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How large, as a share of the shorter side. */
	size: z.number().min(0.05).max(2).default(0.72),
	/** How far it's turned, in degrees: a ball's light turns with it. */
	turn: z.number().min(-360).max(360).default(0),
	/** How gently it ends, from a sharp edge at 0 to none at 1. */
	softness: z.number().min(0).max(1).default(0),
	/** How many times over the line is made twice as fine inside it. */
	detail: z.number().int().min(0).max(3).default(2),
	/** How far it draws the lines in towards its middle, or below 0 pushes them apart: -1 to 1. */
	pull: z.number().min(-1).max(1).default(0),
	/** How much thicker the line is inside it, or below 0 thinner: -1 to 1. Thicker, its outline shows. */
	swell: z.number().min(-1).max(1).default(0.8),
	/** Whether someone put it where it is: a throw then leaves it alone. */
	isPlaced: z.boolean().default(false),
});

/** The most lines beside the one of One line. */
export const MOST_COMPANIONS = 4;

/** A line that goes with the one of One line, all the way. */
export const OneLineCompanionSchema = z.object({
	id: ItemIdSchema,
	/** Down the middle of it, round it, under it to one side, or under where it has yet to be drawn. */
	style: z.enum(["inline", "casing", "shadow", "track"]).default("inline"),
	/** How wide, as a share of the line (a casing: of the room round it). */
	width: z.number().min(0.02).max(1).default(0.25),
	/** How strongly it shows, from 0 to 1. */
	strength: z.number().min(0).max(1).default(1),
	/** Whether someone put it there: a throw then leaves it alone. */
	isPlaced: z.boolean().default(false),
});

/** Lights that run along One line, evenly spaced (`flowShift` moves them). */
export const OneLinePulseSchema = z.object({
	id: ItemIdSchema,
	/** How strongly they stand out from the line, which dims between them. */
	strength: z.number().min(0).max(1).default(0),
	count: z.number().int().min(1).max(200).default(6),
	/** How long one's tail is, as a share of the way to the next one. */
	length: z.number().min(0.01).max(1).default(0.35),
	/** How many places each moves on for every whole turn of `flowShift`; below 0, back. */
	speed: z.number().int().min(-8).max(8).default(1),
});

/** A land under One line that bends it like cloth (`fieldShift` moves it). */
export const OneLineSwaySchema = z.object({
	id: ItemIdSchema,
	strength: z.number().min(0).max(1).default(0),
	/** How far apart the bends are, as a share of the longer side. */
	scale: z.number().min(0.05).max(1).default(0.4),
});

/** A wave of thick and thin along One line (`flowShift` moves it). */
export const OneLineSwellSchema = z.object({
	id: ItemIdSchema,
	strength: z.number().min(0).max(1).default(0),
	/** How far it goes from one swell to the next, in squares. */
	spacing: z.number().min(1).max(200).default(12),
});

/** A glow round One line. */
export const OneLineGlowSchema = z.object({
	id: ItemIdSchema,
	strength: z.number().min(0).max(3).default(0),
	/** How far it spreads, in px. */
	reach: z.number().min(0).max(120).default(16),
});

/** A dot where One line ends. */
export const OneLineEndDotSchema = z.object({
	id: ItemIdSchema,
	at: z.enum(["both", "start", "end"]).default("both"),
	/** How large, as a share of the room the line has there: 0 is none. */
	size: z.number().min(0).max(1).default(1),
});

/** What only One line goes by: how its line is drawn, what bends it and what runs along it. */
export const OneLineSchema = z.object({
	/** How wide the line is, as a share of the room it has: at 1 it would touch itself. */
	thickness: z.number().min(0.02).max(0.95).default(0.5),
	/** How round its turns are: 0 square, 0.5 the tightest ones round, 1 the wide ones wide open too. */
	roundness: z.number().min(0).max(1).default(0.5),
	/** Whether it runs down the picture first instead of across. */
	runsDown: z.boolean().default(false),
	/** How far every other row is shifted, so what ran straight down zigzags, from 0 to 1. */
	zigzag: z.number().min(0).max(1).default(0),
	/** How much bare ground is left all round, as a share of the shorter side. */
	inset: z.number().min(0).max(0.4).default(0.02),
	/** How much it keeps one width where it runs finer, which then looks darker: 0 to 1. */
	evenWidth: z.number().min(0).max(1).default(0),
	/** How much thinner it is where it runs the way the angle points, as from a broad pen: 0 to 1. */
	nib: z.number().min(0).max(1).default(0),
	/** How the colors lie on it: along its length, in bands, across the picture, by focus, or one. */
	coloring: z.enum(["length", "bands", "place", "focus", "single"]).default("length"),
	/** How many times it goes through the colors on its way. */
	colorRuns: z.number().int().min(1).max(200).default(1),
	/** How much of the line is drawn, from its start. */
	drawnShare: z.number().min(0.01).max(1).default(1),
	/**
	 * How far it has been taken back and drawn again, in turns: whole at 0, gone from its start on
	 * by a half, and drawn from its start again by 1.
	 */
	drawShift: z.number().min(-100).max(100).default(0),
	/** The lights that run along it, each lot at a pace of its own: the fields work the first. */
	pulses: z
		.array(OneLinePulseSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [OneLinePulseSchema.parse({ id: "p1" })]),
	/** What bends the whole of it, wide bends and small ones together: the fields work the first. */
	sways: z
		.array(OneLineSwaySchema)
		.max(4)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [OneLineSwaySchema.parse({ id: "s1" })]),
	/** What thins and thickens it as it goes: the fields work the first. */
	swells: z
		.array(OneLineSwellSchema)
		.max(4)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [OneLineSwellSchema.parse({ id: "s1" })]),
	/** Its glows, the first lowest: the fields work the first. */
	glows: z
		.array(OneLineGlowSchema)
		.max(4)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [OneLineGlowSchema.parse({ id: "g1" })]),
	/** The dots at its ends: the fields work the first. */
	endDots: z
		.array(OneLineEndDotSchema)
		.max(4)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [OneLineEndDotSchema.parse({ id: "d1" })]),
	/** The shapes the line answers to. */
	focuses: z.array(OneLineFocusSchema).max(MOST_SHAPES).refine(hasOwnIds, OWN_IDS).default([]),
	/** The lines that go with it, the first lowest. */
	companions: z
		.array(OneLineCompanionSchema)
		.max(MOST_COMPANIONS)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
});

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

export const GroupSchema = z.object({
	id: z.string(),
	name: z.string().default("Group"),
	/** The group it's in, or null at the top of the list. */
	parentId: z.string().nullable().default(null),
	/** Its bottom shape is a mask: everything above it in the group shows only inside that shape. */
	isClipped: z.boolean().default(false),
	/** How much of the group shows, as one thing: its shapes don't show through each other. */
	opacity: z.number().min(0).max(1).default(1),
	/** How the group as a whole mixes with what's under it. */
	blend: BlendSchema.default("normal"),
	/**
	 * Where the group as one is moved, turned and resized from where its shapes are, around the
	 * middle of everything in it. At rest it does nothing; keyframes animate it.
	 */
	transform: TransformSchema.prefault({}),
	/**
	 * Effects on the group as one: it turns, grows and fades around its own middle. The
	 * effects that work on points or strokes are taken by each of its shapes.
	 */
	effects: z.array(EffectSchema).default([]),
	/** The line the group as one rides, if any: its middle is carried along that line. */
	follow: FollowSchema.nullable().default(null),
	/**
	 * The settings its shapes were generated from, when it's a pattern: making it again
	 * replaces everything in it but a clipped group's mask.
	 */
	pattern: PatternSchema.nullable().default(null),
});
export type TGroup = z.output<typeof GroupSchema>;

/**
 * A guide: a line across the whole canvas to line things up with and snap to. It's the
 * editor's own mark, never part of the picture, so no export shows it.
 */
export const GuideSchema = z.object({
	id: z.string(),
	/** Which way the line runs: a horizontal one lies at a height, a vertical one at a distance across. */
	axis: z.enum(["horizontal", "vertical"]),
	/** Where it is on the artboard, in px from the top for a horizontal one, from the left for a vertical. */
	position: z.number(),
});
export type TGuide = z.output<typeof GuideSchema>;

export const DocSchema = z.object({
	version: z.literal(DOC_VERSION).default(DOC_VERSION),
	id: z.string(),
	name: z.string().default("Untitled"),
	/** The artboard: what exports show. */
	width: z.number().min(1).max(8192).default(512),
	height: z.number().min(1).max(8192).default(512),
	background: BackgroundSchema.prefault({}),
	/** Bottom first: later shapes are drawn on top. */
	shapes: z.array(ShapeSchema).default([]),
	/** The groups shapes name with `groupId`. */
	groups: z.array(GroupSchema).default([]),
	animation: AnimationSchema.prefault({}),
	/** Colours kept with the document, offered wherever a colour is picked. */
	palette: z.array(ColorSchema).default([]),
	/** Lines to line things up with, drawn by the editor only. */
	guides: z.array(GuideSchema).default([]),
});
export type TDoc = z.output<typeof DocSchema>;
