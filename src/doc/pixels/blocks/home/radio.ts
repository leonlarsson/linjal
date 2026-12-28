import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const RADIO: IBlockRecipe = {
	id: "radio",
	name: "Radio",
	tags: "music retro speaker",
	outline: 0.9,
	picks: { shell: "wood|brick|leaf|cloth" },
	parts: [
		{ part: "bar", of: "metal", shade: 5, from: [8, 13], to: [13, 23], thick: 1 },
		{ part: "box", of: "metal", shade: 2.6, at: [0, 13], size: [12, 3], round: 1 },
		{ part: "box", of: "$shell", shade: 4.2, size: [24, 14], round: 2 },
		{ part: "ball", of: "sand", shade: 4.4, at: [-5, 7], size: [10, 10] },
		{ part: "ball", of: "sand", shade: 2.6, at: [-5, 7], size: [4, 4] },
		{ part: "box", of: "sand", shade: 6.4, at: [6, 7], size: [9, 4], isFlat: true },
		{
			part: "pixels",
			at: [6, 7],
			of: "brick",
			rows: [".....4..", "2.2.24.2"],
			key: { 2: ["metal", 2] },
		},
		{ part: "pixels", at: [6, 2], of: "light", rows: ["55....55", "44....44"] },
	],
};
