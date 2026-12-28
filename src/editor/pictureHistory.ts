import { keepOnHotReload } from "#/lib/hot";

import { type IPatternPicture, patternToLink } from "./patternLink";

/**
 * Undo and redo of the patterns page: the pictures it has shown, whole, since one is a small plain
 * object. The editor's pattern dialog has one too, while it's open. Where the picture is looked at from (the zoom, the tile picked,
 * the playhead) isn't in it. An overprint has one of its own prints.
 */
export interface IPictureHistory<TPicture = IPatternPicture> {
	past: TPicture[];
	picture: TPicture;
	future: TPicture[];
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
	/** Whether what's held changes several settings at once: whichever they are, it's one drag. */
	isOneStep?: boolean;
}

/** How many steps back it goes. */
export const MOST_STEPS = 100;

export const startHistory = <TPicture>(picture: TPicture): IPictureHistory<TPicture> => ({
	past: [],
	picture,
	future: [],
	step: null,
});

const isSame = (one: unknown, other: unknown) =>
	one === other || JSON.stringify(one) === JSON.stringify(other);

export const changedIn = <T extends object>(group: string, from: T, to: T) =>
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
 * goes on changing the same setting (whatever it changes, for one that `isOneStep`); a click is
 * always a step of its own, so each Shuffle is.
 */
export const withStep = <TPicture>(
	history: IPictureHistory<TPicture>,
	picture: TPicture,
	{ press, isDown, isInField, isOneStep }: IHand,
	changedOf: (from: TPicture, to: TPicture) => string[],
): IPictureHistory<TPicture> => {
	const changed = changedOf(history.picture, picture);

	if (changed.length === 0) {
		return { ...history, picture };
	}

	const { step } = history;
	const goesOn =
		step?.press === press &&
		((isDown && isOneStep) ||
			((isDown || isInField) && changed.some((name) => step.changed.includes(name))));
	const before = history.past.at(-1);

	if (goesOn && before && changedOf(before, picture).length === 0) {
		// Back where it began (a field's own Ctrl+Z, a slider put back): there's no step to undo.
		return { past: history.past.slice(0, -1), picture, future: [], step: null };
	}

	return {
		past: goesOn ? history.past : [...history.past, history.picture].slice(-MOST_STEPS),
		picture,
		future: [],
		step: { press, changed: goesOn ? [...new Set([...step.changed, ...changed])] : changed },
	};
};

/** The same of the patterns page's picture. */
export const withPicture = (history: IPictureHistory, picture: IPatternPicture, hand: IHand) =>
	withStep(history, picture, hand, changedBetween);

/** What a crop on the picture changes: a pattern's own, its keyframes, or a tile's. */
const CROP_CHANGES = ["settings.crop", "motion", "grid.ownTiles"];

/**
 * The history once a crop that began at a picture is over. Kept, all that was dragged is one step;
 * dropped, it's as if it had never begun. Null where something else was changed meanwhile, or what
 * it began at was undone: the steps then stay as they are.
 */
export const croppedSince = (
	history: IPictureHistory,
	from: IPatternPicture,
	isKept: boolean,
): IPictureHistory | null => {
	if (history.picture === from) {
		return history;
	}

	const at = history.past.lastIndexOf(from);
	const changed = changedBetween(from, history.picture);

	if (at < 0 || changed.some((name) => !CROP_CHANGES.includes(name))) {
		return null;
	}

	const isStep = isKept && changed.length > 0;

	return {
		past: history.past.slice(0, isStep ? at + 1 : at),
		picture: isStep ? history.picture : from,
		future: [],
		step: null,
	};
};

/** One step back, or the same where there's none. */
export const undone = <TPicture>(history: IPictureHistory<TPicture>): IPictureHistory<TPicture> => {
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
export const redone = <TPicture>(history: IPictureHistory<TPicture>): IPictureHistory<TPicture> => {
	const [next, ...later] = history.future;

	return next
		? { past: [...history.past, history.picture], picture: next, future: later, step: null }
		: history;
};

/** Several steps at once: back for less than 0, forward for more, as far as there are any. */
export const stepped = <TPicture>(
	history: IPictureHistory<TPicture>,
	by: number,
): IPictureHistory<TPicture> => {
	let now = history;

	for (let left = Math.abs(by); left > 0; left--) {
		now = by < 0 ? undone(now) : redone(now);
	}

	return now;
};

/** One pattern that was in hand before, or was gone back from, and how many steps off it is. */
export interface INearStep {
	picture: IPatternPicture;
	/** Less than 0 for back. */
	by: number;
}

/**
 * The patterns nearest the one in hand in its history, each way, the nearest first: those that
 * look different, so not a step that only made it move. It stops at a grid, which is no pattern
 * to go back to.
 */
export const nearStepsOf = (
	{ past, picture, future }: Pick<IPictureHistory, "past" | "picture" | "future">,
	most: number,
): { earlier: INearStep[]; later: INearStep[] } => {
	const lookOf = ({ settings, width, height }: IPatternPicture) =>
		JSON.stringify([settings, width, height]);
	const nearestOf = (pictures: IPatternPicture[], way: 1 | -1) => {
		const found: INearStep[] = [];
		let last = lookOf(picture);

		for (const [index, one] of pictures.entries()) {
			if (found.length === most || one.grid.enabled) {
				break;
			}

			const look = lookOf(one);

			if (look !== last) {
				found.push({ picture: one, by: way * (index + 1) });
				last = look;
			}
		}

		return found;
	};

	return { earlier: nearestOf([...past].reverse(), -1), later: nearestOf(future, 1) };
};

/**
 * The patterns page's, here while the app is open (the editor is a click away and back) and kept
 * for the tab, so it's there when the page is loaded again too (`tabSteps.ts`).
 */
export const pageHistory = keepOnHotReload("patternPageHistory", () => ({
	history: null as IPictureHistory | null,
	/** The pattern as the link opened here had it, for Back to link. */
	linked: null as IPatternPicture | null,
}));

/** The history with a pattern that was arrived at, as a step of its own from the one in hand. */
export const arrivedAt = <TPicture>(
	{ past, picture: before }: IPictureHistory<TPicture>,
	picture: TPicture,
): IPictureHistory<TPicture> => ({
	past: [...past, before].slice(-MOST_STEPS),
	picture,
	future: [],
	step: null,
});

/**
 * The history that opens on this picture: the one from before when it led here, else that one with
 * this as a step of its own, so what was in hand is an undo back; a new one where there's none.
 */
export const historyFor = (
	picture: IPatternPicture,
	{ history }: { history: IPictureHistory | null },
): IPictureHistory => {
	if (!history) {
		return startHistory(picture);
	}

	return patternToLink(history.picture) === patternToLink(picture)
		? history
		: arrivedAt(history, picture);
};
