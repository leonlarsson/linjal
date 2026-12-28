import type { TIconName } from "../kit";

/** What can be out by the bar, one at a time. */
export type TShelf = "kinds" | "examples" | "finish" | "motion";

interface IShelfButton<TId extends TShelf> {
	id: TId;
	name: string;
	icon: TIconName;
	/** What's there, as its tooltip says it. */
	hint: string;
}

/** The kinds, which the pattern's name opens where that's shown. */
export const KINDS_SHELF: IShelfButton<"kinds"> = {
	id: "kinds",
	name: "Patterns",
	icon: "wand",
	hint: "Every kind of pattern",
};

/** Those beside the pattern's name. */
export const SHELVES: IShelfButton<Exclude<TShelf, "kinds">>[] = [
	{ id: "examples", name: "Examples", icon: "image", hint: "Ready-made patterns to start from" },
	{
		id: "finish",
		name: "Finish",
		icon: "spray",
		hint: "Make it look printed, worn or on a screen",
	},
	{ id: "motion", name: "Motion", icon: "film", hint: "Make it move" },
];

/** The id of whichever is out, which the button that opened it names. */
export const SHELF_ID = "pattern-shelf";
