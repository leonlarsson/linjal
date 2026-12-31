import { GRADIENT_PALETTES, spreadOut } from "#/doc/gradients/gradientColors";
import {
	GradientSchema,
	type TGradient,
	type TGradientLamp,
	type TGradientShape,
} from "#/doc/gradients/gradientSchema";
import { GRADIENT_SHAPE_LIST, gradientShapeOf } from "#/doc/gradients/gradientShapes";
import { placeIn } from "#/doc/gradients/gradientUnits";
import { labOf } from "#/lib/color";
import { clamp, lerp, round, seededRandom, type TChance } from "#/lib/math";
import { newSeed } from "#/lib/newSeed";

import { withEffect } from "./effects";
import { GRADIENT_PATTERNS } from "./gradientPatterns";
import { marbledBy } from "./marbling";
import { thrownRibbons } from "./ribbonThrows";

/** How often a new one was stirred or combed. */
const MARBLED = 0.3;
/** How often one that wasn't is seen through a pattern. */
const PATTERNED = 0.2;
/** How often one of the calm shapes, which leave room for that, has ribbons over it. */
const RIBBONED = 0.4;
const CALM: TGradientShape[] = [
	"drape",
	"mesh",
	"ember",
	"haze",
	"orbit",
	"veil",
	"fade",
	"shore",
	"dunes",
	"aurora",
	"pool",
	"smoke",
	"relief",
];
/** How often one that isn't has depth. */
const DEEP = 0.4;
/** How often one goes into itself as it plays, or now and then out of itself. */
const ZOOMING = 0.35;
/** How often a dark one leaves trails, which show the most there. What was combed would only be smeared. */
const TRAILING = 0.45;
/** How often one that isn't deep is lit by two lamps. */
const LIT = 0.25;

const oneOf = <T>(all: readonly T[], chance: TChance) =>
	all[Math.min(Math.floor(chance() * all.length), all.length - 1)];

/** Every other color, and the last. */
const fewerOf = (colors: string[]) =>
	colors.filter((_, i) => i % 2 === 0 || i === colors.length - 1);

const colorsFor = (shape: TGradientShape, chance: TChance, not: string) => {
	const { suits } = gradientShapeOf(shape);
	const fitting = GRADIENT_PALETTES.filter(
		({ range, colors }) =>
			suits.includes(range) && colors.join() !== not && fewerOf(colors).join() !== not,
	);
	const { colors } = oneOf(fitting, chance);

	// Now and then fewer of them: two or three far apart are a picture of their own.
	return chance() < 0.25 ? fewerOf(colors) : colors;
};

const settingsFor = (shape: TGradientShape, chance: TChance) => {
	const { throws, starts } = gradientShapeOf(shape);
	const thrown = Object.fromEntries(
		Object.entries(throws).map(([key, [least, most]]) => [
			key,
			round(lerp(least, most, chance()), key === "turn" ? 0 : 2),
		]),
	);

	return {
		...starts,
		grain: round(lerp(0.05, 0.22, chance()), 2),
		film: starts?.film
			? round(starts.film * lerp(0.3, 1.25, chance()), 2)
			: chance() < 0.15
				? 0.6
				: 0,
		...thrown,
	} satisfies Partial<TGradient>;
};

const namesOf = ({ colors }: TGradient) => colors.map(({ color }) => color).join();

/** Another of the same: arranged anew, and as it was otherwise. */
export const rearranged = (gradient: TGradient, seed = newSeed()): TGradient => ({
	...gradient,
	seed,
	spots: [],
	shiftX: 0,
	shiftY: 0,
});

/** The same in other colors. */
export const recolored = (gradient: TGradient, seed = newSeed()): TGradient => ({
	...gradient,
	colors: spreadOut(colorsFor(gradient.shape, seededRandom(seed), namesOf(gradient))),
});

/** The same shape and what hands did to it, with everything else thrown anew. */
export const thrownAgain = (gradient: TGradient, seed = newSeed()): TGradient => {
	const chance = seededRandom(seed);

	return {
		...gradient,
		seed: Math.floor(chance() * 1e6),
		...settingsFor(gradient.shape, chance),
		colors: spreadOut(colorsFor(gradient.shape, chance, namesOf(gradient))),
		shiftX: 0,
		shiftY: 0,
		hue: 0,
	};
};

/** How light a dark one's colors are together at the most, from 0 to 1. */
const MOST_DARK = 0.62;

const isDark = ({ colors }: TGradient) =>
	colors.reduce((sum, { color }) => sum + labOf(color)[0], 0) < colors.length * MOST_DARK;

/** A warm lamp and a cold one, on either side. */
const twoLamps = (chance: TChance): TGradientLamp[] => {
	const side = chance() < 0.5 ? 1 : -1;
	const lamp = (id: string, x: number, color: string): TGradientLamp => ({
		id,
		x: round(x * lerp(0.4, 1.1, chance()), 2),
		y: round(lerp(-0.5, 0.6, chance()), 2),
		color,
		brightness: round(lerp(0.6, 0.85, chance()), 2),
		reach: round(lerp(0.7, 1.3, chance()), 2),
		swing: 0.4,
	});

	return [
		lamp("lamp1", side, oneOf(["#ffd19a", "#ff9a5a", "#ffb3a0"], chance)),
		lamp("lamp2", -side, oneOf(["#7aa9ff", "#a58bff", "#7ff0e0"], chance)),
	];
};

/** A whole new one of the same size: its shape, its colors and every setting. */
export const anotherGradient = (
	{ width, height, shape: last }: Pick<TGradient, "width" | "height"> & Partial<TGradient>,
	seed = newSeed(),
): TGradient => {
	const chance = seededRandom(seed);
	const shape = oneOf(
		GRADIENT_SHAPE_LIST.filter(({ id }) => id !== last),
		chance,
	).id;

	const settings = {
		seed: Math.floor(chance() * 1e6),
		...settingsFor(shape, chance),
		colors: spreadOut(colorsFor(shape, chance, "")),
	};
	const bends =
		chance() < MARBLED
			? marbledBy(
					chance,
					settings.colors.map(({ at }) => at),
				)
			: [];

	const zoom =
		chance() < ZOOMING ? round(lerp(0.25, 0.7, chance()), 2) * (chance() < 0.75 ? 1 : -1) : 0;
	const made = GradientSchema.parse({
		width,
		height,
		shape,
		...settings,
		bends,
		rewind: bends.length > 0 ? 1 : 0,
		zoom,
	});

	if (bends.length === 0 && CALM.includes(shape) && chance() < RIBBONED) {
		return {
			...made,
			ribbons: thrownRibbons(chance, placeIn(width, height, [width, 0])),
			// Most of them draw themselves as it plays.
			rewind: chance() < 0.7 ? 1 : 0,
			zoom: 0,
		};
	}

	if (bends.length === 0 && chance() < PATTERNED) {
		return withEffect(made, "pattern", {
			pattern: oneOf(GRADIENT_PATTERNS, chance).id,
			amount: round(lerp(0.25, 0.9, chance()), 2),
			size: round(lerp(0.4, 0.8, chance()), 2),
		});
	}

	if (isDark(made) && made.bends.length === 0 && chance() < TRAILING) {
		return withEffect({ ...made, sway: round(lerp(0.5, 1, chance()), 2) }, "trails", {
			amount: round(lerp(0.45, 0.85, chance()), 2),
			size: round(lerp(0.45, 0.85, chance()), 2),
		});
	}

	if (chance() < DEEP) {
		return withEffect(made, "depth", { amount: round(lerp(0.35, 0.7, chance()), 2) });
	}

	return chance() < LIT
		? withEffect(made, "lamps", {
				amount: round(lerp(0.7, 0.95, chance()), 2),
				size: round(lerp(0.4, 0.8, chance()), 2),
				lamps: twoLamps(chance),
			})
		: made;
};

/** The same colors in another shape, with what looks good on that. */
export const withShape = (gradient: TGradient, shape: TGradientShape): TGradient => {
	const { throws, starts } = gradientShapeOf(shape);
	const kept = Object.fromEntries(
		(["softness", "folds", "detail", "light"] as const).map((key) => {
			const [least, most] = throws[key] ?? [0, 1];

			return [key, clamp(gradient[key], least, most)];
		}),
	);

	return { ...gradient, ...kept, ...starts, shape };
};
