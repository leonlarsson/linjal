import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WEAPON_RACK: IBlockRecipe = {
	id: "weapon-rack",
	name: "Weapon rack",
	tags: "sword axe spear armory medieval",
	outline: 0.6,
	parts: [
		{ part: "tube", of: "wood", shade: 3.4, at: [-15, 0], size: [3, 26], isMirrored: true },
		{ part: "box", of: "wood", shade: 4.2, at: [0, 18], size: [34, 3] },
		{ part: "box", of: "wood", shade: 4.2, at: [0, 4], size: [34, 3] },
		{ part: "tube", of: "metal", shade: 5, at: [-9, 3], size: [3, 18] },
		{ part: "box", of: "metal", shade: 6.4, at: [-9, 4], size: [1, 17], isFlat: true },
		{ part: "box", of: "light", shade: 4, at: [-9, 21], size: [9, 2] },
		{ part: "tube", of: "wood", shade: 2.6, at: [-9, 23], size: [2, 5] },
		{ part: "ball", of: "light", shade: 5, at: [-9, 29], size: [4, 4] },
		{ part: "tube", of: "wood", shade: 4.8, at: [0, 2], size: [2, 30] },
		{
			part: "pixels",
			of: "metal",
			at: [0, 22],
			rows: [".33..44.", "3344.455", "33444456", "33444456", "3344.455", ".33..44."],
		},
		{ part: "tube", of: "wood", shade: 4.8, at: [9, 2], size: [2, 31] },
		{
			part: "pixels",
			of: "metal",
			at: [9, 32],
			rows: [".45.", ".45.", "3456", "3456", "3456", ".45."],
		},
		{ part: "box", of: "bloom", shade: 4, at: [9, 29], size: [4, 3] },
	],
};
