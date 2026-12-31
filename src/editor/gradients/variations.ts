import { gradientEffectOf } from "#/doc/gradients/gradientEffects";
import { colorAt } from "#/doc/gradients/gradientRamp";
import type { TGradient, TGradientEffect } from "#/doc/gradients/gradientSchema";
import { gradientShapeOf, SMOOTH_SHAPES } from "#/doc/gradients/gradientShapes";
import { keptIn } from "#/doc/gradients/keptColors";
import { freeIdIn } from "#/doc/patterns/settings/items";
import { hexOfRgb, mixColors, rgbSharesOf } from "#/lib/color";
import {
	chanceBetween,
	clamp,
	degToRad,
	hundredths,
	lerp,
	mod,
	seededRandom,
	type TChance,
} from "#/lib/math";
import { lchOf } from "#/lib/oklch";

import { effectIn, withEffect } from "./effects";
import { THROWN_EFFECTS, withThrownEffect } from "./effectThrows";
import { turnedRound } from "./gradientStops";
import { recolored, thrownAgain, withShape } from "./gradientThrows";
import { MEETING_LIST, reseeded, secondOf, withSecondAs } from "./secondShape";

export interface IVariation {
	/** What's other about it, in a word or two. */
	change: string;
	gradient: TGradient;
}

/** How many there are round the one in hand. */
export const VARIATION_COUNT = 8;

/** A share moved so far, away from the end it's nearest to. */
const shifted = (share: number, by: number) =>
	hundredths(clamp(share + (share > 0.5 ? -by : by), 0, 1));

/** What can lie over any gradient and leave it as smooth. */
const OVER_IT = ["flutes", "frost", "rings", "halo"] as const;

/** Whether its dark colors come out olive when all are turned so far round, as the picture turns them. */
const isMuddyAt = ({ colors }: TGradient, hue: number) => {
	const [cos, sin] = [Math.cos(degToRad(hue)), Math.sin(degToRad(hue))];

	return colors.some(({ color }) => {
		const [r, g, b] = rgbSharesOf(color);
		const gray = ((r + g + b) / 3) * (1 - cos);
		const side = sin / Math.sqrt(3);
		const turned = [
			r * cos + (b - g) * side + gray,
			g * cos + (r - b) * side + gray,
			b * cos + (g - r) * side + gray,
		].map((share) => clamp(share, 0, 1) * 255);
		const { light, chroma, hue: own } = lchOf(hexOfRgb([turned[0], turned[1], turned[2]]));

		return light < 0.65 && chroma > 0.03 && own > 70 && own < 128;
	});
};

/** Each of its shapes arranged anew. */
const withSeed = (gradient: TGradient, chance: TChance): TGradient => {
	const seed = Math.floor(chance() * 1e6);

	return { ...gradient, seed, moreShapes: reseeded(gradient.moreShapes, seed) };
};

/** A step each way there is to go, so each can be told from the rest. */
const STEPS: ((gradient: TGradient, chance: TChance) => IVariation)[] = [
	(gradient, chance) => ({ change: "Shuffled", gradient: withSeed(gradient, chance) }),
	(gradient, chance) => {
		const others = [
			...OVER_IT.map((kind) => ({ kind, add: () => withEffect(gradient, kind) })),
			...THROWN_EFFECTS.filter(({ on }) => on.includes(gradient.shape)).map((one) => ({
				kind: one.kind,
				add: () => withThrownEffect(gradient, one, chance),
			})),
		].filter(({ kind }) => !effectIn(gradient, kind));
		const other = others.at(Math.floor(chance() * others.length));

		return other
			? { change: gradientEffectOf(other.kind).name, gradient: other.add() }
			: { change: "Without effects", gradient: { ...gradient, effects: [] } };
	},
	(gradient, chance) => ({
		change: "Other colors",
		gradient: recolored(gradient, Math.floor(chance() * 1e6)),
	}),
	(gradient, chance) => {
		const isLarge = gradient.size > 1.2;
		const by = chanceBetween(chance, 1.5, 2);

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
			turn: Math.round(mod(gradient.turn + chanceBetween(chance, 50, 130) + 180, 360) - 180),
		},
	}),
	(gradient, chance) => {
		const by = chanceBetween(chance, 40, 320);
		const hues = [0, 40, 80, 120, 160, 200, 240].map((more) =>
			Math.round(mod(gradient.hue + 40 + mod(by - 40 + more, 280) + 180, 360) - 180),
		);
		const hue = hues.find((one) => !isMuddyAt(gradient, one)) ?? hues[0];

		// Another hue would be another for those that are kept too.
		return keptIn(gradient).length > 0
			? { change: "Reversed", gradient: turnedRound(gradient) }
			: { change: "Another hue", gradient: { ...gradient, hue } };
	},
	(gradient, chance) => {
		const second = secondOf(gradient);
		const others = MEETING_LIST.filter(({ id }) => id !== second?.meets);
		const by = chanceBetween(chance, 0.45, 0.6);

		if (second) {
			const { id, name } = others[Math.floor(((by - 0.45) / 0.15) * others.length)];

			return { change: name, gradient: withSecondAs(gradient, { meets: id }) };
		}

		return {
			change: gradientShapeOf(gradient.shape).names?.folds ?? "Folds",
			gradient: { ...gradient, folds: shifted(gradient.folds, by) },
		};
	},
	(gradient, chance) => ({
		change: "Light",
		gradient: {
			...gradient,
			light: shifted(gradient.light, chanceBetween(chance, 0.4, 0.6)),
			film: gradient.film > 0.3 ? 0 : hundredths(chanceBetween(chance, 0.5, 0.9)),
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
	const others = SMOOTH_SHAPES.filter(({ id }) => id !== gradient.shape);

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
			gradient: {
				...thrownAgain({ ...withShape(gradient, id), moreShapes: [] }, next),
				colors,
				blend,
			},
		};
	});
};

const LOOK = ["softness", "folds", "detail", "light", "film", "grain", "sway"] as const;

const colorsBetween = (one: TGradient, other: TGradient): TGradient["colors"] =>
	one.colors.map((color) => ({
		...color,
		color: color.isKept ? color.color : mixColors(color.color, colorAt(other, color.at), 0.5),
	}));

const effectsOfBoth = (one: TGradientEffect[], other: TGradientEffect[]) =>
	other
		.filter(({ kind }) => one.every((each) => each.kind !== kind))
		.reduce((all, effect) => [...all, { ...effect, id: freeIdIn(all, "e") }], one);

/** What two gradients have between them: the shape of the one, the colors of the other, and all in between. */
export const variationsOfTwo = (one: TGradient, other: TGradient, seed: number): IVariation[] => {
	const chance = seededRandom(seed);

	return Array.from({ length: VARIATION_COUNT }, (_, i) => {
		const [shaped, colored] = i % 2 === 0 ? [one, other] : [other, one];
		const by = i < 2 ? 0 : chanceBetween(chance, 0.2, 0.8);
		const isBetween = i === 4 || i === 5;
		const { name } = gradientShapeOf(shaped.shape);

		return {
			change: isBetween ? `${name}, colors of both` : `${name}, other colors`,
			gradient: {
				// The first two are the plain swap, and the rest are arranged anew, or they'd be too alike.
				...(i < 2 ? shaped : withSeed(shaped, chance)),
				...Object.fromEntries(
					LOOK.map((key) => [key, hundredths(lerp(shaped[key], colored[key], by))]),
				),
				size: hundredths(lerp(shaped.size, colored.size, by)),
				colors: isBetween ? colorsBetween(shaped, colored) : colored.colors,
				blend: colored.blend,
				hue: isBetween ? 0 : colored.hue,
				effects: i < 2 ? shaped.effects : effectsOfBoth(shaped.effects, colored.effects),
				bends: shaped.bends.length > 0 ? shaped.bends : colored.bends,
				ribbons: shaped.ribbons.length > 0 ? shaped.ribbons : colored.ribbons,
			},
		};
	});
};
