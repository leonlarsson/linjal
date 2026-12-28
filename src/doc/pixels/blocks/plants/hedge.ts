import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HEDGE: IBlockRecipe = {
	id: "hedge",
	name: "Hedge",
	tags: "garden wall clipped box green",
	parts: [
		{
			part: "box",
			of: "leaf",
			shade: 3,
			texture: "leaves",
			size: [32, 13],
			round: 1,
			isFlat: true,
		},
		{ part: "crown", of: "leaf", shade: 4.6, at: [-8, 13], size: [18, 6], leaf: 1 },
		{ part: "crown", of: "leaf", shade: 4.6, at: [8, 13], size: [18, 6], leaf: 1 },
	],
};
