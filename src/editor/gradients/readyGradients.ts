import { GradientSchema, type TGradient } from "#/doc/gradients/gradientSchema";
import { gradientShapeOf, usualSecondsOf } from "#/doc/gradients/gradientShapes";

import READY from "./readyGradients.json";

export interface IReadyGradient {
	id: string;
	name: string;
	/** More of a drawing than flowing color: only the editor offers it, after the others. */
	isExtra: boolean;
	/** Without a size of its own: it takes that of the picture it goes in. */
	gradient: TGradient;
}

/** One as it's written: each color with its place, and a ribbon's way as its places. */
interface IWrittenGradient {
	id: string;
	name: string;
	shape: string;
	isExtra?: boolean;
	colors: string[];
	ribbons?: { way: string }[];
}

/** There are too many for their type to be read off the file. */
const WRITTEN: IWrittenGradient[] = READY;

/** Gradients to start from, in the order they're shown. */
export const READY_GRADIENTS: IReadyGradient[] = WRITTEN.map(
	({ id, name, isExtra = false, colors, ribbons = [], ...settings }) => ({
		id,
		name,
		isExtra,
		gradient: GradientSchema.parse({
			loopSeconds: usualSecondsOf(settings.shape),
			...settings,
			colors: colors.map((one, i) => {
				const [color, at] = one.split(" ");

				return { id: `c${i + 1}`, color, at: Number(at) };
			}),
			ribbons: ribbons.map(({ way, ...ribbon }, i) => ({
				id: `r${i + 1}`,
				...ribbon,
				path: way.split(" ").map((place) => place.split(",").map(Number)),
			})),
		}),
	}),
);

/** Those of flowing color, which the start page shows. */
export const SMOOTH_GRADIENTS = READY_GRADIENTS.filter(({ isExtra }) => !isExtra);

/** The same settings, whatever size they're drawn at and whatever loop they're in. */
const settingsOf = (gradient: TGradient) => {
	const {
		width: _w,
		height: _h,
		others: _o,
		place: _p,
		loopSeconds: _s,
		speed: _v,
		stay: _l,
		...settings
	} = gradient;

	return JSON.stringify(settings);
};

let bySettings: Map<string, IReadyGradient> | undefined;

/** The ready-made one a gradient still is, just as it came. */
export const readyAsItCame = (gradient: TGradient) => {
	bySettings ??= new Map(READY_GRADIENTS.map((ready) => [settingsOf(ready.gradient), ready]));

	return bySettings.get(settingsOf(gradient));
};

/** What a gradient is called: as the ready-made one it was made from, or else as its shapes. */
export const nameOfGradient = ({ shape, seed, moreShapes }: TGradient) => {
	const likeIt = READY_GRADIENTS.filter(
		({ gradient }) => gradient.shape === shape && gradient.seed === seed,
	);
	const isBesideTheSame = ({ gradient }: IReadyGradient) =>
		gradient.moreShapes.length === moreShapes.length &&
		gradient.moreShapes.every(
			(one, i) => one.shape === moreShapes[i].shape && one.seed === moreShapes[i].seed,
		);

	return (
		(likeIt.find(isBesideTheSame) ?? likeIt[0])?.name ??
		[{ shape }, ...moreShapes].map((one) => gradientShapeOf(one.shape).name).join(" and ")
	);
};

/** One of them, in a picture's size. */
export const readyIn = (
	{ gradient }: IReadyGradient,
	{ width, height }: Pick<TGradient, "width" | "height">,
): TGradient => ({ ...gradient, width, height });
