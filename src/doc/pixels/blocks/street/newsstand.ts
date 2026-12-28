import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const NEWSSTAND: IBlockRecipe = {
	id: "newsstand",
	name: "Newsstand",
	tags: "newspaper kiosk magazines shop street",
	outline: 0.6,
	picks: { paint: "leaf|cloth|bloom" },
	parts: [
		{ part: "box", of: "$paint", shade: 3, size: [36, 28] },
		{ part: "box", of: "metal", shade: 1, at: [0, 11], size: [30, 15] },
		{ part: "box", of: "light", shade: 5, glows: true, at: [0, 24], size: [28, 1] },
		{
			part: "pixels",
			at: [0, 13],
			rows: [
				"aaa.bbb.ccc.ddd.aaa.bbb",
				"awa.bwb.cwc.dwd.awa.bwb",
				"aaa.bbb.ccc.ddd.aaa.bbb",
				".......................",
				"ccc.ddd.bbb.aaa.ccc.ddd",
				"cwc.dwd.bwb.awa.cwc.dwd",
				"ccc.ddd.bbb.aaa.ccc.ddd",
			],
			key: {
				a: ["bloom", 4],
				b: ["light", 5],
				c: ["water", 5],
				d: ["leaf", 5],
				w: ["stone", 7],
			},
		},
		{ part: "box", of: "$paint", shade: 4, size: [36, 10] },
		{ part: "box", of: "wood", shade: 5, at: [0, 10], size: [38, 2], faces: [0, -0.4] },
		{
			part: "pixels",
			of: "stone",
			shade: 7,
			at: [-10, 2],
			rows: ["4444444", "4111114", "4444444", "4224114", "4224444", "4444114"],
			repeat: { times: 3, by: [10, 0] },
		},
		{
			part: "shape",
			of: "$paint",
			texture: "striped",
			faces: [0, -0.4],
			points: [
				[-18, 33],
				[18, 33],
				[22, 26],
				[-22, 26],
			],
		},
	],
};
