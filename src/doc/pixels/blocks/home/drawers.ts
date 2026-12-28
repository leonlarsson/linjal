import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DRAWERS: IBlockRecipe = {
	id: "drawers",
	name: "Chest of drawers",
	tags: "dresser bureau clothes",
	outline: 0.9,
	parts: [
		{ part: "box", of: "wood", shade: 2.8, at: [-9, 0], size: [3, 3], isMirrored: true },
		{ part: "box", of: "wood", shade: 3.2, at: [0, 2], size: [22, 18] },
		{ part: "box", of: "wood", shade: 5, at: [0, 20], size: [26, 2] },
		{
			part: "box",
			of: "wood",
			shade: 4.8,
			at: [0, 3],
			size: [18, 5],
			repeat: { times: 3, by: [0, 6] },
		},
		{
			part: "pixels",
			at: [0, 5],
			of: "light",
			rows: ["55........66"],
			repeat: { times: 3, by: [0, 6] },
		},
	],
};
