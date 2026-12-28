import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const LAUNDRY_LINE: IBlockRecipe = {
	id: "laundry-line",
	name: "Laundry line",
	tags: "clothes washing dry garden",
	outline: 0.6,
	parts: [
		{ part: "box", of: "wood", shade: 4, at: [-26, 0], size: [2, 25], isMirrored: true },
		{ part: "box", of: "wood", shade: 4.6, at: [-26, 23], size: [8, 2], isMirrored: true },
		{ part: "bar", of: "stone", shade: 6, from: [-26, 24], to: [26, 24], sag: 2, thick: 1 },
		{
			part: "shape",
			of: "bloom|light|leaf",
			shade: 4.6,
			points: [
				[-21, 23],
				[-10, 22],
				[-8, 18],
				[-11, 16],
				[-12, 18],
				[-12, 10],
				[-19, 10],
				[-19, 18],
				[-20, 16],
				[-23, 18],
			],
		},
		{
			part: "shape",
			of: "stone",
			shade: 6.4,
			points: [
				[-6, 22],
				[6, 22],
				[6, 8],
				[-6, 8],
			],
		},
		{ part: "box", of: "cloth|brick", shade: 4.6, at: [0, 10], size: [12, 2], isFlat: true },
		{
			part: "shape",
			of: "cloth",
			shade: 3.6,
			points: [
				[10, 22],
				[20, 23],
				[21, 8],
				[16, 8],
				[15, 17],
				[14, 8],
				[9, 8],
			],
		},
		{
			part: "pixels",
			at: [0, 21],
			of: "wood",
			rows: [
				"6.........6.....6..........6.....6........6",
				"5.........5.....5..........5.....5........5",
			],
		},
	],
};
