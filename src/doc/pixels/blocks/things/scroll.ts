import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SCROLL: IBlockRecipe = {
	id: "scroll",
	name: "Scroll",
	tags: "parchment paper spell letter",
	outline: 1.1,
	parts: [
		{ part: "box", of: "sand", shade: 5.4, at: [0, 2], size: [13, 13], isFlat: true },
		{ part: "bar", of: "sand", shade: 5, from: [-8, 15], to: [8, 15], thick: 4 },
		{ part: "bar", of: "sand", shade: 5, from: [-8, 2], to: [8, 2], thick: 4 },
		{
			part: "pixels",
			at: [0, 5],
			of: "wood",
			rows: [
				"1111.11.1",
				".........",
				"11.111.11",
				".........",
				"111.11...",
				".........",
				"11.111...",
			],
		},
		{ part: "pixels", at: [4, 4], of: "bloom", rows: ["44", "33"] },
	],
};
