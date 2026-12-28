import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import type { TPatternMotion } from "./patternMotion";

/** How a preset is set: how many times it goes round in a loop, and how far. */
export interface IPresetTune {
	speed: number;
	amount: number;
}

/** The most times a preset goes round in one loop. */
export const MOST_PRESET_SPEED = 8;

/** A preset's Amount: how far it goes, as the field shows it. */
export interface IPresetAmount {
	label: string;
	hint: string;
	min: number;
	max: number;
	step: number;
	suffix: string;
	start: number;
	/** What it starts at in these settings, where that isn't `start`. */
	startOf?: (settings: TPatternSettings) => number;
	/**
	 * The setting it is, when it's one of the pattern's own (Drift's reach), as the field shows
	 * it from the setting and back; left out, it's in the preset's keyframes.
	 */
	setting?: {
		read: (settings: TPatternSettings) => number;
		write: (amount: number) => Partial<TPatternSettings>;
	};
}

/** Every preset there is. Each has an icon in the panel, which the type of its list there asks for. */
export type TMotionPresetId =
	| "march"
	| "cycle"
	| "breathe"
	| "turn"
	| "drift"
	| "flow"
	| "day"
	| "draw"
	| "pulse"
	| "grain"
	| "orbit"
	| "shimmer"
	| "light"
	| "typing"
	| "glass"
	| "grow"
	| "roll"
	| "fault"
	| "flicker";

/**
 * One of the ways a pattern moves that's a click away. Each moves one setting, so any of them
 * can be on at once, each with its own speed and amount: its tracks are made from those, and
 * read back from them (`tuneOf()`), so nothing but the keyframes is kept.
 */
export interface IPatternMotionPreset {
	id: TMotionPresetId;
	name: string;
	/** What it does, in a sentence. */
	hint: string;
	/** What it does to these settings, where that differs from kind to kind. */
	hintOf?: (settings: TPatternSettings) => string;
	/** The setting it moves; `movedBy()` is which one in some settings. */
	property: string;
	/**
	 * The same in these settings, where it's another in some kinds or one of a list's: null when
	 * there's none to move.
	 */
	propertyIn?: (settings: TPatternSettings) => string | null;
	/** How long a loop it needs in these settings to go at a pleasant pace, where the usual is too short. */
	lengthFor?: (settings: TPatternSettings) => number | null;
	/** It gives the loop that length though others are on already, if theirs is shorter. */
	stretchesLoop?: boolean;
	/** Why it can't move these settings, or null when it can. */
	whyOff: (settings: TPatternSettings) => string | null;
	amount?: IPresetAmount;
	/** Its track over a loop of `duration`. */
	trackFor: (settings: TPatternSettings, duration: number, tune: IPresetTune) => TPatternTrack;
	/** How it's set, if `track` is its own, else null (keyframes of someone's own). */
	tuneOf: (
		track: TPatternTrack,
		settings: TPatternSettings,
		duration: number,
	) => IPresetTune | null;
}

export type TPatternTrack = TPatternMotion["tracks"][number];
