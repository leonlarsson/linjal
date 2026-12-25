import type { TOverprint } from "#/doc/overprint";
import { APP_NAME } from "#/lib/app";
import { keepOnHotReload } from "#/lib/hot";
import { PRINT_KEY } from "#/lib/keptPrint";

import { overprintFromLink, overprintToLink } from "./overprintLink";
import { firstOverprint } from "./overprints";
import { arrivedAt, changedIn, type IPictureHistory, startHistory } from "./pictureHistory";

/**
 * The print in hand, as the overprint page opens on it: the one a link holds, else this tab's with
 * its undo steps, else the one this browser showed last, else the one a newcomer is offered.
 */

/** Under the app's name, as everything it keeps is, so Delete everything finds them. */
const STEPS_KEY = `${APP_NAME.toLowerCase()}:overprintSteps`;

/** How many steps to each side a tab keeps for when the page is loaded again. */
const STEPS_KEPT = 20;

export interface IPrintInHand {
	history: IPictureHistory<TOverprint>;
	/** The print as the link opened here had it, for Back to link. */
	linked: TOverprint | null;
}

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

const read = (storage: "localStorage" | "sessionStorage", key: string) => {
	try {
		return window[storage].getItem(key) ?? "";
	} catch {
		return "";
	}
};

const write = (storage: "localStorage" | "sessionStorage", key: string, text: string) => {
	try {
		window[storage].setItem(key, text);
	} catch {
		// A browser that keeps nothing opens the page on the print it offers instead.
	}
};

const stepsInTab = (): IPrintInHand | null => {
	try {
		const kept = Object(JSON.parse(read("sessionStorage", STEPS_KEY) || "null"));
		const readOne = (link: unknown) => (typeof link === "string" ? overprintFromLink(link) : null);
		const readAll = (links: unknown) =>
			(Array.isArray(links) ? links : []).map(readOne).filter((print) => print !== null);
		const picture = readOne(kept.picture);
		return (
			picture && {
				history: {
					past: readAll(kept.past),
					picture,
					future: readAll(kept.future),
					step: null,
				},
				linked: readOne(kept.linked),
			}
		);
	} catch {
		return null;
	}
};

export const lastOverprint = () => overprintFromLink(read("localStorage", PRINT_KEY));

const inHandNow = (): IPrintInHand | null => {
	if (overprintPage.history) {
		return { history: overprintPage.history, linked: overprintPage.linked };
	}
	const last = stepsInTab();
	if (last) {
		return last;
	}
	const print = lastOverprint();
	return print && { history: startHistory(print), linked: null };
};

/** What the page opens on. What was in hand is an undo back from what a link brings. */
export const openingPrint = (hash: string): IPrintInHand => {
	const inHand = inHandNow();
	const linked = hash.length > 1 ? overprintFromLink(hash) : null;
	if (!linked) {
		return inHand ?? { history: startHistory(firstOverprint()), linked: null };
	}
	const isInHand = inHand && overprintToLink(inHand.history.picture) === overprintToLink(linked);
	return {
		history: !inHand
			? startHistory(linked)
			: isInHand
				? inHand.history
				: arrivedAt(inHand.history, linked),
		linked,
	};
};

/** Keeps the print for the next visit, and the steps to it for this tab. */
export const keepOverprint = ({ history, linked }: IPrintInHand) => {
	const picture = overprintToLink(history.picture);
	write("localStorage", PRINT_KEY, picture);
	write(
		"sessionStorage",
		STEPS_KEY,
		JSON.stringify({
			picture,
			past: history.past.slice(-STEPS_KEPT).map(overprintToLink),
			future: history.future.slice(0, STEPS_KEPT).map(overprintToLink),
			linked: linked && overprintToLink(linked),
		}),
	);
};
