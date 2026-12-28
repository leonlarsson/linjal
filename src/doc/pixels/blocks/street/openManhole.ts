import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const OPEN_MANHOLE: IBlockRecipe = {
	id: "open-manhole",
	name: "Open manhole",
	tags: "drain sewer hole ladder street",
	parts: [
		{ part: "ball", of: "metal", shade: 3.6, at: [0, 6], size: [28, 12] },
		{ part: "ball", of: "metal", shade: 0, at: [0, 6], size: [24, 9] },
		{
			part: "pixels",
			of: "light",
			shade: 3,
			at: [0, 5],
			rows: ["5......5", "5......5", "4......4", "44444444", "3......3", "3......3", "22222222"],
		},
		{ part: "ball", of: "metal", shade: 1.6, at: [26, 3], size: [22, 8] },
		{ part: "ball", of: "metal", shade: 4.4, at: [26, 4.5], size: [22, 8] },
		{
			part: "ball",
			of: "metal",
			shade: 3.6,
			faces: [0, -0.3],
			at: [26, 4.5],
			size: [18, 5],
			texture: { layout: { kind: "rows", heights: [2], widths: [3] }, joint: 1.6, relief: 0.4 },
		},
	],
};
