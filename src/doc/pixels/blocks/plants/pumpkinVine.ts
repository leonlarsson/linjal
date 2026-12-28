import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PUMPKIN_VINE: IBlockRecipe = {
	id: "pumpkin-vine",
	name: "Pumpkin patch",
	tags: "halloween autumn farm squash",
	outline: 0.3,
	parts: [
		{ part: "bar", of: "leaf", shade: 3, from: [-14, 2], to: [13, 2], thick: 1, sag: -3 },
		{ part: "ball", of: "brick", shade: 4, at: [-5.5, 6], size: [9, 11] },
		{ part: "ball", of: "brick", shade: 4.8, at: [5.5, 6], size: [9, 11] },
		{ part: "ball", of: "brick", shade: 4.4, at: [-2.5, 6], size: [8, 12] },
		{ part: "ball", of: "brick", shade: 5, at: [2.5, 6], size: [8, 12] },
		{ part: "ball", of: "brick", shade: 5, at: [0.5, 6], size: [5, 12] },
		{ part: "pixels", of: "leaf", at: [0, 11], rows: [".33", ".3.", "23."] },
		{
			part: "pixels",
			of: "leaf",
			at: [-11, 1],
			rows: ["..45..", "345554", "455655", "345554", ".3443.", "...3.."],
		},
		{ part: "pixels", of: "leaf", at: [12, 0], rows: [".5655.", "455665", ".4555.", "..44.."] },
		{ part: "pixels", of: "light", at: [-7, 0], rows: ["6.6", "565", ".4."] },
	],
};
