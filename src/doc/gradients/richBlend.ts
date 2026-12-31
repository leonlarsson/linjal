import type { TLab } from "#/lib/color";
import { clamp, turnBetween } from "#/lib/math";
import { type ILch, lchOfLab, strongestAt } from "#/lib/oklch";

import { easedBetween } from "./paletteTaste";

/** Below this a color is so gray that its hue says nothing. */
const HUELESS = 0.02;
/** Dark yellow is brown: from there up it's gold. */
const GOLD = 0.8;

const passes = (from: number, turn: number, hue: number) => {
	const way = turnBetween(from, hue);

	return [way, way - 360, way + 360].some(
		(to) => to * Math.sign(turn) > 0 && Math.abs(to) < Math.abs(turn),
	);
};

/**
 * The way round the wheel from one color to another, in degrees.
 * It's the short one, but through pink sooner than through green, and not through yellow where that's dark.
 */
const turnTo = (from: ILch, to: ILch) => {
	const short = turnBetween(from.hue, to.hue);
	const long = short - Math.sign(short || 1) * 360;
	const isDark = from.light + to.light < 1.32;
	const costOf = (turn: number) =>
		Math.abs(turn) +
		(passes(from.hue, turn, 180) ? 50 : 0) +
		(isDark && passes(from.hue, turn, 90) ? 90 : 0);

	return costOf(long) < costOf(short) ? long : short;
};

/** Each hue as it goes on from the one before; a gray takes its neighbor's, so nothing turns on the way to it. */
const unwound = (colors: ILch[]) => {
	const hued = colors.filter(({ chroma }) => chroma >= HUELESS);
	let last = hued[0];
	let hue = last?.hue ?? 0;

	return colors.map((color) => {
		if (color.chroma >= HUELESS) {
			hue += turnTo(last, color);
			last = color;
		}

		return hue;
	});
};

/** Colors in the numbers a rich blend mixes: how light, how strong, and a hue that goes on past a full turn. */
export const richOf = (labs: TLab[]): TLab[] => {
	const colors = labs.map(lchOfLab);
	const hues = unwound(colors);

	return colors.map(({ light, chroma }, i) => [light, chroma, hues[i]]);
};

/** One of those as a color again, some way between two of them: gold where it would have been brown. */
export const labOfRich = ([light, chroma, hue]: TLab, by: number, turn: number): TLab => {
	const isGold = 1 - easedBetween(15, 45, Math.abs(turnBetween(90, hue)));
	const lift =
		Math.max(GOLD - light, 0) *
		0.7 *
		isGold *
		Math.sin(clamp(by, 0, 1) * Math.PI) *
		easedBetween(20, 90, Math.abs(turn));
	const lifted = light + lift;
	const strong = Math.min(Math.max(chroma, 0), strongestAt(lifted, hue));
	const angle = (hue * Math.PI) / 180;

	return [lifted, Math.cos(angle) * strong, Math.sin(angle) * strong];
};
