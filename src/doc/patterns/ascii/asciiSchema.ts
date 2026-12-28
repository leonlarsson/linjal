import { z } from "zod";

import { ASCII_SETS } from "#/doc/finishes/finishSchema";
import { ItemIdSchema } from "#/doc/schema/values";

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
