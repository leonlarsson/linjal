import { z } from "zod";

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
