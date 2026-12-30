import {
	GRADIENT_EFFECTS,
	MOST_BENDS,
	MOST_COLORS,
	type TGradient,
} from "#/doc/gradients/gradientSchema";
import { degToRad } from "#/lib/math";

/** What a shader is told, by name: how many numbers go together, and all of them. */
export type TUniforms = Record<string, { by: 1 | 2 | 3 | 4 | "whole"; values: number[] }>;

/** What a shape is told of a gradient, but for the size it's drawn at and how far round it is. */
export const shapeUniformsOf = (gradient: TGradient): TUniforms => {
	const heading = degToRad(gradient.turn);
	const bends = gradient.bends.slice(0, MOST_BENDS);
	const stops = gradient.colors.slice(0, MOST_COLORS).map(({ at }) => at);
	const one = (value: number) => ({ by: 1 as const, values: [value] });

	return {
		shift: { by: 2, values: [gradient.shiftX, gradient.shiftY] },
		size: one(gradient.size),
		heading: { by: 2, values: [Math.cos(heading), Math.sin(heading)] },
		seed: one(gradient.seed),
		sway: one(gradient.sway),
		softness: one(gradient.softness),
		folds: one(gradient.folds),
		detail: one(gradient.detail),
		light: one(gradient.light),
		film: one(gradient.film),
		bendCount: { by: "whole", values: [bends.length] },
		...(bends.length > 0 && {
			bendPlaces: { by: 4, values: bends.flatMap(({ x, y, toX, toY }) => [x, y, toX, toY]) },
			bendWays: {
				by: 3,
				values: bends.flatMap(({ reach, turn, growth }) => [
					reach,
					degToRad(turn),
					Math.log(growth),
				]),
			},
		}),
		stops: { by: 1, values: stops },
		stopCount: { by: "whole", values: [stops.length] },
	};
};

/** What the finish is told of one. */
export const finishUniformsOf = (gradient: TGradient): TUniforms => {
	const hue = degToRad(gradient.hue);
	const one = (value: number) => ({ by: 1 as const, values: [value] });

	return {
		...Object.fromEntries(
			GRADIENT_EFFECTS.map((kind) => {
				const effect = gradient.effects.find((each) => each.kind === kind);
				const angle = degToRad(effect?.angle ?? 0);

				return [
					kind,
					{
						by: 4 as const,
						values: [effect?.amount ?? 0, effect?.size ?? 0, Math.cos(angle), Math.sin(angle)],
					},
				];
			}),
		),
		grain: one(gradient.grain),
		exposure: one(gradient.exposure),
		contrast: one(gradient.contrast),
		saturation: one(gradient.saturation),
		hue: { by: 2, values: [Math.cos(hue), Math.sin(hue)] },
	};
};

/** Whether it needs the picture blurred, which takes a few smaller copies of it. */
export const isGlowing = ({ effects }: TGradient) =>
	effects.some(({ kind, amount }) => kind === "halo" && amount > 0);
