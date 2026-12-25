import { patternKindOf, type TPatternKind } from "#/doc/patterns";
import { APP_NAME } from "#/lib/app";
import { colorWordsOf } from "#/lib/colorWords";

/**
 * The few examples the patterns' start page shows, others each time the page is loaded. They're
 * picked from a list that knows only this much of each, since the examples themselves are too much
 * to load for a row of them: `scripts/listExamples.ts` makes it, so a new one is in it by itself.
 */
export interface IListedExample {
	/** Its file's name in `examples/patterns/`, and the end of its address. */
	id: string;
	name: string;
	kind: TPatternKind;
	colors: string[];
	/** Whether it's one that moves, though it's shown still. */
	moves: boolean;
}

export const LISTED_EXAMPLES: IListedExample[] = import.meta.env?.VITE_EXAMPLES ?? [];

/** How many are shown: a row, or two by two on a phone. */
export const EXAMPLES_SHOWN = 4;
const MOST_MOVING = 2;

const NEUTRAL = ["black", "gray", "white"];

const familyOf = ({ kind }: IListedExample) => patternKindOf(kind).family;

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

/** The ids of those shown last, for as long as the tab is open. */
const LAST_SHOWN_KEY = `${APP_NAME.toLowerCase()}:shownExamples`;

const readLastShown = (): IListedExample[] => {
	try {
		const ids: unknown[] = Object(
			JSON.parse(window.sessionStorage.getItem(LAST_SHOWN_KEY) ?? "[]"),
		);
		return LISTED_EXAMPLES.filter(({ id }) => ids.includes(id)).sort(
			(one, other) => ids.indexOf(one.id) - ids.indexOf(other.id),
		);
	} catch {
		return [];
	}
};

let shown: IListedExample[] | null = null;

/** Keeps which are shown, for as long as the tab is open: those the server sent, or picked here. */
export const keepShownExamples = (examples: IListedExample[]) => {
	shown = examples;
	try {
		window.sessionStorage.setItem(LAST_SHOWN_KEY, JSON.stringify(examples.map(({ id }) => id)));
	} catch {
		// Then coming back from another page may find others.
	}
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
	if (!shown) {
		const last = readLastShown();
		keepShownExamples(last.length === EXAMPLES_SHOWN ? last : pickExamples(LISTED_EXAMPLES));
	}
	return shown ?? [];
};
