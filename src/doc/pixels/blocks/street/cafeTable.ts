import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CAFE_TABLE: IBlockRecipe = {
	id: "cafe-table",
	name: "Café table with parasol",
	tags: "cafe terrace umbrella chairs restaurant coffee",
	outline: 0.5,
	picks: { shade: "bloom|cloth|leaf|sand" },
	parts: [
		{ part: "tube", of: "wood", shade: 4, size: [2, 34] },
		{ part: "box", of: "metal", shade: 2, size: [9, 2] },
		{ part: "bar", of: "metal", shade: 2.4, from: [-15, 0], to: [-15, 15], isMirrored: true },
		{ part: "bar", of: "metal", shade: 2.4, from: [-9, 0], to: [-9, 7], isMirrored: true },
		{ part: "box", of: "wood", shade: 4.6, at: [-12, 7], size: [8, 2], isMirrored: true },
		{ part: "box", of: "wood", shade: 4, at: [-15, 11], size: [2, 5], isMirrored: true },
		{ part: "box", of: "stone", shade: 6.4, at: [0, 10], size: [16, 2], faces: [0, -0.3] },
		{ part: "pixels", of: "stone", shade: 7, at: [-4, 12], rows: ["444.", "4444", "444."] },
		{
			part: "pixels",
			at: [4, 12],
			rows: ["b", "l", "s", "s"],
			key: { b: ["bloom", 5], l: ["leaf", 4], s: ["sky", 5] },
		},
		{
			part: "shape",
			of: "$shade",
			texture: "striped",
			faces: [0, -0.4],
			points: [
				[-19, 26],
				[-10, 34],
				[0, 37],
				[10, 34],
				[19, 26],
			],
		},
		{
			part: "ball",
			of: "$shade",
			shade: 2.6,
			at: [-16, 26],
			size: [7, 4],
			keeps: "bottom",
			repeat: { times: 5, by: [8, 0] },
		},
		{ part: "ball", of: "light", shade: 5, at: [0, 38], size: [3, 3] },
	],
};
