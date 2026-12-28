import { type IBlockRecipe } from "#/doc/pixels/block/recipe";
import { mist } from "#/doc/pixels/scenery/clouds";

import { numbersOf, share, sizeOf } from "./landscapeParts";

export const MIST: IBlockRecipe = {
	id: "mist",
	name: "Mist",
	tags: "fog haze valley morning weather backdrop landscape scenery",
	about: "Mist to lay between hills: what's behind it shows through its dots.",
	settings: [
		...sizeOf(300, 40),
		share("thick", "Thickness", 0.8),
		{ id: "shade", name: "Lightness", kind: "number", starts: 6, least: 0, most: 7, step: 0.1 },
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);

		return mist({
			width: number("width"),
			height: number("height"),
			seed: seed % 9973,
			scale,
			thick: number("thick"),
			shade: number("shade"),
		});
	},
};
