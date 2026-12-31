import { colorAt } from "#/doc/gradients/gradientRamp";
import type { TGradient, TGradientEffect } from "#/doc/gradients/gradientSchema";
import { GRADIENT_SHAPE_LIST, gradientShapeOf } from "#/doc/gradients/gradientShapes";
import { mixColors } from "#/lib/color";
import { clamp, hundredths, lerp, mod, seededRandom } from "#/lib/math";

import { recolored, thrownAgain, withShape } from "./gradientThrows";

export interface IVariation {
	/** What's other about it, in a word or two. */
	change: string;
	gradient: TGradient;
}

/** How many there are round the one in hand. */
export const VARIATION_COUNT = 8;

type TChance = () => number;

const between = (chance: TChance, least: number, most: number) => lerp(least, most, chance());

/** A share moved so far, away from the end it's nearest to. */
const shifted = (share: number, by: number) =>
	hundredths(clamp(share + (share > 0.5 ? -by : by), 0, 1));

/** A step each way there is to go, so each can be told from the rest. */
const STEPS: ((gradient: TGradient, chance: TChance) => IVariation)[] = [
	(gradient, chance) => ({
		change: "Shuffled",
		gradient: { ...gradient, seed: Math.floor(chance() * 1e6) },
	}),
	(gradient, chance) => ({
		change: gradient.softness > 0.5 ? "Sharper" : "Softer",
		gradient: {
			...gradient,
			softness: shifted(gradient.softness, between(chance, 0.45, 0.6)),
			detail: shifted(gradient.detail, between(chance, 0.2, 0.5)),
		},
	}),
	(gradient, chance) => ({
		change: "Other colors",
		gradient: recolored(gradient, Math.floor(chance() * 1e6)),
	}),
	(gradient, chance) => {
		const isLarge = gradient.size > 1.2;
		const by = between(chance, 1.5, 2);

		return {
			change: isLarge ? "Smaller" : "Larger",
			gradient: {
				...gradient,
				size: hundredths(isLarge ? gradient.size / by : gradient.size * by),
			},
		};
	},
	(gradient, chance) => ({
		change: "Turned",
		gradient: {
			...gradient,
			turn: Math.round(mod(gradient.turn + between(chance, 50, 130) + 180, 360) - 180),
		},
	}),
	(gradient, chance) => ({
		change: "Another hue",
		gradient: {
			...gradient,
			hue: Math.round(mod(gradient.hue + between(chance, 40, 320) + 180, 360) - 180),
		},
	}),
	(gradient, chance) => ({
		change: gradientShapeOf(gradient.shape).names?.folds ?? "Folds",
		gradient: { ...gradient, folds: shifted(gradient.folds, between(chance, 0.45, 0.6)) },
	}),
	(gradient, chance) => ({
		change: "Light",
		gradient: {
			...gradient,
			light: shifted(gradient.light, between(chance, 0.4, 0.6)),
			film: gradient.film > 0.3 ? 0 : hundredths(between(chance, 0.5, 0.9)),
		},
	}),
];

/** Those a step away from a gradient, each changed in one way. */
export const variationsNear = (gradient: TGradient, seed: number): IVariation[] => {
	const chance = seededRandom(seed);

	return STEPS.map((step) => step(gradient, chance));
};

/** Those farther off: half keep its shape and half its colors, and the rest is thrown anew. */
export const variationsFar = (gradient: TGradient, seed: number): IVariation[] => {
	const chance = seededRandom(seed);
	const others = GRADIENT_SHAPE_LIST.filter(({ id }) => id !== gradient.shape);

	return Array.from({ length: VARIATION_COUNT }, (_, i) => {
		const next = Math.floor(chance() * 1e6);

		if (i % 2 === 0) {
			return { change: "Same shape", gradient: thrownAgain(gradient, next) };
		}

		// Each from another part of the list, so no two of them are alike.
		const from = Math.floor(((i - 1) / VARIATION_COUNT) * others.length);
		const { id, name } = others[Math.floor(from + chance() * (others.length / 4)) % others.length];
		const { colors, blend } = gradient;

		return {
			change: name,
			gradient: { ...thrownAgain(withShape(gradient, id), next), colors, blend },
		};
	});
};

const LOOK = ["softness", "folds", "detail", "light", "film", "grain", "sway"] as const;

const colorsBetween = (one: TGradient, other: TGradient): TGradient["colors"] =>
	one.colors.map((color) => ({
		...color,
		color: mixColors(color.color, colorAt(other, color.at), 0.5),
	}));

const effectsOfBoth = (one: TGradientEffect[], other: TGradientEffect[]) => [
	...one,
	...other
		.filter(({ kind }) => one.every((each) => each.kind !== kind))
		.map((effect, i) => ({ ...effect, id: `${effect.id}-${i + 1}` })),
];

/** What two gradients have between them: the shape of the one, the colors of the other, and all in between. */
export const variationsOfTwo = (one: TGradient, other: TGradient, seed: number): IVariation[] => {
	const chance = seededRandom(seed);

	return Array.from({ length: VARIATION_COUNT }, (_, i) => {
		const [shaped, colored] = i % 2 === 0 ? [one, other] : [other, one];
		const by = i < 2 ? 0 : between(chance, 0.2, 0.8);
		const isBetween = i === 4 || i === 5;
		const { name } = gradientShapeOf(shaped.shape);

		return {
			change: isBetween ? `${name}, colors of both` : `${name}, other colors`,
			gradient: {
				...shaped,
				...Object.fromEntries(
					LOOK.map((key) => [key, hundredths(lerp(shaped[key], colored[key], by))]),
				),
				// The first two are the plain swap, and the rest are arranged anew, or they'd be too alike.
				seed: i < 2 ? shaped.seed : Math.floor(chance() * 1e6),
				size: hundredths(lerp(shaped.size, colored.size, by)),
				colors: isBetween ? colorsBetween(shaped, colored) : colored.colors,
				blend: colored.blend,
				hue: isBetween ? 0 : colored.hue,
				effects: i < 2 ? shaped.effects : effectsOfBoth(shaped.effects, colored.effects),
				bends: shaped.bends.length > 0 ? shaped.bends : colored.bends,
			},
		};
	});
};
