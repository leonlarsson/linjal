import { type IBlockRecipe } from "#/doc/pixels/block/recipe";
import { colorOfText } from "#/doc/pixels/block/settings";
import { areaOfText } from "#/doc/pixels/scenery/area";
import { hillArea, roomOverWood, wood } from "#/doc/pixels/scenery/hills";

import { drawnIn, numbersOf, share, sizeOf } from "./landscapeParts";

export const WOOD: IBlockRecipe = {
	id: "wooded-hill",
	name: "Wooded hill",
	tags: "forest firs spruce trees backdrop landscape scenery",
	about: "A hill covered in firs, with a broad tree here and there, each tree its own.",
	settings: [
		drawnIn("top", "hump"),
		...sizeOf(480, 110),
		{ id: "trees", name: "Tree height", kind: "number", starts: 17, least: 5, most: 160, step: 1 },
		{ id: "needles", name: "Needles", kind: "color", starts: "pine" },
		{ id: "leaves", name: "Leaves", kind: "color", starts: "leaf" },
		share("broad", "Broad trees", 0.12),
		share("top", "Top at", 0.5),
		share("hump", "Hump", 0.5),
		share("haze", "Haze", 0),
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);
		const { of, tone } = colorOfText(String(values.needles));
		const area = areaOfText(values.area);
		const room = roomOverWood(number("trees"));

		return wood({
			area:
				area ??
				hillArea({
					width: number("width"),
					height: Math.max(number("height") - room, 4),
					seed: seed % 9973,
					top: number("top"),
					hump: number("hump"),
				}),
			overhang: area ? Math.round(number("trees") * 0.4) : 0,
			seed: seed % 9973,
			scale,
			of,
			trees: number("trees"),
			shade: 3.1 + tone,
			haze: number("haze"),
			broad: number("broad"),
			broadOf: colorOfText(String(values.leaves)).of,
		});
	},
};
