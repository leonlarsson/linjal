import type { TPatternSettings } from "#/doc/patterns/patternSchema";

interface IOwnSetting<T = TPatternSettings> {
	/**
	 * Where it is in the settings: `heat.reach`, or `heat.grounds.*.steps` for the first of a list
	 * the fields show one of (`ownPathIn()`); in one of a list shown whole, in that one: `pull`.
	 */
	path: string;
	name: string;
	hint: string;
	/** The setting this one is a setting of (a ground's tint), by its path: it's shown under it. */
	ownerPath?: string;
	/** What it's called there, where its whole name would repeat its owner's: "Tint" of Ground tint. */
	label?: string;
	/**
	 * Why it changes nothing just now, or null when it does. One in a list is asked with the whole
	 * pattern too, where the reason may lie outside it.
	 */
	whyOff?: (settings: T, whole?: TPatternSettings) => string | null;
	/** Whether it has nothing to do here, or one in a list is of a sort without it: it isn't shown. */
	isLeftOut?: (settings: T) => boolean;
	/** Moves something along or draws it over time: only Animate shows it. */
	isForMotion?: boolean;
	/**
	 * Says how the kind lays its things out, so once some are someone's own a change to it lays them
	 * out again (`dealtAnew()`), rather than doing nothing.
	 */
	laysOut?: boolean;
	/** Of one in a list Simple shows too: a finer thing, which only All shows. */
	isUnderAll?: boolean;
}

/** A word for a whole pattern that a slider moves it towards (`doc/patterns/moods.ts`). */
export type TPatternMood = "busy" | "wild" | "loud" | "light";

/** The moods that move a setting, each up (1) or down (-1) as the mood goes up. */
export type TMoodWays = Partial<Record<TPatternMood, 1 | -1>>;

export interface IOwnNumber<T = TPatternSettings> extends IOwnSetting<T> {
	type: "number";
	/** The range its slider has, as the field shows it (`by` times the setting). */
	min: number;
	max: number;
	step: number;
	suffix?: string;
	/** So far on it's the same again, as an hour is after 24: the field shows it as less than that. */
	comesRound?: number;
	/** How many times the setting the field shows: 100 for a share shown in percent. */
	by?: number;
	/** What a random pattern has it between, as the field shows it; left out, it stays as it starts. */
	thrown?: [number, number];
	/** How often a random pattern throws it at all, from 0 to 1; the rest of the time it stays as it starts. */
	thrownOften?: number;
	/** Measured in px, so a smaller tile or picture takes it smaller. */
	isInPx?: boolean;
	/** The moods it goes along with, for a setting that makes a pattern busier, wilder, louder or lighter. */
	moods?: TMoodWays;
}

export interface IOwnChoice<T = TPatternSettings> extends IOwnSetting<T> {
	type: "choice";
	options: { value: string; label: string; hint?: string }[];
	/** Whether one of them does nothing just now: it isn't offered, unless it's the one in use. */
	isOptionLeftOut?: (settings: T, value: string) => boolean;
	/** What a random pattern picks from; one that's there twice comes twice as often. */
	thrown: string[];
}

export interface IOwnSwitch<T = TPatternSettings> extends IOwnSetting<T> {
	type: "switch";
	/** How often a random pattern has it on, from 0 to 1. */
	thrown: number;
}

/** A color of its own, or null for Auto, which is what the kind gives it. No throw picks one. */
export interface IOwnColor<T = TPatternSettings> extends IOwnSetting<T> {
	type: "color";
	/** What the field shows while it's on Auto, near what's drawn then. */
	autoColor: string;
}

export type TOwnSetting<T = TPatternSettings> =
	| IOwnNumber<T>
	| IOwnChoice<T>
	| IOwnSwitch<T>
	| IOwnColor<T>;

export interface IOwnGroup {
	/** Names its fold, among every kind's. */
	id: string;
	title: string;
	/** Other words a search finds it by. */
	keywords: string;
	settings: TOwnSetting[];
	/** Folded, it says which of its settings are on, not which it has. */
	saysWhatIsOn?: boolean;
}
