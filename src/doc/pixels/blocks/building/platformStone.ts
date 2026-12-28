import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PLATFORM_STONE: IBlockRecipe = {
	id: "platform-stone",
	name: "Stone platform",
	tags: "ledge jump game floating",
	floats: true,
	outline: 0.6,
	parts: [
		{ part: "rock", of: "stone", shade: 3, at: [-9, 0], size: [10, 6] },
		{ part: "box", texture: "stone-blocks", at: [0, 4], size: [32, 7] },
		{ part: "box", of: "stone", shade: 5.6, at: [0, 10], size: [34, 3] },
		{ part: "pixels", of: "stone", at: [5, 4], rows: ["2...", ".2..", ".22.", "...2", "...2"] },
	],
};
