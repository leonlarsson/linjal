import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const UTENSIL_JAR: IBlockRecipe = {
	id: "utensil-jar",
	name: "Jar of utensils",
	tags: "spoon whisk spatula wooden",
	about: "A pot with a wooden spoon, a whisk and a red spatula standing in it.",
	outline: 0.8,
	picks: { jar: "stone+1|cloth|brick|leaf" },
	parts: [
		{
			part: "pixels",
			at: [0, 6],
			of: "wood",
			key: { m: ["metal", 5], r: ["brick", 4] },
			rows: ["55..m.rr", "55.m.mrr", "55.m.mrr", ".5..m.r.", ".4..m.r.", ".4..m.r."],
		},
		{ part: "tube", of: "$jar", shade: 4.4, size: [7, 7], bulge: 0.4 },
		{ part: "box", of: "$jar", shade: 5.4, at: [0, 6], size: [9, 1] },
	],
};
