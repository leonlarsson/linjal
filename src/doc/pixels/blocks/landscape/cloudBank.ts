import { type IBlockRecipe } from "#/doc/pixels/block/recipe";
import { areaOfText } from "#/doc/pixels/scenery/area";
import { cloudBank } from "#/doc/pixels/scenery/clouds";

import { drawnIn, numbersOf, sizeOf } from "./landscapeParts";

export const CLOUDS: IBlockRecipe = {
	id: "cloud-bank",
	name: "Clouds",
	tags: "clouds cumulus sky weather backdrop landscape scenery",
	about: "A pile of clouds with a flat foot, bright towards the sun and violet below.",
	settings: [
		drawnIn(),
		...sizeOf(130, 56),
		{ id: "shade", name: "Lightness", kind: "number", starts: 5.7, least: 3, most: 7, step: 0.1 },
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);
		const area = areaOfText(values.area);

		return cloudBank({
			area,
			width: area?.width ?? number("width"),
			height: area?.height ?? number("height"),
			seed: seed % 9973,
			scale,
			shade: number("shade"),
		});
	},
};
