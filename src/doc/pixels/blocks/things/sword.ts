import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SWORD: IBlockRecipe = {
	id: "sword",
	name: "Sword",
	tags: "blade weapon knight",
	outline: 1.4,
	parts: [
		{
			part: "pixels",
			of: "metal",
			key: { g: ["light", 4], h: ["light", 6], w: ["wood", 4], r: ["bloom", 4] },
			rows: [
				"..............667",
				".............6776",
				"............67765",
				"...........67765.",
				"..........67765..",
				".........67765...",
				"........67765....",
				".......67765.....",
				".gh...67765......",
				".ggh.67765.......",
				"..ggh7765........",
				"...ggh65.........",
				"...wwggh.........",
				"..www.ggh........",
				"rrww...ggh.......",
				"rrr.....gg.......",
				".rr..............",
			],
		},
	],
};
