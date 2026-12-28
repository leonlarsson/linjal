import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SPELLBOOK_ROW: IBlockRecipe = {
	id: "spellbook-row",
	name: "Spellbooks",
	tags: "books row library shelf magic",
	outline: 0,
	picks: {
		firstBook: "cloth|brick|leaf",
		secondBook: "bloom|pine|water",
		thirdBook: "brick|cloth|sand",
	},
	parts: [
		{ part: "tube", of: "$firstBook", shade: 3.6, at: [-11, 0], size: [3, 7] },
		{ part: "tube", of: "$secondBook", shade: 3.4, at: [-8, 0], size: [3, 6] },
		{ part: "tube", of: "$thirdBook", shade: 3.8, at: [-5, 0], size: [2, 7] },
		{ part: "tube", of: "sand", shade: 4, at: [-3, 0], size: [2, 5], chance: 0.7 },
		{ part: "tube", of: "$firstBook", shade: 2.8, at: [0, 0], size: [3, 7] },
		{ part: "bar", of: "$secondBook", shade: 4, from: [3.5, 0], to: [5.5, 6], thick: 2 },
		{ part: "tube", of: "$thirdBook", shade: 3, at: [8, 0], size: [3, 6], chance: 0.8 },
		{ part: "tube", of: "$firstBook", shade: 4, at: [11, 0], size: [3, 7], chance: 0.8 },
		{ part: "box", of: "light", shade: 5, at: [-11, 5], size: [1, 1] },
		{
			part: "box",
			of: "light",
			shade: 5,
			at: [0, 2],
			size: [1, 1],
			repeat: { times: 2, by: [0, 3] },
		},
	],
};
