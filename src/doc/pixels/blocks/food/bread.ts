import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BREAD: IBlockRecipe = {
	id: "bread",
	name: "Bread",
	tags: "loaf bakery",
	outline: 1.2,
	parts: [
		{ part: "box", of: "wood", shade: 4.2, size: [22, 7], round: 3 },
		{ part: "ball", of: "wood", shade: 4.6, at: [0, 4], size: [22, 15], keeps: "top" },
		{
			part: "pixels",
			at: [0, 5],
			of: "sand",
			rows: ["...66...66...66", "..66...66...66.", ".66...66...66..", "66...66...66..."],
		},
	],
};
