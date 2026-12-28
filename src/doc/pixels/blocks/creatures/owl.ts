import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const OWL: IBlockRecipe = {
	id: "owl",
	name: "Owl",
	tags: "bird night animal forest wise",
	outline: 0.8,
	floats: true,
	picks: { coat: "wood|stone|earth|metal" },
	parts: [
		{ part: "bar", of: "wood", shade: 2.6, from: [-12, 2], to: [12, 1], thick: 3, thin: 2 },
		{
			part: "pixels",
			of: "$coat",
			at: [0, 2],
			rows: [
				"44........44",
				"444......444",
				"444444444444",
				"445554455544",
				"45eee55eee54",
				"45eke55eke54",
				"45eee55eee54",
				"44555oo5544",
				"34444oo44443",
				"334545545433",
				"333454454333",
				"333545545333",
				".3334444333.",
				"..33444433..",
				"...oo..oo...",
			],
			key: { ...K, e: ["light", 6], o: ["light", 3] },
		},
	],
};
