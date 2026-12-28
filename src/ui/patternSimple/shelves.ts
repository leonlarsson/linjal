import type { TIconName } from "../kit";

/** What can be out by the bar, one at a time. */
export type TShelf = "kinds" | "examples" | "finish" | "motion";

/** Those beside the pattern's name, which opens its kinds itself. */
export const SHELVES: { id: Exclude<TShelf, "kinds">; name: string; icon: TIconName }[] = [
	{ id: "examples", name: "Examples", icon: "image" },
	{ id: "finish", name: "Finish", icon: "spray" },
	{ id: "motion", name: "Motion", icon: "film" },
];

/** The id of whichever is out, which the button that opened it names. */
export const SHELF_ID = "pattern-shelf";
