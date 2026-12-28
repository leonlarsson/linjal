import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SOAP_BOTTLE: IBlockRecipe = {
	id: "soap-bottle",
	name: "Dish soap",
	tags: "washing up liquid bottle",
	about: "A small squeezy bottle of washing-up liquid with a white cap and label.",
	outline: 0.9,
	picks: { soap: "leaf|light|cloth|bloom" },
	parts: [
		{
			part: "pixels",
			of: "$soap",
			key: { w: ["stone", 6], c: ["stone", 7] },
			rows: [".cc..", "..c..", ".555.", "45556", "4www6", "4www6", "45556", ".444."],
		},
	],
};
