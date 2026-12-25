import type { TIconName } from "./kit";

export type TPlayAddress = "/patterns/overprint" | "/patterns/explore" | "/patterns/slice";

interface IPlayPage {
	id: "overprint" | "explore" | "slice";
	name: string;
	address: TPlayAddress;
	icon: TIconName;
	/** What it is, in a line. */
	line: string;
	/** And in a few words, on its sign on the patterns' start page. */
	onSign: string;
	/** What it does with a pattern the generator hands it. */
	takesIn: string;
}

/**
 * The pages that do something else with patterns than the generator does, which are named beside
 * each other wherever one leads to the others: in their own top bars, in the generator, on the
 * patterns' start page.
 */
export const PLAY_PAGES: IPlayPage[] = [
	{
		id: "overprint",
		name: "Overprint",
		address: "/patterns/overprint",
		icon: "droplet",
		line: "Patterns printed over each other in see-through inks.",
		onSign: "Print one pattern over another.",
		takesIn: "Printed in one ink, over others",
	},
	{
		id: "explore",
		name: "Explore",
		address: "/patterns/explore",
		icon: "zoomIn",
		line: "Go into a pattern, and find others like it round it.",
		onSign: "Go into a pattern and find more like it.",
		takesIn: "With others like it round it",
	},
	{
		id: "slice",
		name: "Slice",
		address: "/patterns/slice",
		icon: "cut",
		line: "Draw a line across a pattern, and another opens there.",
		onSign: "Cut one open with another.",
		takesIn: "Whole, ready to be cut",
	},
];
