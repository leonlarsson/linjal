import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { FLAKES } from "./skyParts";

export const SNOWFALL: IBlockRecipe = {
	id: "snowfall",
	name: "Falling snow",
	tags: "sky weather winter flakes",
	floats: true,
	parts: [
		{ part: "pixels", of: "sky", at: [-9, 0], rows: FLAKES },
		{ part: "pixels", of: "sky", at: [10, 5], rows: FLAKES, isFlipped: true },
		{ part: "pixels", of: "sky", at: [-11, 17], rows: FLAKES, isFlipped: true },
		{ part: "pixels", of: "sky", at: [9, 21], rows: FLAKES },
	],
};
