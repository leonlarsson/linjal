import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CAT: IBlockRecipe = {
	id: "cat",
	name: "Cat",
	tags: "pet kitten animal sitting",
	outline: 0.9,
	picks: { coat: "metal|brick|stone|wood|sand" },
	parts: [
		{
			part: "pixels",
			of: "$coat",
			shade: [3, 5],
			rows: [
				"......4...4.",
				"......44.44.",
				"......44444.",
				".....4e444e4",
				".....444p444",
				"4.....45554.",
				"44...444544.",
				".4..4444554.",
				".4.44444554.",
				".4.44444454.",
				".4444444444.",
				"..444344434.",
				"..333333533.",
			],
			key: { e: ["leaf", 6], p: ["bloom", 5] },
		},
	],
};
