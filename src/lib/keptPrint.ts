import { keptStill } from "./keptStill";

/** The overprint in hand, as a small picture for the page's first paint. */
export const {
	key: PRINT_KEY,
	stillId: PRINT_STILL_ID,
	script: KEPT_PRINT_SCRIPT,
	keep: keepPrintPicture,
} = keptStill({ name: "overprint", stillId: "print-still" });
