import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DOOR_GARAGE: IBlockRecipe = {
	id: "door-garage",
	name: "Garage door",
	tags: "car roller shutter",
	parts: [
		{ part: "box", of: "stone", shade: 4.4, size: [36, 25] },
		{
			part: "box",
			of: "stone",
			shade: 5.4,
			size: [30, 22],
			texture: {
				layout: { kind: "rows", heights: [5], widths: [10], shift: [0] },
				joint: 1.4,
				relief: 0.5,
			},
		},
		{
			part: "box",
			of: "water",
			shade: 2.4,
			at: [-10, 16],
			size: [7, 3],
			repeat: { times: 3, by: [10, 0] },
		},
		{ part: "box", of: "metal", shade: 1.6, at: [0, 4], size: [4, 1], isFlat: true },
		{ part: "box", of: "stone", shade: 5.4, at: [0, 23], size: [38, 3] },
	],
};
