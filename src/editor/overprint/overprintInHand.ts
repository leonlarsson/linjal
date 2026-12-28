import type { TOverprint } from "#/doc/print/overprint";
import { APP_NAME } from "#/lib/app";
import { forgetHash } from "#/lib/forgetHash";
import { keepOnHotReload } from "#/lib/hot";
import { PRINT_KEY } from "#/lib/keptPrint";

import { linkIfAny, setAside, stepsWithout } from "../keeping/startAnew";
import { type ITabSteps, keepStepsIn, readStepsIn } from "../keeping/tabSteps";
import { patternBrought } from "../patterns/patternBrought";
import {
	arrivedAt,
	changedIn,
	type IPictureHistory,
	startHistory,
} from "../patterns/pictureHistory";

import { overprintFromLink, overprintToLink } from "./overprintLink";
import { firstOverprint, OFFERED_PRINTS } from "./overprints";

/**
 * The print in hand, as the overprint page opens on it: the one a link holds, else this tab's with
 * its undo steps, else the one this browser showed last, else the one a newcomer is offered.
 */

/** Under the app's name, as everything it keeps is, so Delete everything finds them. */
const STEPS_KEY = `${APP_NAME.toLowerCase()}:overprintSteps`;
/** The last print that broke the page, once it's let go of. */
const SET_ASIDE_KEY = `${APP_NAME.toLowerCase()}:overprintSetAside`;

export type TPrintInHand = ITabSteps<TOverprint>;

/** The page's while the app is open: the editor or the generator is a click away and back. */
export const overprintPage = keepOnHotReload("overprintPage", () => ({
	history: null as IPictureHistory<TOverprint> | null,
	linked: null as TOverprint | null,
}));

/** What differs between two prints, by name: an ink's color and where it lies are apart. */
export const changedBetweenPrints = (from: TOverprint, to: TOverprint): string[] => {
	const { inks: fromInks, ...fromSheet } = from;
	const { inks: toInks, ...toSheet } = to;
	const isSameList =
		fromInks.length === toInks.length && fromInks.every(({ id }, at) => id === toInks[at].id);

	return [
		...changedIn("sheet", fromSheet, toSheet),
		...(isSameList
			? fromInks.flatMap((ink, at) => changedIn(`inks.${ink.id}`, ink, toInks[at]))
			: ["inks"]),
	];
};

export const lastOverprint = () => {
	try {
		return overprintFromLink(window.localStorage.getItem(PRINT_KEY) ?? "");
	} catch {
		return null;
	}
};

const inHandNow = (): TPrintInHand | null => {
	if (overprintPage.history) {
		return { history: overprintPage.history, linked: overprintPage.linked };
	}

	const last = readStepsIn(STEPS_KEY, overprintFromLink);

	if (last) {
		return last;
	}

	const print = lastOverprint();

	return print && { history: startHistory(print), linked: null };
};

/**
 * What the page opens on. What was in hand is an undo back from what a link brings, and stays where
 * the link holds no print (`isUnreadable`).
 */
export const openingPrint = (hash: string): TPrintInHand & { isUnreadable: boolean } => {
	const inHand = inHandNow();
	const linked = hash.length > 1 ? overprintFromLink(hash) : null;

	if (!linked) {
		const opening = inHand ?? { history: startHistory(firstOverprint()), linked: null };

		return { ...opening, isUnreadable: hash.length > 1 };
	}

	const isInHand = inHand && overprintToLink(inHand.history.picture) === overprintToLink(linked);

	return {
		history: !inHand
			? startHistory(linked)
			: isInHand
				? inHand.history
				: arrivedAt(inHand.history, linked),
		linked,
		isUnreadable: false,
	};
};

/** Keeps the print for the next visit, and the steps to it for this tab. */
export const keepOverprint = (inHand: TPrintInHand) => {
	try {
		window.localStorage.setItem(PRINT_KEY, overprintToLink(inHand.history.picture));
	} catch {
		// A browser that keeps nothing opens the page on the print it offers instead.
	}

	keepStepsIn(STEPS_KEY, inHand, overprintToLink);
};

/** The link of the print the page has, or had when it broke. */
export const printLinkInHand = () => {
	const inHand = inHandNow();

	return inHand && linkIfAny(inHand.history.picture, overprintToLink);
};

/**
 * The way out for a page whose print can't be drawn, as `startWithNewPattern()` is for a pattern:
 * one that's offered takes its place, those before it stay an undo away, and its link is set aside.
 */
export const startWithNewPrint = () => {
	const broken = printLinkInHand();
	setAside(SET_ASIDE_KEY, broken);
	const { print } =
		OFFERED_PRINTS.find((one) => overprintToLink(one.print) !== broken) ?? OFFERED_PRINTS[0];
	const steps = stepsWithout(
		broken,
		inHandNow() ?? { history: null, linked: null },
		print,
		overprintToLink,
	);
	Object.assign(overprintPage, steps);
	patternBrought.picture = null;
	keepOverprint(steps);
	forgetHash();
};
