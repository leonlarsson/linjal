import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROSE_BUSH: IBlockRecipe = {
	id: "rose-bush",
	name: "Rose bush",
	tags: "flower red garden shrub",
	sways: 1,
	picks: { hue: "bloom|light|bloom|sky" },
	parts: [
		{ part: "crown", of: "leaf", shade: 3, at: [0, 9], size: [26, 18] },
		{ part: "pixels", of: "$hue", at: [-8, 9], rows: [".45.", "4465", "3543", ".33."] },
		{ part: "pixels", of: "$hue", at: [-1, 13], rows: [".56.", "4565", "3454", ".33."] },
		{ part: "pixels", of: "$hue", at: [7, 11], rows: [".56.", "4565", "3454", ".33."] },
		{ part: "pixels", of: "$hue", at: [-3, 6], rows: [".45.", "3454", "2343", ".22."] },
		{ part: "pixels", of: "$hue", at: [4, 4], rows: [".45.", "3454", "2343", ".22."] },
		{ part: "pixels", of: "$hue", at: [10, 6], rows: ["45", "34"] },
		{ part: "pixels", of: "$hue", at: [-10, 4], rows: ["45", "34"] },
	],
};
