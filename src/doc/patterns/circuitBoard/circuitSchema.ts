import { z } from "zod";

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
