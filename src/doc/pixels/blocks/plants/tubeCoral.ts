import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TUBE_CORAL: IBlockRecipe = {
	id: "tube-coral",
	name: "Tube coral",
	tags: "reef sea ocean underwater sponge",
	picks: { hue: "light|cloth|bloom" },
	parts: [
		{ part: "tube", of: "$hue", shade: 3, at: [-6, 0], size: [4, 13], top: 6, lean: -3 },
		{ part: "ball", of: "$hue", shade: 0.8, at: [-9, 13], size: [5, 2.6] },
		{ part: "tube", of: "$hue", shade: 3.8, at: [6, 0], size: [4, 15], top: 6, lean: 3 },
		{ part: "ball", of: "$hue", shade: 0.8, at: [9, 15], size: [5, 2.6] },
		{ part: "tube", of: "$hue", shade: 4, size: [5, 20], top: 7 },
		{ part: "ball", of: "$hue", shade: 0.8, at: [0, 20], size: [6, 3] },
		{ part: "tube", of: "$hue", shade: 4.4, at: [-3, 0], size: [3, 9], top: 5, lean: -1 },
		{ part: "ball", of: "$hue", shade: 1, at: [-4, 9], size: [4, 2.4] },
		{ part: "tube", of: "$hue", shade: 4.8, at: [4, 0], size: [3, 7], top: 5, lean: 1 },
		{ part: "ball", of: "$hue", shade: 1, at: [5, 7], size: [4, 2.4] },
		{ part: "rock", of: "stone", shade: 3.6, size: [20, 4] },
	],
};
