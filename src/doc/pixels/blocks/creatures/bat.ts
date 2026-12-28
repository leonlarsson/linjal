import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BAT: IBlockRecipe = {
	id: "bat",
	name: "Bat",
	tags: "animal night cave vampire halloween",
	outline: 0,
	floats: true,
	bobs: 2,
	parts: [
		{
			part: "pixels",
			of: "metal",
			shade: 2.4,
			rows: [
				"..4......4...4......4..",
				".444.....45.54.....444.",
				"45544....44444....44554",
				"455544..4r444r4..445554",
				"45344444444444444444354",
				"4334434444w4w4444344334",
				"43.43344444444444334.34",
				"4...4.44444444444.4...4",
				"......4.4444444.4......",
				".........44444.........",
				"..........4.4..........",
			],
			key: { r: ["bloom", 5, true], w: ["stone", 7] },
		},
	],
};
