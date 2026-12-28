import { type TSlice } from "#/doc/slice/sliceSchema";
import { APP_NAME } from "#/lib/app";
import { SLICE_KEY } from "#/lib/keptSlice";

import type { ITabSteps } from "../keeping/tabSteps";
import { changedIn } from "../patterns/pictureHistory";
import { playInHand } from "../patterns/playInHand";

import { sliceFromLink, sliceToLink } from "./sliceLink";

export type TSliceInHand = ITabSteps<TSlice>;

export const {
	page: slicePage,
	last: lastSlice,
	opening: openingSlice,
	keep: keepSlice,
	linkInHand: sliceLinkInHand,
	startAnew: startSliceAnew,
} = playInHand<TSlice>({
	name: "slicePage",
	key: SLICE_KEY,
	stepsKey: `${APP_NAME.toLowerCase()}:sliceSteps`,
	toLink: sliceToLink,
	fromLink: sliceFromLink,
});

/** What differs between two pictures, by name. */
export const changedBetweenSlices = (from: TSlice, to: TSlice) => changedIn("slice", from, to);
