import { type TPlayback } from "#/render/exports/exportLoops";
import { type TExportFormat } from "#/render/exports/formats";

export const SCALES = ["0.5", "1", "2", "3", "4", "8", "16"] as const;

/** A frame rate as it's shown: a GIF's 33⅓ is "33.3". */
export const rateLabel = (rate: number) => String(Math.round(rate * 10) / 10);

export const isSoon = (a: number, b: number) => Math.abs(a - b) < 1e-3;

export const FRAME_RATE_HINTS: Partial<Record<TExportFormat, string>> = {
	animatedSvg:
		"Most motion is smooth at any frame rate. What has to be redrawn frame by frame uses this one, and is smaller with fewer frames.",
	spriteSheet: "Uses the document's frame rate.",
};

export const PLAYBACKS: { value: TPlayback; label: string }[] = [
	{ value: "loop", label: "Loop" },
	{ value: "backAndForth", label: "Back and forth" },
	{ value: "once", label: "Once" },
];

export const PLAYBACK_ABOUT: Record<TPlayback, string> = {
	loop: "Starts over at the end, for as long as it's shown, even when Loops is 1.",
	backAndForth:
		"Plays to the end and back to the start, then starts over. It never jumps, and takes twice as long.",
	once: "Plays through one time and stops on the last frame.",
};

/** The same for the formats that don't decide themselves whether they start over. */
export const PLAYBACK_ABOUT_IN: Partial<Record<TExportFormat, Record<TPlayback, string>>> = {
	video: {
		loop: "Plays as many times as Loops says. Then the player or site decides whether it starts over.",
		backAndForth:
			"Plays to the end and back to the start, as many times as Loops says. It never jumps, and takes twice as long.",
		once: "Plays through one time and ends on the last frame. Nearly the same as Loop with 1 loop.",
	},
	spriteSheet: {
		loop: "Leaves out the very last frame, since it's the first one again.",
		backAndForth: "Holds the frames to the end and those of the way back.",
		once: "Holds the very last frame too, for an animation that stops there.",
	},
};

/** How long the preview stays on the last frame of what plays once, in seconds. */
export const HELD_SECONDS = 1.2;

/** What the Length field says for each format that moves; a format that can't repeat is greyed. */
export const LENGTH_HINTS: Partial<Record<TExportFormat, string>> = {
	gif: "How many times the file holds the loop, or how long it lasts in all, taken to the nearest whole loop. A GIF already repeats by itself, so this is for a site or app that turns it into a video. The file grows with every loop.",
	video:
		"How many times the loop plays, or how long the video lasts in all, taken to the nearest whole loop so its end meets its start.",
	animatedSvg: "An animated SVG already repeats by itself, for as long as it's shown.",
	spriteSheet: "A sprite sheet holds each frame once, and the game engine repeats them.",
};

/** What the Quality field of a video says. */
export const QUALITY_HINT =
	"Each step down makes the file about half as large. Fine lines, grain and soft glows lose detail first.";

export const SPEEDS = ["0.25", "0.5", "0.75", "1", "1.5", "2", "4"];
