import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DOOR_DOUBLE: IBlockRecipe = {
	id: "door-double",
	name: "Double door",
	tags: "two leaves grand hall entrance",
	parts: [
		{ part: "box", of: "stone", shade: 5, size: [28, 25] },
		{ part: "box", of: "stone", shade: 6, at: [0, 23], size: [30, 3] },
		{ part: "box", of: "wood", shade: 3.6, at: [-5.5, 0], size: [11, 22], isMirrored: true },
		{ part: "box", of: "wood", shade: 2.2, at: [-6, 2], size: [6, 8], isMirrored: true },
		{ part: "box", of: "wood", shade: 4.4, at: [-6, 3], size: [4, 6], isMirrored: true },
		{
			part: "box",
			of: "light",
			shade: 5.4,
			glows: true,
			at: [-6, 12],
			size: [6, 7],
			isMirrored: true,
		},
		{
			part: "box",
			of: "wood",
			shade: 2.6,
			at: [-6, 12],
			size: [1, 7],
			isFlat: true,
			isMirrored: true,
		},
		{ part: "box", of: "wood", shade: 1.4, size: [2, 22], isFlat: true },
		{
			part: "box",
			of: "light",
			shade: 6,
			at: [-2, 9],
			size: [1, 3],
			isFlat: true,
			isMirrored: true,
		},
	],
};
