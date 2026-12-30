import { spreadOut } from "#/doc/gradients/gradientColors";
import { colorAt } from "#/doc/gradients/gradientRamp";
import { MOST_COLORS, type TGradient, type TGradientColor } from "#/doc/gradients/gradientSchema";
import { clamp, thousandths } from "#/lib/math";

const freeId = (colors: TGradientColor[]) => {
	let count = colors.length + 1;

	while (colors.some(({ id }) => id === `c${count}`)) {
		count++;
	}

	return `c${count}`;
};

export const hasAllColors = ({ colors }: TGradient) => colors.length >= MOST_COLORS;

/** Two are the least there can be a way between. */
export const canLoseColor = ({ colors }: TGradient) => colors.length > 2;

/** One more color, the one there was at its place: nothing looks another until that's changed. */
export const withColorAt = (gradient: TGradient, at: number) => {
	const id = freeId(gradient.colors);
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
		one.id === id
			? { ...one, ...patch, at: thousandths(clamp(patch.at ?? one.at, 0, 1)) }
			: one,
	),
});

export const withoutColor = (gradient: TGradient, id: string): TGradient =>
	canLoseColor(gradient)
		? { ...gradient, colors: gradient.colors.filter((one) => one.id !== id) }
		: gradient;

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
	colors: spreadOut(inOrder(gradient).map(({ color }) => color)),
});

export const colorsInOrder = (gradient: Pick<TGradient, "colors">) =>
	inOrder(gradient).map(({ color }) => color);
