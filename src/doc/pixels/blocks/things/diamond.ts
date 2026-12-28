import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DIAMOND: IBlockRecipe = {
	id: "diamond",
	name: "Diamond",
	tags: "gem jewel crystal white",
	outline: 1.2,
	parts: [
		{
			part: "pixels",
			of: "sky",
			rows: [
				"...44556667...",
				"..4457666776..",
				".445577667775.",
				"44455577777755",
				"33344466777444",
				".333446677444.",
				"..3344667744..",
				"...33466744...",
				"....346744....",
				".....3674.....",
				"......64......",
			],
		},
	],
};
