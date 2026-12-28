import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STEAM_WISP: IBlockRecipe = {
	id: "steam-wisp",
	name: "Steam",
	tags: "vapor hot smoke",
	about: "Two thin white curls of steam above something hot.",
	floats: true,
	parts: [
		{
			part: "pixels",
			of: "sky",
			rows: [
				"..6......",
				".6.......",
				".6....6..",
				"..7..6...",
				"...7.6...",
				"...7..7..",
				"..7....7.",
				".7.....7.",
				".7....7..",
				"..7..7...",
			],
		},
	],
};
