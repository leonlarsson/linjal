import { lerp } from "#/lib/math";
import { labOfLch, lchOf } from "#/lib/oklch";

import { MOST_COLORS, type TGradient, type TGradientColor } from "./gradientSchema";
import {
	AT_END,
	colorsOfStops,
	farnessOf,
	filled,
	GAP,
	givenStops,
	type IStop,
	lendHues,
	sampled,
	spreadApart,
	unwindHues,
} from "./paletteStops";
import { stepBetween, tasteOf } from "./paletteTaste";

/** The colors that stay as they are, whatever others the gradient is given. */
export const keptIn = ({ colors }: Pick<TGradient, "colors">) =>
	colors.filter(({ isKept }) => isKept);

/** How good a gradient's colors look together. */
export const tasteOfColors = (colors: TGradientColor[]) =>
	tasteOf(sampled(colors.map(({ color, at }) => ({ ...lchOf(color), at }))));

/** Whether there's no color left that could be another. */
export const keepsAll = (gradient: Pick<TGradient, "colors">) =>
	keptIn(gradient).length >= MOST_COLORS;

/** Where a palette is most like a color, from 0 to 1. */
const placeOfLikest = (stop: IStop, palette: IStop[]) => {
	const lab = labOfLch(stop);
	const steps = sampled(palette).map((one) => stepBetween(one, lab));
	const at = steps.indexOf(Math.min(...steps)) / (steps.length - 1);

	return at < AT_END ? 0 : at > 1 - AT_END ? 1 : at;
};

/** How near a kept color one of the others goes, and how near it does where their hues are far apart. */
const LEAST_WAY = 0.11;
const LEAST_WAY_ACROSS = 0.3;

/**
 * Other colors for a gradient that keeps some of its own.
 * Each kept one comes where the others are most like it, and those it would turn gray or crowd give way.
 */
export const roundKept = (colors: TGradientColor[], kept: TGradientColor[]): TGradientColor[] => {
	if (kept.length === 0) {
		return colors;
	}

	const palette = colors
		.map(({ color, at }): IStop => ({ ...lchOf(color), color, at }))
		.sort((one, other) => one.at - other.at);
	lendHues(palette);
	const stays = givenStops(kept.map(({ color }) => color));

	for (const stop of stays) {
		stop.at = placeOfLikest(stop, palette);
	}

	stays.sort((one, other) => one.at - other.at);
	lendHues(stays, palette[0].hue);
	spreadApart(stays, 0, 1);
	const wayTo = (one: IStop) => Math.min(...stays.map(({ at }) => Math.abs(at - one.at)));
	const others = palette
		.filter((one) =>
			stays.every((stop) => {
				const way = Math.abs(stop.at - one.at);
				const isEnd = one.at === 0 || one.at === 1;

				return way > LEAST_WAY && (isEnd || way > lerp(0, LEAST_WAY_ACROSS, farnessOf(one, stop)));
			}),
		)
		.sort((one, other) => wayTo(other) - wayTo(one))
		.slice(0, MOST_COLORS - stays.length);
	const all = [...stays, ...others].sort((one, other) => one.at - other.at);
	unwindHues(all);
	const isBesideKept = (from: IStop, to: IStop) =>
		to.at - from.at > GAP * 1.2 && (stays.includes(from) || stays.includes(to));

	return colorsOfStops(
		filled(all, {
			lightAt: (_, from, to, by) => lerp(from.light, to.light, by),
			isOpen: isBesideKept,
		}),
		stays,
	);
};
