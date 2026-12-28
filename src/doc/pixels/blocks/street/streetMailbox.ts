import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STREET_MAILBOX: IBlockRecipe = {
	id: "street-mailbox",
	name: "Mailbox",
	tags: "post letters pillar box red street",
	outline: 0.8,
	picks: { paint: "brick|cloth" },
	parts: [
		{ part: "tube", of: "metal", shade: 1.6, size: [13, 3] },
		{ part: "tube", of: "$paint", shade: 3.6, at: [0, 3], size: [11, 16] },
		{ part: "ball", of: "$paint", shade: 4.2, at: [0, 19], size: [14, 7], keeps: "top" },
		{ part: "box", of: "$paint", shade: 3, at: [0, 18], size: [14, 1] },
		{ part: "box", of: "metal", shade: 0, at: [0, 15], size: [7, 1] },
		{ part: "box", of: "stone", shade: 7, at: [0, 9], size: [5, 4], isFlat: true },
		{ part: "box", of: "stone", shade: 4, at: [0, 11], size: [3, 1], isFlat: true },
	],
};
