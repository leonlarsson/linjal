import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TOASTER: IBlockRecipe = {
	id: "toaster",
	name: "Toaster",
	tags: "bread toast breakfast",
	about: "A rounded toaster with a slice of toast sticking out.",
	outline: 0.9,
	picks: { shell: "metal+1|brick|leaf+1|cloth" },
	settings: [{ id: "toast", name: "Toast", kind: "switch", starts: true }],
	parts: [
		{ when: "toast", part: "box", of: "wood", shade: 4.6, at: [-1, 7], size: [8, 5], round: 2 },
		{
			when: "toast",
			part: "box",
			of: "sand",
			shade: 5,
			at: [-1, 8],
			size: [6, 3],
			round: 1,
			isFlat: true,
		},
		{ part: "box", of: "$shell", shade: 4.4, at: [0, 1], size: [14, 8], round: 2 },
		{ part: "box", of: "metal", shade: 1.4, size: [12, 1] },
		{ part: "box", of: "metal", shade: 1.4, at: [-1, 8], size: [9, 1], isFlat: true },
		{ part: "pixels", at: [5, 3], of: "metal", rows: ["1", "5", "1", "1"] },
	],
};
