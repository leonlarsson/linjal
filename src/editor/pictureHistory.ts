import type { IPatternPicture } from "./patternLink";

/**
 * Undo and redo of the patterns page: the pictures it has shown, whole, since one is a small plain
 * object. Kept for the visit only. Where the picture is looked at from (the zoom, the tile picked,
 * the playhead) isn't in it.
 */
export interface IPictureHistory {
	past: IPatternPicture[];
	picture: IPatternPicture;
	future: IPatternPicture[];
	/** What the last step changed, and in whose hands, so what goes on from it joins it. */
	step: { press: number; changed: string[] } | null;
}

/** How a change is being made, as the page sees it at that moment (`handOf()`). */
export interface IHand {
	/** Counts the presses of the pointer: a drag is one, and a field typed in after a press is too. */
	press: number;
	/** Whether the pointer is still down, so this is part of a drag. */
	isDown: boolean;
	/** Whether a field has the keyboard: what's typed or stepped in it is one step. */
	isInField: boolean;
}

/** How many steps back it goes. */
export const MOST_STEPS = 100;

export const startHistory = (picture: IPatternPicture): IPictureHistory => ({
	past: [],
	picture,
	future: [],
	step: null,
});

const isSame = (one: unknown, other: unknown) =>
	one === other || JSON.stringify(one) === JSON.stringify(other);

const changedIn = <T extends object>(group: string, from: T, to: T) =>
	(Object.keys({ ...from, ...to }) as (keyof T & string)[])
		.filter((key) => !isSame(from[key], to[key]))
		.map((key) => `${group}.${key}`);

/** The settings that differ between two pictures, by name; a picture's two sides count as one. */
export const changedBetween = (from: IPatternPicture, to: IPatternPicture) => [
	...(from.width === to.width && from.height === to.height ? [] : ["size"]),
	...(isSame(from.motion, to.motion) ? [] : ["motion"]),
	...changedIn("settings", from.settings, to.settings),
	...changedIn("grid", from.grid, to.grid),
];

/**
 * The history with a new picture in it. A drag, or a field typed in, is one step for as long as it
 * goes on changing the same setting; a click is always a step of its own, so each Shuffle is.
 */
export const withPicture = (
	history: IPictureHistory,
	picture: IPatternPicture,
	{ press, isDown, isInField }: IHand,
): IPictureHistory => {
	const changed = changedBetween(history.picture, picture);
	if (changed.length === 0) {
		return { ...history, picture };
	}
	const { step } = history;
	const goesOn =
		step?.press === press &&
		(isDown || isInField) &&
		changed.some((name) => step.changed.includes(name));
	return {
		past: goesOn ? history.past : [...history.past, history.picture].slice(-MOST_STEPS),
		picture,
		future: [],
		step: { press, changed: goesOn ? [...new Set([...step.changed, ...changed])] : changed },
	};
};

/** One step back, or the same where there's none. */
export const undone = (history: IPictureHistory): IPictureHistory => {
	const last = history.past.at(-1);
	return last
		? {
				past: history.past.slice(0, -1),
				picture: last,
				future: [history.picture, ...history.future],
				step: null,
			}
		: history;
};

/** One step forward again, or the same where there's none. */
export const redone = (history: IPictureHistory): IPictureHistory => {
	const [next, ...later] = history.future;
	return next
		? { past: [...history.past, history.picture], picture: next, future: later, step: null }
		: history;
};
