import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BUS_STOP: IBlockRecipe = {
	id: "bus-stop",
	name: "Bus stop",
	tags: "shelter wait public transport bench glass",
	outline: 0.4,
	parts: [
		{ part: "box", of: "sky", shade: 5.4, at: [0, 5], size: [38, 19], isFlat: true },
		{ part: "bar", of: "sky", shade: 7, from: [-12, 7], to: [-2, 22], thick: 3 },
		{ part: "bar", of: "sky", shade: 7, from: [6, 6], to: [16, 21], thick: 1 },
		{ part: "box", of: "metal", shade: 3, at: [-19, 0], size: [2, 27], isMirrored: true },
		{ part: "box", of: "metal", shade: 3.4, at: [6, 0], size: [2, 26] },
		{ part: "box", of: "wood", shade: 4.6, at: [-7, 7], size: [20, 2] },
		{
			part: "box",
			of: "metal",
			shade: 2,
			at: [-15, 0],
			size: [1, 7],
			repeat: { times: 2, by: [16, 0] },
		},
		{ part: "box", of: "bloom|light|leaf", shade: 4.6, at: [13, 8], size: [9, 13] },
		{ part: "box", of: "stone", shade: 7, at: [13, 10], size: [5, 4], isFlat: true },
		{ part: "box", of: "cloth", shade: 4, at: [0, 26], size: [46, 3] },
		{ part: "tube", of: "metal", shade: 3, at: [28, 0], size: [2, 34] },
		{ part: "ball", of: "cloth", shade: 4, at: [28, 34], size: [11, 11] },
		{
			part: "pixels",
			of: "stone",
			shade: 7,
			at: [28.5, 32],
			rows: ["444444.", "4c4c4c4", "4444444", "4444444", ".4...4."],
			key: { c: ["cloth", 3] },
		},
	],
};
