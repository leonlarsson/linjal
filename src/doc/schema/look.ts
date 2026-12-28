import { z } from "zod";

import { StrokePaintSchema } from "./paint";
import { ColorSchema } from "./values";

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

export const BlendSchema = z.enum(["normal", "add", "screen", "multiply", "overlay"]);

export type TBlend = z.output<typeof BlendSchema>;
