import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TRAFFIC_CONE: IBlockRecipe = {
	id: "traffic-cone",
	name: "Traffic cone",
	tags: "road work orange pylon",
	outline: 0.7,
	parts: [
		{ part: "box", of: "brick", shade: 3.4, size: [14, 2], round: 0.5 },
		{ part: "tube", of: "brick", shade: 5, at: [0, 2], size: [10, 13], top: 2 },
		{ part: "tube", of: "stone", shade: 6.4, at: [0, 4], size: [9, 3], top: 7 },
		{ part: "tube", of: "stone", shade: 6.4, at: [0, 9], size: [6, 3], top: 4 },
	],
};
