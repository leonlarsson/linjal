import { NOTHING_HELD, PATTERN_HOLDS, type THeld, type TPatternHold } from "#/doc/patterns/holds";
import { APP_NAME } from "#/lib/app";
import { keepOnHotReload } from "#/lib/hot";

/**
 * How someone chooses a pattern, kept in this browser beside how the settings are shown: what
 * throws leave alone, and whether the patterns page shows the pattern alone or among variations
 * of it. Neither is part of a pattern, so neither is in a link.
 */

const HELD_KEY = `${APP_NAME.toLowerCase()}:pattern-holds`;
const VIEW_KEY = `${APP_NAME.toLowerCase()}:pattern-view`;
const SIZE_KEY = `${APP_NAME.toLowerCase()}:pattern-size`;
const HANDLES_KEY = `${APP_NAME.toLowerCase()}:pattern-handles`;

const keptHeld = (): THeld => {
	try {
		const kept = (localStorage.getItem(HELD_KEY) ?? "").split(",");

		return Object.fromEntries(PATTERN_HOLDS.map((hold) => [hold, kept.includes(hold)])) as THeld;
	} catch {
		return NOTHING_HELD;
	}
};

/** What's held is one thing wherever it's shown: the throws, the settings and the six. */
const shared = keepOnHotReload("patternHeld", () => ({
	held: null as THeld | null,
	listeners: new Set<() => void>(),
}));

/** A seed for a throw of everything. */
export const newThrow = () => Math.floor(Math.random() * 1e9);

/** What throws leave alone now, nothing at first. */
export const heldNow = (): THeld => {
	shared.held ??= keptHeld();

	return shared.held;
};

const setHeld = (held: THeld) => {
	shared.held = held;

	try {
		localStorage.setItem(HELD_KEY, PATTERN_HOLDS.filter((one) => held[one]).join());
	} catch {
		// Kept for this visit only.
	}

	for (const tell of shared.listeners) {
		tell();
	}
};

export const hold = (what: TPatternHold, isHeld: boolean) =>
	setHeld({ ...heldNow(), [what]: isHeld });

/** Lets go of all of it, as Reset does. */
export const holdNothing = () => setHeld(NOTHING_HELD);

export const onHeldChange = (listener: () => void) => {
	shared.listeners.add(listener);

	return () => {
		shared.listeners.delete(listener);
	};
};

const sizeInWords = ({ width, height }: { width: number; height: number }) => `${width}x${height}`;

/** Whether this is the size last picked by hand here, which a throw then leaves as it is. */
export const isChosenSize = (size: { width: number; height: number }) => {
	try {
		return localStorage.getItem(SIZE_KEY) === sizeInWords(size);
	} catch {
		return false;
	}
};

export const rememberChosenSize = (size: { width: number; height: number }) => {
	try {
		localStorage.setItem(SIZE_KEY, sizeInWords(size));
	} catch {
		// Not known at the next throw, which may then fit it to the phone's screen.
	}
};

/** One pattern on the patterns page: alone, or with six variations round it. */
export type TPatternView = "one" | "variations";

export const readPatternView = (): TPatternView => {
	try {
		return localStorage.getItem(VIEW_KEY) === "variations" ? "variations" : "one";
	} catch {
		return "one";
	}
};

export const rememberPatternView = (view: TPatternView) => {
	try {
		localStorage.setItem(VIEW_KEY, view);
	} catch {
		// Kept for this visit only, by whoever holds it.
	}
};

/** Whether the pattern has handles on its picture: it does, unless someone put them away. */
export const readShowsHandles = () => {
	try {
		return localStorage.getItem(HANDLES_KEY) !== "off";
	} catch {
		return true;
	}
};

export const rememberShowsHandles = (shows: boolean) => {
	try {
		localStorage.setItem(HANDLES_KEY, shows ? "on" : "off");
	} catch {
		// Kept for this visit only, by whoever holds it.
	}
};
