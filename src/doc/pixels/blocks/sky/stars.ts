import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STARS: IBlockRecipe = {
	id: "stars",
	name: "Scattered stars",
	tags: "sky night twinkle many",
	floats: true,
	parts: [
		{
			part: "ball",
			of: "light",
			shade: [4, 7],
			glows: true,
			at: [
				[-28, -8],
				[0, 34],
			],
			size: [1, 1],
			repeat: { times: 3, by: [9, -4] },
		},
		{
			part: "ball",
			of: "sky",
			shade: [5, 7],
			glows: true,
			at: [
				[-26, 0],
				[4, 40],
			],
			size: [1, 1],
			repeat: { times: 4, by: [8, -5] },
		},
		{
			part: "ball",
			of: "light",
			shade: [4, 7],
			glows: true,
			at: [
				[0, 28],
				[0, 38],
			],
			size: [1, 1],
			repeat: { times: 3, by: [-11, 3] },
		},
		{
			part: "ball",
			of: "sky",
			shade: [4, 6],
			glows: true,
			at: [
				[-28, 28],
				[0, 38],
			],
			size: [1, 1],
			repeat: { times: 3, by: [-7, 5] },
		},
		{
			part: "pixels",
			of: "light",
			glows: true,
			at: [
				[-22, -6],
				[6, 32],
			],
			rows: [".5.", "575", ".5."],
		},
		{
			part: "pixels",
			of: "sky",
			glows: true,
			at: [
				[6, 22],
				[4, 30],
			],
			rows: ["..5..", "..6..", "56765", "..6..", "..5.."],
		},
	],
};
