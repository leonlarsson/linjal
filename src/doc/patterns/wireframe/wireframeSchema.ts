import { z } from "zod";

import { colorNumber } from "../shared/dealtNumbers";

export const WIREFRAME_STYLES = [
	"solid",
	"nested",
	"swarm",
	"planet",
	"ring",
	"knot",
	"vase",
	"shell",
	"land",
	"ripples",
	"well",
	"tunnel",
	"city",
	"hypercube",
	"gyroscope",
	"spiral",
	"rows",
] as const;
export type TWireframeStyle = (typeof WIREFRAME_STYLES)[number];

/** What a thing of lines can be. */
export const WIRE_SHAPES = [
	"cube",
	"pyramid",
	"octahedron",
	"dodecahedron",
	"icosahedron",
	"crystal",
	"globe",
	"ring",
	"knot",
	"band",
	"vase",
	"shell",
	"disc",
	"spiral",
	"funnel",
	"tunnel",
	"land",
	"ripples",
	"city",
	"hypercube",
	"sun",
] as const;
export type TWireShape = (typeof WIRE_SHAPES)[number];

/** One thing drawn in lines, standing somewhere in the room. */
export const WireThingSchema = z.object({
	id: z.string(),
	shape: z.enum(WIRE_SHAPES).default("icosahedron").catch("icosahedron"),
	/** Where its middle is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How large it is, and how far in front of the picture, as shares of its shorter side. */
	size: z.number().min(0.01).max(5).default(0.7),
	nearness: z.number().min(-8).max(1).default(0),
	/** How it's turned, in degrees: towards you, about its own axis, and in the picture. */
	tilt: z.number().min(-360).max(360).default(20),
	turn: z.number().min(-360).max(360).default(30),
	roll: z.number().min(-360).max(360).default(0),
	/** How many lines go round it, or how many pieces a side is in. */
	lineCount: z.number().int().min(1).max(120).default(1),
	/** What makes it itself: how thick a ring is, how deep a well, how high the land. */
	form: z.number().min(0).max(1).default(0.5),
	/** How tall it is, next to usual. */
	tallness: z.number().min(0.05).max(6).default(1),
	/** How far it's wrung about its own axis, in turns. */
	twist: z.number().min(-2).max(2).default(0),
	colorNumber: colorNumber(2),
	/** How many times it goes round as Flow does. */
	spin: z.number().int().min(-8).max(8).default(1),
});
export type TWireThing = z.output<typeof WireThingSchema>;

export const MOST_THINGS = 60;

export const COLORED_BY = ["thing", "depth", "height"] as const;
export type TColoredBy = (typeof COLORED_BY)[number];

/** The settings of Wireframe. */
export const WireframeSchema = z.object({
	/** How large everything is, next to how its style has it. */
	zoom: z.number().min(0.1).max(6).default(1),
	/** Turns all of it, in degrees, over how each thing is turned. */
	tilt: z.number().min(-360).max(360).default(0),
	turn: z.number().min(-360).max(360).default(0),
	/** How much larger what's near is. */
	perspective: z.number().min(0).max(1).default(0.45),
	lineWidth: z.number().min(0.05).max(12).default(1),
	/** How much heavier the outline of each thing is than the lines on it. */
	outlineWidth: z.number().min(0).max(8).default(1),
	/** How strong the lines behind something are: 0 hides them. */
	behind: z.number().min(0).max(1).default(0),
	/** How far lines fade and thin out with their distance. */
	fade: z.number().min(0).max(1).default(0.5),
	thinning: z.number().min(0).max(1).default(0.3),
	/** How much heavier lines are on the side away from the light. */
	shade: z.number().min(0).max(1).default(0),
	lightAngle: z.number().min(-360).max(360).default(-45),
	/** How large the points where lines meet are, next to a line's width. */
	pointSize: z.number().min(0).max(20).default(0),
	coloredBy: z.enum(COLORED_BY).default("thing").catch("thing"),
	/** Everything's corners pushed out onto a ball, or in from it. */
	roundness: z.number().min(0).max(1).default(0),
	/** Its faces, each pulled out from the rest. */
	burst: z.number().min(0).max(2).default(0),
	/** How far everything is bent out of shape. */
	melt: z.number().min(0).max(1).default(0),
	/** The share of the lines that's gone. */
	loss: z.number().min(0).max(1).default(0),
	/** Fainter copies behind, each turned and moved a little further. */
	echoCount: z.number().int().min(0).max(12).default(0),
	echoStrength: z.number().min(0).max(1).default(0.5),
	echoTurn: z.number().min(-180).max(180).default(8),
	echoShift: z.number().min(0).max(1).default(0),
	echoAngle: z.number().min(-360).max(360).default(-90),
	starCount: z.number().int().min(0).max(600).default(0),
	/** What a poor print or a poor screen leaves of it. */
	wear: z.number().min(0).max(1).default(0.1),
	shake: z.number().min(0).max(1).default(0),
	misprint: z.number().min(0).max(1).default(0),
	washed: z.number().min(0).max(1).default(0),
	things: z.array(WireThingSchema).max(MOST_THINGS).default([]),
	/** Whether the style and the seed put the things in. */
	dealsThings: z.boolean().default(true),
});
export type TWireframe = z.output<typeof WireframeSchema>;
