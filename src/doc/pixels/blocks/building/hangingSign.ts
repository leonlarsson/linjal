import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HANGING_SIGN: IBlockRecipe = {
	id: "hanging-sign",
	name: "Hanging sign",
	tags: "tavern shop inn board mug",
	floats: true,
	outline: 0.4,
	parts: [
		{ part: "tube", of: "metal", shade: 2, at: [-11, 6], size: [2, 14] },
		{ part: "box", of: "metal", shade: 2.4, at: [0, 17], size: [22, 2] },
		{ part: "bar", of: "metal", shade: 2, from: [-10, 9], to: [-3, 17] },
		{
			part: "bar",
			of: "metal",
			shade: 3,
			from: [-3, 13],
			to: [-3, 17],
			repeat: { times: 2, by: [10, 0] },
		},
		{ part: "box", texture: "planks", shade: 4.6, at: [2, 0], size: [17, 14], round: 3 },
		{
			part: "pixels",
			at: [2, 3],
			rows: [".6666...", "666666..", "5555544.", "55555.4.", "55555.4.", "4444444.", "44444..."],
			key: { 6: ["sky", 7], 5: ["light", 4], 4: ["light", 2] },
		},
	],
};
