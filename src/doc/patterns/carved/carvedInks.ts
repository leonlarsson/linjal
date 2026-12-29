import { lightnessOf, mixColors } from "#/lib/color";
import { mod } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { rampOf } from "../shared/shares";

/** The colors of a Carved: its steps, its walls, its paper and what it goes dark into. */
export const carvedInks = ({ colors, count, carved: own }: TPattern) => {
	const byLight = [...colors].sort((a, b) => lightnessOf(a) - lightnessOf(b));
	const sheet = own.sheetColor ?? mixColors(byLight[byLight.length - 1], "#f7efdf", 0.72);
	const shade = own.shadeColor ?? mixColors(byLight[0], "#000000", 0.7);
	/** Faded ink lets the paper through. */
	const faded = (color: string) => mixColors(color, sheet, own.fade * 0.6);
	const inks = colors.map(faded);
	const deep = faded(shade);
	// The last color is kept for what stands in it, where there are enough.
	const shared = inks.length > 2 ? inks.slice(0, -1) : inks;
	const topOf = (step: number) =>
		own.coloring === "height"
			? rampOf(shared, step / Math.max(count, 1))
			: own.coloring === "walls"
				? shared[0]
				: shared[mod(step, shared.length)];
	const wallOf = (step: number) =>
		own.coloring === "walls" && shared.length > 1
			? shared[1 + mod(step, shared.length - 1)]
			: topOf(step);

	return {
		inks,
		sheet,
		topOf,
		wallOf,
		/** The colors that go down a wall in bands under its own. */
		bandsUnder: (color: string) => {
			const others = inks.filter((one) => one !== color);

			return others.length > 0 ? [others[0], color, ...others.slice(1)] : [color];
		},
		dark: (color: string, by: number) => mixColors(color, deep, by),
		lit: (color: string, by: number) => mixColors(color, "#ffffff", by),
	};
};

export type TCarvedInks = ReturnType<typeof carvedInks>;
