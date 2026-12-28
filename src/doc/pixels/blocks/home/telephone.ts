import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TELEPHONE: IBlockRecipe = {
	id: "telephone",
	name: "Telephone",
	tags: "phone call dial retro",
	outline: 1,
	picks: { shell: "brick|metal|leaf" },
	parts: [
		{ part: "tube", of: "$shell", shade: 3.2, size: [20, 11], top: 10 },
		{ part: "box", of: "$shell", shade: 3.6, at: [-4, 10], size: [2, 3], isMirrored: true },
		{ part: "ball", of: "stone", shade: 6.4, at: [0, 5.5], size: [10, 9] },
		{
			part: "pixels",
			at: [0, 2],
			of: "metal",
			key: { r: ["brick", 4] },
			rows: ["..1.1...", "1.....1.", "...rr..1", "1..rr...", "......1.", "..1.1..."],
		},
		{ part: "bar", of: "$shell", shade: 4.2, from: [-9, 13], to: [9, 13], thick: 3, sag: -2 },
		{ part: "box", of: "$shell", shade: 3.6, at: [-9, 9], size: [5, 5], round: 1 },
		{ part: "box", of: "$shell", shade: 4.4, at: [9, 9], size: [5, 5], round: 1 },
	],
};
