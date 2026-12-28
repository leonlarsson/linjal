import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { car } from "./vehicleParts";

export const TAXI: IBlockRecipe = {
	id: "taxi",
	name: "Taxi",
	tags: "cab car yellow city",
	outline: 0.7,
	parts: [
		...car("light"),
		{
			part: "pixels",
			of: "metal",
			shade: 1,
			at: [0, 6],
			rows: ["4.4.4.4.4.4.4.4", ".4.4.4.4.4.4.4."],
		},
		{ part: "box", of: "stone", shade: 7, glows: true, at: [-1, 18], size: [8, 3] },
		{ part: "box", of: "metal", shade: 1, glows: true, at: [-1, 19], size: [4, 1] },
	],
};
