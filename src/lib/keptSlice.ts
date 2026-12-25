import { keptStill } from "./keptStill";

/** The slice in hand, as a small picture for the page's first paint: all of it, however it's shaped. */
export const {
	key: SLICE_KEY,
	stillId: SLICE_STILL_ID,
	script: KEPT_SLICE_SCRIPT,
	keep: keepSlicePicture,
} = keptStill({
	name: "slice",
	stillId: "slice-still",
	style: "inset:0;width:100%;height:100%;translate:none;object-fit:contain",
});
