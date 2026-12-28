import { PATTERN_COLOR_SETS } from "#/doc/patterns/colors";
import { thrownFrom } from "#/doc/patterns/holds";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { APP_NAME } from "#/lib/app";
import { newSeed } from "#/lib/newSeed";

import { heldNow } from "./patternChoices";

/**
 * Randomize, wherever it's pressed. Chance alone brings a kind back within a few presses, which
 * reads as being stuck, so it's helped along: none of the last few kinds or sets of colors comes
 * again. The patterns' start page and the generator remember them as one.
 */

/** For how many presses of Randomize a kind, or a set of colors, that was shown stays away. */
export const PRESSES_APART = 5;

/** Tries enough that one of them is apart from the last few, whatever they were. */
const MOST_TRIES = 200;

/** Every set there is, by its colors. */
const ALL_SETS = [
	...PATTERN_COLOR_SETS,
	...PATTERN_KINDS.flatMap(({ colorSets = [] }) => colorSets),
].map(({ colors }) => colors);

/**
 * What a pattern's colors are told from others by: the set they come from. A throw may leave one of
 * a set out or turn it round, which looks no different.
 */
export const lookOfColors = (colors: string[]) => {
	const sources = ALL_SETS.filter((set) => colors.every((color) => set.includes(color)));
	const source = sources.sort((one, other) => one.length - other.length)[0] ?? colors;

	return [...source].sort().join();
};

/** A pattern that was shown, by its kind and its colors, and at which press of Randomize. */
interface IShown {
	press: number;
	kind: TPatternKind;
	colors: string;
}

/** In the tab, so they stay away after the page is loaded again too. */
const SHOWN_KEY = `${APP_NAME.toLowerCase()}:shownPatterns`;

let shownLast: IShown[] | null = null;

const readShown = (): IShown[] => {
	if (!shownLast) {
		try {
			const kept: unknown = JSON.parse(sessionStorage.getItem(SHOWN_KEY) ?? "[]");
			shownLast = Array.isArray(kept) ? kept : [];
		} catch {
			shownLast = [];
		}
	}

	return shownLast;
};

const shownAt = (press: number, { kind, colors }: TPatternSettings): IShown => ({
	press,
	kind,
	colors: lookOfColors(colors),
});

const pressesSoFar = () => readShown().at(-1)?.press ?? 0;

/** A press gave another in place of the one in hand, whose colors may have been changed since it was given. */
export const noteShown = (inHand: TPatternSettings, given: TPatternSettings) => {
	const press = pressesSoFar();
	shownLast = [...readShown(), shownAt(press, inHand), shownAt(press + 1, given)].filter(
		(one) => one.press > press + 1 - PRESSES_APART,
	);

	try {
		sessionStorage.setItem(SHOWN_KEY, JSON.stringify(shownLast));
	} catch {
		// They stay away for as long as the page is open.
	}
};

/** Whether a pattern is of another kind and in other colors than the last few, the one in hand too. */
export const isApartFromLast = (
	one: TPatternSettings,
	inHand: TPatternSettings,
	held: ReturnType<typeof heldNow>,
) => {
	const { kind, colors } = shownAt(0, one);

	return [...readShown(), shownAt(0, inHand)].every(
		(shown) => (held.kind || shown.kind !== kind) && (held.colors || shown.colors !== colors),
	);
};

/** Another pattern in place of one, apart from the last few: what's held stays. */
export const thrownApart = <T extends TPatternSettings>(
	settings: T,
	picture?: { width: number; height: number },
): T => {
	const held = heldNow();
	const throwOne = () => thrownFrom(settings, newSeed(), held, false, picture);
	let thrown = throwOne();

	for (let tries = 1; tries < MOST_TRIES && !isApartFromLast(thrown, settings, held); tries++) {
		thrown = throwOne();
	}

	noteShown(settings, thrown);

	return thrown;
};
