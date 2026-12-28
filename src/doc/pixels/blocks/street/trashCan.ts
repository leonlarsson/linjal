import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TRASH_CAN: IBlockRecipe = {
	id: "trash-can",
	name: "Trash can",
	tags: "garbage bin alley dustbin metal rubbish",
	outline: 0.8,
	parts: [
		{ part: "tube", texture: "corrugated", size: [11, 14], top: 13 },
		{ part: "ring", of: "metal", shade: 3, at: [-7, 9], size: [4, 4], isMirrored: true },
		{ part: "box", of: "metal", shade: 5, at: [0, 13], size: [15, 2] },
		{ part: "ball", of: "metal", shade: 4.4, at: [0, 15], size: [13, 6], keeps: "top" },
		{ part: "box", of: "metal", shade: 3, at: [0, 18], size: [4, 2] },
	],
};
