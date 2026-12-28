import { type IBlockRecipe } from "#/doc/pixels/block/recipe";
import { colorOfText } from "#/doc/pixels/block/settings";
import { areaOfText } from "#/doc/pixels/scenery/area";
import { hillArea, meadow } from "#/doc/pixels/scenery/hills";

import { drawnIn, numbersOf, share, sizeOf } from "./landscapeParts";

export const MEADOW: IBlockRecipe = {
	id: "alpine-meadow",
	name: "Meadow",
	tags: "field grass hill path flowers backdrop landscape scenery",
	about:
		"A field that runs to the front, with light over the grass, flowers and a path winding away.",
	settings: [
		drawnIn("top", "hump"),
		...sizeOf(480, 90),
		{ id: "grass", name: "Grass", kind: "color", starts: "leaf" },
		{ id: "hasPath", name: "Path", kind: "switch", starts: true },
		share("pathFrom", "Path from", 0.42),
		share("pathTo", "Path to", 0.62),
		share("flowers", "Flowers", 0.4),
		share("top", "Top at", 0.5),
		share("hump", "Hump", 0.2),
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);
		const { of, tone } = colorOfText(String(values.grass));

		return meadow({
			area:
				areaOfText(values.area) ??
				hillArea({
					width: number("width"),
					height: number("height"),
					seed: seed % 9973,
					top: number("top"),
					hump: number("hump"),
				}),
			seed: seed % 9973,
			scale,
			of,
			shade: 4.7 + tone,
			hasPath: values.hasPath === true,
			pathFrom: number("pathFrom"),
			pathTo: number("pathTo"),
			flowers: number("flowers"),
		});
	},
};
