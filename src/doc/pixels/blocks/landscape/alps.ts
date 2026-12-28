import { type IBlockRecipe } from "#/doc/pixels/block/recipe";
import { alps, peaksOf } from "#/doc/pixels/scenery/alps";
import { areaOfText } from "#/doc/pixels/scenery/area";

import { drawnIn, numbersOf, share, sizeOf } from "./landscapeParts";

export const ALPS: IBlockRecipe = {
	id: "alps",
	name: "Mountains",
	tags: "mountains snow range peaks backdrop horizon landscape scenery",
	about:
		"A range of snowy mountains across the picture, with sunny sides, shadows and haze at its foot.",
	settings: [
		drawnIn("peaks"),
		...sizeOf(480, 170),
		{ id: "peaks", name: "Peaks", kind: "number", starts: [3, 5], least: 1, most: 9, step: 1 },
		share("snowline", "Snow from", 0.42),
		share("haze", "Haze", 0.4),
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);
		const area = areaOfText(values.area);

		return alps({
			area,
			width: area?.width ?? number("width"),
			height: area?.height ?? number("height"),
			seed: seed % 9973,
			scale,
			peaks: peaksOf(Math.round(number("peaks")), seed),
			haze: number("haze"),
			snowline: number("snowline"),
		});
	},
};
