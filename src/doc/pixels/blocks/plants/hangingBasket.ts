import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HANGING_BASKET: IBlockRecipe = {
	id: "hanging-basket",
	name: "Hanging basket",
	tags: "flowers porch balcony trailing",
	floats: true,
	sways: 1,
	parts: [
		{ part: "bar", of: "metal", shade: 3, from: [0, 32], to: [-9, 14], thick: 1 },
		{ part: "bar", of: "metal", shade: 3, from: [0, 32], to: [9, 14], thick: 1 },
		{
			part: "ball",
			texture: "wicker",
			of: "wood",
			at: [0, 14],
			size: [21, 17],
			keeps: "bottom",
		},
		{ part: "bar", of: "leaf", shade: 3, from: [-9, 13], to: [-10, [1, 5]], thick: 1 },
		{ part: "bar", of: "leaf", shade: 5, from: [8, 13], to: [9, [1, 5]], thick: 1 },
		{
			part: "crown",
			of: "leaf",
			shade: 4,
			at: [0, 16],
			size: [26, 10],
			leaf: 1,
			fruit: { of: "bloom", count: 9, shade: 5, size: 2 },
		},
		{
			part: "pixels",
			of: "light",
			at: [
				[-9, 9],
				[12, 18],
			],
			rows: ["56", "45"],
			repeat: { times: 4, by: [0, 0] },
		},
	],
};
