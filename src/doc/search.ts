import type { TShape } from "./schema";

/**
 * What a search for a layer looks in: its name, for a text the words it says, and
 * for a pixel picture the names of its own layers.
 */
export const searchTextOf = ({ name, text, pixels }: TShape) =>
	[name, text?.content, ...(pixels?.layers ?? []).map((layer) => layer.name)]
		.filter((part) => part !== undefined)
		.join(" ");
