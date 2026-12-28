import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DISH_RACK: IBlockRecipe = {
	id: "dish-rack",
	name: "Dish rack",
	tags: "plates drying washing up drainer",
	about: "Three plates standing in a low wire rack to dry.",
	outline: 0.7,
	picks: { plates: "stone+2|cloth+1|sky+2" },
	settings: [{ id: "rack", name: "Rack color", kind: "color", starts: "metal+1" }],
	parts: [
		{
			part: "pixels",
			at: [0, 3],
			of: "$plates",
			rows: [
				"..55..55..55.",
				".566.566.566.",
				".466.466.466.",
				".466.466.466.",
				".466.466.466.",
				".356.356.356.",
				"..35..35..35.",
			],
		},
		{
			part: "pixels",
			of: "$rack",
			rows: ["5...........5", "5...5...5...5", "5555555555555", "3...........3"],
		},
	],
};
