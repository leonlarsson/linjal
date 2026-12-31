import { fromDarkToLight } from "#/doc/gradients/gradientColors";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { keepOnHotReload } from "#/lib/hot";

import { withEffect } from "./effects";

export interface IBroughtPattern {
	/** The pattern as its link. */
	link: string;
	colors: string[];
	width: number;
	height: number;
	/** The size of the pattern over a gradient at which it's as large as it was. */
	size: number;
}

/** A pattern the gradient editor starts from as it opens. */
export const gradientBrought = keepOnHotReload("gradientBrought", () => ({
	pattern: null as IBroughtPattern | null,
}));

/** A gradient in a pattern's colors and as large, seen through that pattern. */
export const seenThrough = (gradient: TGradient, brought: IBroughtPattern): TGradient => {
	const { link, colors, width, height, size } = brought;

	return {
		...withEffect(gradient, "pattern", { pattern: link, size }),
		colors: fromDarkToLight(colors),
		width,
		height,
		others: [],
		place: 0,
	};
};
