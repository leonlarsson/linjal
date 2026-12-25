import type { LinkProps } from "@tanstack/react-router";

import type { TSignId } from "./Signs";

export interface IMode {
	/** Its sign. */
	id: TSignId;
	name: string;
	about: string;
	/** The page's own address, or null until there is one: its sign then says it's coming. */
	to: LinkProps["to"] | null;
}

/**
 * What there is to do with patterns on a page of its own, each a sign along the foot of the first
 * screen. With none here the row isn't there, and the print has its room.
 */
export const MODES: IMode[] = [
	{
		id: "overprint",
		name: "Overprint",
		about: "Print one pattern over another.",
		to: "/patterns/overprint",
	},
	{
		id: "explore",
		name: "Explore",
		about: "Go into a pattern and find more like it.",
		to: "/patterns/explore",
	},
	{
		id: "slice",
		name: "Slice",
		about: "Cut one open with another.",
		to: "/patterns/slice",
	},
];
