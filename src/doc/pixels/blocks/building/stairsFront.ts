import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STAIRS_FRONT: IBlockRecipe = {
	id: "stairs-front",
	name: "Front steps",
	tags: "stairs porch entrance stoop",
	outline: 0.4,
	parts: [
		{ part: "box", texture: "stone-blocks", shade: 3.6, size: [32, 4], isFlat: true },
		{
			part: "box",
			texture: "stone-blocks",
			shade: 3.6,
			at: [0, 4],
			size: [26, 4],
			isFlat: true,
		},
		{
			part: "box",
			texture: "stone-blocks",
			shade: 3.6,
			at: [0, 8],
			size: [20, 4],
			isFlat: true,
		},
		{ part: "box", of: "stone", shade: 5.2, at: [0, 3], size: [32, 2], faces: [0, -0.3] },
		{ part: "box", of: "stone", shade: 5.2, at: [0, 7], size: [26, 2], faces: [0, -0.3] },
		{ part: "box", of: "stone", shade: 5.2, at: [0, 11], size: [20, 2], faces: [0, -0.3] },
	],
};
