import type { TSlice } from "#/doc/slice";
import { APP_NAME } from "#/lib/app";
import { keepOnHotReload } from "#/lib/hot";
import { SLICE_KEY } from "#/lib/keptSlice";

import { arrivedAt, changedIn, type IPictureHistory, startHistory } from "./pictureHistory";
import { sliceFromLink, sliceToLink } from "./sliceLink";
import { type ITabSteps, keepStepsIn, readStepsIn } from "./tabSteps";

/**
 * The picture in hand, as Slice opens on it: the one a link holds, else this tab's with its undo
 * steps, else the one this browser showed last, else the one a newcomer sees.
 */

/** Under the app's name, as everything it keeps is, so Delete everything finds them. */
const STEPS_KEY = `${APP_NAME.toLowerCase()}:sliceSteps`;

export type TSliceInHand = ITabSteps<TSlice>;

/** The page's while the app is open: the editor or the generator is a click away and back. */
export const slicePage = keepOnHotReload("slicePage", () => ({
	history: null as IPictureHistory<TSlice> | null,
	linked: null as TSlice | null,
}));

/** What differs between two pictures, by name. */
export const changedBetweenSlices = (from: TSlice, to: TSlice) => changedIn("slice", from, to);

export const lastSlice = () => {
	try {
		return sliceFromLink(window.localStorage.getItem(SLICE_KEY) ?? "");
	} catch {
		return null;
	}
};

const inHandNow = (): TSliceInHand | null => {
	if (slicePage.history) {
		return { history: slicePage.history, linked: slicePage.linked };
	}
	const last = readStepsIn(STEPS_KEY, sliceFromLink);
	if (last) {
		return last;
	}
	const slice = lastSlice();
	return slice && { history: startHistory(slice), linked: null };
};

/**
 * What the page opens on; null for someone new, whose first picture takes the shape of the room.
 * What was in hand is an undo back from what a link brings, and stays where the link holds no
 * picture (`isUnreadable`).
 */
export const openingSlice = (
	hash: string,
): { inHand: TSliceInHand | null; isUnreadable: boolean } => {
	const inHand = inHandNow();
	const linked = hash.length > 1 ? sliceFromLink(hash) : null;
	if (!linked) {
		return { inHand, isUnreadable: hash.length > 1 };
	}
	const isInHand = inHand && sliceToLink(inHand.history.picture) === sliceToLink(linked);
	return {
		inHand: {
			history: !inHand
				? startHistory(linked)
				: isInHand
					? inHand.history
					: arrivedAt(inHand.history, linked),
			linked,
		},
		isUnreadable: false,
	};
};

/** Keeps the picture for the next visit, and the steps to it for this tab. */
export const keepSlice = (inHand: TSliceInHand) => {
	try {
		window.localStorage.setItem(SLICE_KEY, sliceToLink(inHand.history.picture));
	} catch {
		// A browser that keeps nothing opens the page on its first picture instead.
	}
	keepStepsIn(STEPS_KEY, inHand, sliceToLink);
};
