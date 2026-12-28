import { type IBlockRecipe } from "#/doc/pixels/block/recipe";
import { colorOfText } from "#/doc/pixels/block/settings";
import { standOfFirs } from "#/doc/pixels/scenery/hills";

import { numbersOf } from "./landscapeParts";

export const FIRS: IBlockRecipe = {
	id: "stand-of-firs",
	name: "Stand of firs",
	tags: "spruce pine trees wood foreground landscape scenery",
	about: "A group of firs close by, bough over bough, to frame a picture with.",
	settings: [
		{ id: "count", name: "Trees", kind: "number", starts: [3, 6], least: 1, most: 30, step: 1 },
		{ id: "tall", name: "Tree height", kind: "number", starts: 80, least: 16, most: 260, step: 2 },
		{ id: "width", name: "Width", kind: "number", starts: 80, least: 1, most: 600, step: 5 },
		{ id: "needles", name: "Needles", kind: "color", starts: "pine" },
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);
		const { of, tone } = colorOfText(String(values.needles));

		return standOfFirs({
			width: number("width"),
			tall: number("tall"),
			count: Math.round(number("count")),
			seed: seed % 9973,
			scale,
			of,
			shade: 2.9 + tone,
		});
	},
};
