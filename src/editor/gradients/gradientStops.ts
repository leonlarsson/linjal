import { shareAlong } from "#/doc/gradients/gradientColors";
import { colorAt } from "#/doc/gradients/gradientRamp";
import { MOST_COLORS, type TGradient, type TGradientColor } from "#/doc/gradients/gradientSchema";
import { freeIdIn } from "#/doc/patterns/settings/items";
import { clamp, thousandths } from "#/lib/math";

export const hasAllColors = ({ colors }: TGradient) => colors.length >= MOST_COLORS;

/** Two are the least there can be a way between. */
export const canLoseColor = ({ colors }: TGradient) => colors.length > 2;

/** The middle of the widest way from one color to the next, where there's most room for another. */
export const widestGapIn = (gradient: TGradient) => {
	const places = inOrder(gradient).map(({ at }) => at);
	const gaps = places.slice(1).map((at, i) => ({ at: (places[i] + at) / 2, wide: at - places[i] }));

	return gaps.reduce((widest, gap) => (gap.wide > widest.wide ? gap : widest)).at;
};

/** One more color, the one there was at its place: nothing looks another until that's changed. */
export const withColorAt = (gradient: TGradient, at: number) => {
	const id = freeIdIn(gradient.colors, "c");
	const color = { id, color: colorAt(gradient, at), at: thousandths(clamp(at, 0, 1)) };

	return { id, gradient: { ...gradient, colors: [...gradient.colors, color] } };
};

export const withColor = (
	gradient: TGradient,
	id: string,
	patch: Partial<Omit<TGradientColor, "id">>,
): TGradient => ({
	...gradient,
	colors: gradient.colors.map((one) =>
		one.id === id ? { ...one, ...patch, at: thousandths(clamp(patch.at ?? one.at, 0, 1)) } : one,
	),
});

export const withoutColor = (gradient: TGradient, id: string): TGradient =>
	canLoseColor(gradient)
		? { ...gradient, colors: gradient.colors.filter((one) => one.id !== id) }
		: gradient;

/** One color kept when the gradient gets others, or no longer. */
export const withKept = (gradient: TGradient, id: string, isKept: boolean): TGradient => ({
	...gradient,
	colors: gradient.colors.map(({ isKept: was, ...one }) =>
		(one.id === id ? isKept : was) ? { ...one, isKept: true } : one,
	),
});

/** What was dark light, and the other way round. */
export const turnedRound = (gradient: TGradient): TGradient => ({
	...gradient,
	colors: gradient.colors.map((one) => ({ ...one, at: thousandths(1 - one.at) })).reverse(),
});

const inOrder = ({ colors }: Pick<TGradient, "colors">) =>
	[...colors].sort((one, other) => one.at - other.at);

/** The same colors, each as far from the next. */
export const evenlySpread = (gradient: TGradient): TGradient => ({
	...gradient,
	colors: inOrder(gradient).map((one, i, all) => ({ ...one, at: shareAlong(i, all.length) })),
});

export const colorsInOrder = (gradient: Pick<TGradient, "colors">) =>
	inOrder(gradient).map(({ color }) => color);
