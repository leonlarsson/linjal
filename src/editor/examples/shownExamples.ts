import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { APP_NAME } from "#/lib/app";
import { colorWordsOf } from "#/lib/colorWords";

import type { listExamples } from "../../../scripts/listExamples";

import { type IListable, inKindOrder, searchWordsOf } from "./exampleList";

/**
 * The few examples the patterns' start page shows, others each time the page is loaded. They're
 * picked from a list that knows only this much of each, since the examples themselves are too much
 * to load for a row of them: `scripts/listExamples.ts` makes it, so a new one is in it by itself.
 */
export interface IListedExample extends IListable {
	colors: string[];
}

/** Every example as the build lists it, with what it's found by. */
export const listedFrom = (list: ReturnType<typeof listExamples>): IListedExample[] =>
	inKindOrder(
		list.map(({ variant, repeats, ...example }) => ({
			...example,
			family: patternKindOf(example.kind).family,
			words: searchWordsOf({ ...example, variant, repeats }),
		})),
	);

export const LISTED_EXAMPLES = listedFrom(import.meta.env?.VITE_EXAMPLES ?? []);

/** How many are shown: a row, or two by two on a phone. */
export const EXAMPLES_SHOWN = 4;
const MOST_MOVING = 2;

const NEUTRAL = ["black", "gray", "white"];

const familyOf = ({ family }: IListedExample) => family;

/** What color it is at a glance: what marks and lines lie on, or the first real color of the rest. */
const mainColorOf = (example: IListedExample) => {
	const words = colorWordsOf(example.colors);
	const isOnGround = ["strewn", "lines"].includes(familyOf(example));

	return (isOnGround ? undefined : words.find((word) => !NEUTRAL.includes(word))) ?? words[0];
};

/** How any two of them differ, what matters most first: the last are let go of where they can't be had. */
const DIFFERENCES: ((example: IListedExample) => string)[] = [
	({ kind }) => kind,
	familyOf,
	mainColorOf,
];

const inAnyOrder = <T>(items: T[], random: () => number): T[] => {
	const left = [...items];

	return items.map(() => left.splice(Math.floor(random() * left.length), 1)[0]);
};

/** A few examples as unlike each other as can be had, so none is beside one like it however they're laid out. */
export const pickExamples = (
	examples: IListedExample[],
	random: () => number = Math.random,
): IListedExample[] => {
	const pool = inAnyOrder(examples, random);
	const picked: IListedExample[] = [];

	for (let asked = DIFFERENCES.length; asked > 0; asked--) {
		for (const one of pool) {
			const isUnlike = picked.every((other) =>
				DIFFERENCES.slice(0, asked).every((of) => of(one) !== of(other)),
			);
			const isTooMuch = one.moves && picked.filter(({ moves }) => moves).length === MOST_MOVING;

			if (picked.length < EXAMPLES_SHOWN && isUnlike && !isTooMuch) {
				picked.push(one);
			}
		}
	}

	return picked;
};

/** How many presses at least before one that was shown comes back, where all of them have been. */
const PRESSES_APART = 5;

/** A few that haven't been shown, until all have: then it goes round again, without the last ones. */
export const nextExamples = (
	examples: IListedExample[],
	shownBefore: IListedExample[],
	random: () => number = Math.random,
) => {
	const left = examples.filter((one) => !shownBefore.includes(one));
	const unlike = pickExamples(left, random);
	// The last of a round may be more alike than the rest of it was: none is passed over.
	const picked = [...new Set([...unlike, ...left])].slice(0, EXAMPLES_SHOWN);

	if (picked.length === EXAMPLES_SHOWN) {
		return { picked, shownNow: [...shownBefore, ...picked] };
	}

	const last = shownBefore.slice(-PRESSES_APART * EXAMPLES_SHOWN);
	const again = examples.filter((one) => ![...last, ...picked].includes(one));
	const filled = [...picked, ...pickExamples(again, random)].slice(0, EXAMPLES_SHOWN);

	return { picked: filled, shownNow: [...last, ...filled] };
};

/** The ids of those shown, the last ones at the end, for as long as the tab is open. */
const SHOWN_KEY = `${APP_NAME.toLowerCase()}:shownExamples`;

const listedAs = (ids: unknown[]) =>
	ids.flatMap((id) => LISTED_EXAMPLES.filter((one) => one.id === id));

const readShown = (): IListedExample[] => {
	try {
		return listedAs(Object(JSON.parse(window.sessionStorage.getItem(SHOWN_KEY) ?? "[]")));
	} catch {
		return [];
	}
};

let shown: IListedExample[] | null = null;

const keepShown = (examples: IListedExample[]) => {
	shown = examples;

	try {
		window.sessionStorage.setItem(SHOWN_KEY, JSON.stringify(examples.map(({ id }) => id)));
	} catch {
		// Then coming back from another page may find others.
	}
};

/** Told of those the page was loaded with, which the server picked: they're shown now. */
export const noteLoadedWith = (examples: IListedExample[]) => {
	if (!shown) {
		const here = listedAs(examples.map(({ id }) => id));
		keepShown([...readShown().filter((one) => !here.includes(one)), ...here]);
	}
};

/** Others in their place, and none that was shown in the last few presses. */
export const otherExamples = (): IListedExample[] => {
	const { picked, shownNow } = nextExamples(LISTED_EXAMPLES, shown ?? readShown());
	keepShown(shownNow);

	return picked;
};

/**
 * What to show. The server picks others for each load of the page and sends them with it, so
 * they're there from the first paint. In the browser, where the page is come to from another, it's
 * those shown last, even if that other page was loaded again meanwhile.
 */
export const shownExamples = (): IListedExample[] => {
	if (typeof window === "undefined") {
		return pickExamples(LISTED_EXAMPLES);
	}

	const last = (shown ?? readShown()).slice(-EXAMPLES_SHOWN);

	return last.length === EXAMPLES_SHOWN ? last : otherExamples();
};
