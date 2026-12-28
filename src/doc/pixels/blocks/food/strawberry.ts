import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STRAWBERRY: IBlockRecipe = {
	id: "strawberry",
	name: "Strawberry",
	tags: "fruit berry red",
	outline: 1.3,
	parts: [
		{
			part: "pixels",
			of: "bloom",
			key: { g: ["leaf", 4], h: ["leaf", 6], y: ["light", 6] },
			rows: [
				"......h.....",
				"...g.gh.h...",
				"..gggghhhh..",
				".34gg4gh455.",
				"3444g445h555",
				"34y44y4555y5",
				"344444y45555",
				".34y444455y.",
				".344444y455.",
				"..34y44455..",
				"...34445y...",
				"....3444....",
				".....33.....",
			],
		},
	],
};
