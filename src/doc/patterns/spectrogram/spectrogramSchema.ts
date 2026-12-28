import { z } from "zod";

import { hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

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
