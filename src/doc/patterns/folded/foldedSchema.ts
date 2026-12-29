import { z } from "zod";

import { colorNumber } from "../shared/dealtNumbers";

export const FOLDED_STYLES = [
	"screen",
	"accordion",
	"rows",
	"carousel",
	"scroll",
	"book",
	"ribbon",
	"stairs",
	"tower",
	"village",
	"crossing",
	"maze",
] as const;
export type TFoldedStyle = (typeof FOLDED_STYLES)[number];

/** How a strip is folded, seen from above. */
export const FOLDS = ["zigzag", "ring", "spiral", "fan", "wave"] as const;
export type TFold = (typeof FOLDS)[number];

/** One strip of panels, folded and stood on end. */
export const ScreenSchema = z.object({
	id: z.string(),
	fold: z.enum(FOLDS).default("zigzag").catch("zigzag"),
	/** Where its middle is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How wide and how tall it is, as shares of the picture's shorter side. */
	width: z.number().min(0.02).max(5).default(1.1),
	height: z.number().min(0.01).max(4).default(0.5),
	panelCount: z.number().int().min(1).max(120).default(6),
	/** How sharp its folds are, and how far each second panel turns back past the one before. */
	depth: z.number().min(0).max(1).default(0.5),
	overlap: z.number().min(0).max(1).default(0.5),
	/** How unlike each other its panels are. */
	unevenness: z.number().min(0).max(1).default(0.4),
	/** Which way it faces, in degrees. */
	turn: z.number().min(-360).max(360).default(0),
	/** How much higher each panel stands than the one before, next to how tall they are. */
	climb: z.number().min(-1).max(1).default(0),
});
export type TScreen = z.output<typeof ScreenSchema>;

export const FILLINGS = [
	"none",
	"uprights",
	"levels",
	"grid",
	"diagonals",
	"fan",
	"arches",
	"dots",
] as const;
export type TFillingKind = (typeof FILLINGS)[number];

/** What some of the panels are filled with. */
export const FillingSchema = z.object({
	id: z.string(),
	kind: z.enum(FILLINGS).default("uprights").catch("uprights"),
	/** How often a panel gets it, next to the others. */
	share: z.number().min(0).max(1).default(0.5),
	colorNumber: colorNumber(2),
	/** How close its lines are, and how thick, next to usual. */
	closeness: z.number().min(0.1).max(8).default(1),
	thickness: z.number().min(0.1).max(8).default(1),
});
export type TFilling = z.output<typeof FillingSchema>;

export const MOST_SCREENS = 80;
export const MOST_FILLINGS = 12;

/** The settings of Folded. */
export const FoldedSchema = z.object({
	/** How far from above it's seen: 0 is straight on. */
	above: z.number().min(0).max(1).default(0.42),
	/** How much smaller what's further away is. */
	perspective: z.number().min(0).max(1).default(0),
	/** How far every screen is folded up, next to how it was laid out. */
	folded: z.number().min(0).max(2).default(1),
	/** How far it opens and closes as it moves. */
	openReach: z.number().min(0).max(1).default(0.45),
	/** How solid the panels are, and how much of its color each has across it. */
	solidity: z.number().min(0).max(1).default(0),
	tint: z.number().min(0).max(1).default(0),
	/** The lines, next to how far they're apart: the panels' edges and what fills them. */
	edgeWidth: z.number().min(0).max(6).default(1),
	fillWidth: z.number().min(0.05).max(6).default(1),
	/** A line along the middle of every panel. */
	middleStrength: z.number().min(0).max(1).default(0),
	middleCount: z.number().int().min(1).max(12).default(1),
	/** How far lines thin out along their way, break up, and shake as a hand does. */
	taper: z.number().min(0).max(1).default(0),
	wear: z.number().min(0).max(1).default(0.12),
	shake: z.number().min(0).max(1).default(0.1),
	/** How far lines run past the panels' edges. */
	overrun: z.number().min(0).max(1).default(0),
	/** Fainter copies behind, each a little further folded and a little aside. */
	echoCount: z.number().int().min(0).max(12).default(0),
	echoStrength: z.number().min(0).max(1).default(0.5),
	echoFold: z.number().min(-1).max(1).default(0.2),
	echoShift: z.number().min(0).max(1).default(0.03),
	echoAngle: z.number().min(-360).max(360).default(-90),
	/** How far each color is printed out of place, and how pale it all has gone. */
	misprint: z.number().min(0).max(1).default(0),
	washed: z.number().min(0).max(1).default(0.15),
	screens: z.array(ScreenSchema).max(MOST_SCREENS).default([]),
	/** Whether the style and the seed put the screens in. */
	dealsScreens: z.boolean().default(true),
	fillings: z.array(FillingSchema).max(MOST_FILLINGS).default([]),
	/** Whether the seed picks what the panels are filled with. */
	dealsFillings: z.boolean().default(true),
});
export type TFolded = z.output<typeof FoldedSchema>;
