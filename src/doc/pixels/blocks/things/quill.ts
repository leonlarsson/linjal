import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const QUILL: IBlockRecipe = {
	id: "quill",
	name: "Quill and ink",
	tags: "write feather pen",
	outline: 1,
	parts: [
		{
			part: "pixels",
			at: [4, 6],
			of: "stone",
			rows: [
				".........666",
				".......66677",
				"......666776",
				".....6667766",
				"....6667766.",
				"...66677666.",
				"...6667766..",
				"..6667766...",
				"..667766....",
				"..67766.....",
				"..776.......",
				".77.........",
				".7..........",
			],
		},
		{ part: "tube", of: "cloth", shade: 2, at: [-3, 0], size: [12, 8], top: 9 },
		{ part: "tube", of: "cloth", shade: 3.4, at: [-3, 8], size: [7, 2] },
		{ part: "pixels", at: [0, 2], of: "sky", rows: ["6", "6"] },
	],
};
