import { type IBlockRecipe } from "#/doc/pixels/block/recipe";
import { colorOfText } from "#/doc/pixels/block/settings";
import { areaOfText } from "#/doc/pixels/scenery/area";
import { crag, cragArea } from "#/doc/pixels/scenery/crag";

import { drawnIn, numbersOf, share, sizeOf } from "./landscapeParts";

export const CRAG: IBlockRecipe = {
	id: "crag",
	name: "Cliff",
	tags: "cliff rock ledge castle hill landscape scenery",
	about:
		"A cliff with grassy ledges and trees on it. Put it before a castle's foot, and the walls grow out of it.",
	settings: [
		drawnIn("top", "slant"),
		...sizeOf(340, 110),
		{ id: "stone", name: "Rock", kind: "color", starts: "stone" },
		{ id: "grass", name: "Grass", kind: "color", starts: "leaf" },
		share("trees", "Trees", 0.6),
		share("top", "Top width", 0.8),
		{ id: "slant", name: "Slant", kind: "number", starts: 0, least: 0, most: 60, step: 1 },
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);
		const { of, tone } = colorOfText(String(values.stone));

		return crag({
			area:
				areaOfText(values.area) ??
				cragArea({
					width: number("width"),
					height: number("height"),
					seed: seed % 9973,
					top: number("top"),
					slant: number("slant"),
				}),
			seed: seed % 9973,
			scale,
			of,
			shade: 4.4 + tone,
			grass: colorOfText(String(values.grass)).of,
			trees: number("trees"),
		});
	},
};
