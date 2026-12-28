import { type IBlockRecipe } from "#/doc/pixels/block/recipe";
import { colorOfText } from "#/doc/pixels/block/settings";
import { areaOfText } from "#/doc/pixels/scenery/area";
import { road, roadArea } from "#/doc/pixels/scenery/road";

import { drawnIn, numbersOf, share, sizeOf } from "./landscapeParts";

export const ROAD: IBlockRecipe = {
	id: "dirt-road",
	name: "Road",
	tags: "path track way dirt gravel ground landscape scenery",
	about: "A dirt road with ruts, pebbles and grass at its sides, to wind through a landscape.",
	settings: [
		drawnIn(),
		...sizeOf(300, 30),
		{ id: "dirt", name: "Road", kind: "color", starts: "sand" },
		{ id: "grass", name: "Grass", kind: "color", starts: "leaf" },
		share("verge", "Grass at its sides", 0.6),
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);
		const { of, tone } = colorOfText(String(values.dirt));
		const grass = colorOfText(String(values.grass));

		return road({
			area: areaOfText(values.area) ?? roadArea(number("width"), number("height"), seed % 9973),
			seed: seed % 9973,
			scale,
			of,
			shade: 4.2 + tone,
			grass: { of: grass.of, shade: 4 + grass.tone },
			verge: number("verge"),
		});
	},
};
