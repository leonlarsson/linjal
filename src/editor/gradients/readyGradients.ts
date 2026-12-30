import { GradientSchema, type TGradient } from "#/doc/gradients/gradientSchema";
import { gradientShapeOf } from "#/doc/gradients/gradientShapes";

import READY from "./readyGradients.json";

export interface IReadyGradient {
	id: string;
	name: string;
	/** Without a size of its own: it takes that of the picture it goes in. */
	gradient: TGradient;
}

/** Gradients to start from, in the order they're shown. */
export const READY_GRADIENTS: IReadyGradient[] = READY.map(({ id, name, colors, ...settings }) => ({
	id,
	name,
	gradient: GradientSchema.parse({
		...settings,
		colors: colors.map((one, i) => {
			const [color, at] = one.split(" ");

			return { id: `c${i + 1}`, color, at: Number(at) };
		}),
	}),
}));

/** The same settings, whatever size they're drawn at. */
const settingsOf = ({ width: _width, height: _height, ...settings }: TGradient) =>
	JSON.stringify(settings);

/** What a gradient is called: the name of the ready-made one it still is, or its shape's. */
export const nameOfGradient = (gradient: TGradient) => {
	const settings = settingsOf(gradient);

	return (
		READY_GRADIENTS.find((ready) => settingsOf(ready.gradient) === settings)?.name ??
		gradientShapeOf(gradient.shape).name
	);
};

/** One of them, in a picture's size. */
export const readyIn = (
	{ gradient }: IReadyGradient,
	{ width, height }: Pick<TGradient, "width" | "height">,
): TGradient => ({ ...gradient, width, height });
