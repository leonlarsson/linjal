import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BEAM: IBlockRecipe = {
	id: "beam",
	name: "Beam",
	tags: "wood timber support post brace",
	outline: 0.6,
	parts: [
		{
			part: "bar",
			of: "wood",
			shade: 3,
			from: [-17, 16],
			to: [-8, 26],
			thick: 3,
			isMirrored: true,
		},
		{ part: "box", texture: "bark", shade: 4, at: [-18, 0], size: [4, 26], isMirrored: true },
		{
			part: "box",
			of: "wood",
			shade: 4.6,
			texture: { layout: { kind: "plain" }, grain: [9, 1, 1] },
			at: [0, 25],
			size: [48, 5],
		},
		{ part: "box", of: "metal", shade: 2, at: [-18, 27], size: [1, 1], isMirrored: true },
	],
};
