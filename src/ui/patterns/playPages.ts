import type { TIconName } from "../kit";

export type TPlayAddress = "/patterns/overprint" | "/patterns/explore" | "/patterns/slice";

interface IPlayPage {
	id: "overprint" | "explore" | "slice";
	name: string;
	address: TPlayAddress;
	icon: TIconName;
	/** What one does there, in a few words: the menu is as wide as the longest. */
	line: string;
	/** What it does with a pattern the generator hands it. */
	takesIn: string;
}

/**
 * The pages that do something else with patterns than the generator and the pattern editor do, which are named beside
 * each other wherever one leads to the others: in their own top bars, in the generator, on the
 * patterns' start page.
 */
export const PLAY_PAGES: IPlayPage[] = [
	{
		id: "overprint",
		name: "Overprint",
		address: "/patterns/overprint",
		icon: "droplet",
		line: "Print one over another",
		takesIn: "Printed in one ink, over others",
	},
	{
		id: "explore",
		name: "Explore",
		address: "/patterns/explore",
		icon: "zoomIn",
		line: "Find more like it",
		takesIn: "With others like it round it",
	},
	{
		id: "slice",
		name: "Slice",
		address: "/patterns/slice",
		icon: "cut",
		line: "Cut one open with another",
		takesIn: "Whole, ready to be cut",
	},
];

/** The two pages a pattern is made on, which the menu of names has first. */
export const MAKING_PAGES = [
	{
		id: "generator",
		name: "Pattern generator",
		address: "/patterns/generator",
		icon: "wand",
		line: "Pick a pattern and its colors",
	},
	{
		id: "editor",
		name: "Pattern editor",
		address: "/patterns/editor",
		icon: "sliders",
		line: "Every setting, and motion",
	},
] as const satisfies (Pick<IPlayPage, "name" | "icon" | "line"> & {
	id: string;
	address: string;
})[];
