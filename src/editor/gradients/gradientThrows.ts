import { GRADIENT_PALETTES, spreadOut } from "#/doc/gradients/gradientColors";
import {
	GradientSchema,
	type TGradient,
	type TGradientBend,
	type TGradientLamp,
	type TGradientShape,
} from "#/doc/gradients/gradientSchema";
import { gradientShapeOf, SMOOTH_SHAPES } from "#/doc/gradients/gradientShapes";
import { placeIn } from "#/doc/gradients/gradientUnits";
import { clamp, lerp, round, seededRandom, type TChance } from "#/lib/math";
import { newSeed } from "#/lib/newSeed";

import { withEffect } from "./effects";
import { stirredBy } from "./marbling";
import { PICKED_THROWS } from "./pickedThrows";
import { thrownRibbons } from "./ribbonThrows";

/** Shapes with enough to see for one hue to carry them; the others are only as good as their colors. */
const CARRIES_PLAIN: TGradientShape[] = [
	"drape",
	"mercury",
	"ember",
	"orbit",
	"pleats",
	"strands",
	"beams",
	"crystal",
	"petals",
	"relief",
	"shell",
	"turbine",
	"sunburst",
	"carafe",
	"sheets",
	"cords",
	"clouds",
	"ring",
	"echo",
	"strata",
	"plume",
	"gleam",
];
/** How often those are in one hue. */
const PLAIN = 0.2;
/** Those that are still a picture in colors that never get dark. */
const CARRIES_PALE: TGradientShape[] = ["pearls", "dunes", "sheets", "nacre"];
/** Any color can lie beside any other in these, and the darkest beside the lightest is a gray smudge. */
const WITHOUT_DARKEST: TGradientShape[] = ["mesh", "bloom"];
/** Colors that go from blue straight to red, and the shapes that are only blotches in them. */
const LEAPING = ["signal", "primaries", "arcade"];
const WITHOUT_LEAPING: TGradientShape[] = ["clouds", "strata", "nacre", "cords"];
/** Those whose light can play in the colors of the rainbow, and how often it does. */
const SHINES: TGradientShape[] = [
	"drape",
	"mercury",
	"pleats",
	"crystal",
	"petals",
	"shell",
	"ring",
	"gleam",
];
const RAINBOW = 0.15;
/** Soft ones, which are more of a picture with something over them. */
const SOFT: TGradientShape[] = ["fade", "mesh", "bloom", "shore"];
/** How often another shape comes in the place of one of those. */
const SELDOM = 0.5;
/** How often one goes into itself as it plays, or now and then out of itself. */
const ZOOMING = 0.35;

const oneOf = <T>(all: readonly T[], chance: TChance) =>
	all[Math.min(Math.floor(chance() * all.length), all.length - 1)];

const colorsFor = (shape: TGradientShape, chance: TChance, not: string) => {
	const { suits } = gradientShapeOf(shape);
	const isPlain = CARRIES_PLAIN.includes(shape) && chance() < PLAIN;
	const first = WITHOUT_DARKEST.includes(shape) ? 1 : 0;
	const fitting = GRADIENT_PALETTES.filter(
		(one) =>
			suits.includes(one.range) &&
			one.isPlain === isPlain &&
			(one.range !== "pale" || CARRIES_PALE.includes(shape)) &&
			!(LEAPING.includes(one.id) && WITHOUT_LEAPING.includes(shape)),
	).map(({ colors }) => colors.slice(first));

	return oneOf(
		fitting.filter((colors) => colors.join() !== not),
		chance,
	);
};

/** A shape arranged as one of those picked by eye. */
const arranged = (shape: TGradientShape, pick: number) => {
	const { throws, starts } = gradientShapeOf(shape);
	const chance = seededRandom(pick);

	return {
		seed: Math.floor(chance() * 1e6),
		...starts,
		...Object.fromEntries(
			Object.entries(throws).map(([key, [least, most]]) => [
				key,
				round(lerp(least, most, chance()), key === "turn" ? 0 : 2),
			]),
		),
	} satisfies Partial<TGradient>;
};

const settingsFor = (shape: TGradientShape, chance: TChance) => {
	const { starts } = gradientShapeOf(shape);
	const { film = 0 } = starts ?? {};

	return {
		grain: round(lerp(0.05, 0.2, chance()), 2),
		...arranged(shape, oneOf(PICKED_THROWS[shape], chance)),
		film: film
			? round(film * lerp(0.5, 1.25, chance()), 2)
			: SHINES.includes(shape) && chance() < RAINBOW
				? 0.5
				: 0,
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
		...settingsFor(gradient.shape, chance),
		colors: spreadOut(colorsFor(gradient.shape, chance, namesOf(gradient))),
		shiftX: 0,
		shiftY: 0,
		hue: 0,
	};
};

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

interface IExtra {
	/** The shapes it's good on. */
	on: TGradientShape[];
	/** How often it comes, beside the others and none at all. */
	often: number;
	add: (gradient: TGradient, chance: TChance) => TGradient;
}

/** Bends that are made as it plays, and taken back again. */
const withBends = (gradient: TGradient, bends: TGradientBend[]): TGradient => ({
	...gradient,
	bends,
	rewind: 1,
	zoom: 0,
});

/** Ribs wide enough to see what each of them bends. */
const ofGlass = (chance: TChance) => ({
	amount: round(lerp(0.45, 0.75, chance()), 2),
	size: round(lerp(0.55, 0.9, chance()), 2),
});

/** What a new one can have over it, at the most one of them. */
const EXTRAS: IExtra[] = [
	{
		on: ["fade", "mesh", "ink", "shore"],
		often: 1,
		add: (gradient, chance) => withBends(gradient, stirredBy(chance)),
	},
	{
		on: ["fade", "ember", "smoke", "orbit"],
		often: 1.2,
		add: (gradient, chance) => ({
			...gradient,
			ribbons: thrownRibbons(chance, placeIn(gradient.width, gradient.height, [gradient.width, 0])),
			// Most of them draw themselves as it plays.
			rewind: chance() < 0.7 ? 1 : 0,
			zoom: 0,
		}),
	},
	{
		on: ["fade", "mesh", "bloom", "ink", "ember", "orbit", "drape", "mercury", "smoke"],
		often: 1,
		add: (gradient, chance) => withEffect(gradient, "flutes", ofGlass(chance)),
	},
	{
		on: ["orbit", "beams", "strands", "ember"],
		often: 0.6,
		add: (gradient, chance) =>
			withEffect({ ...gradient, sway: round(lerp(0.5, 1, chance()), 2) }, "trails", {
				amount: round(lerp(0.45, 0.85, chance()), 2),
				size: round(lerp(0.45, 0.85, chance()), 2),
			}),
	},
	{
		on: ["mercury", "pleats", "drape", "dunes"],
		often: 0.9,
		add: (gradient, chance) =>
			withEffect(gradient, "lamps", {
				amount: round(lerp(0.6, 0.85, chance()), 2),
				size: round(lerp(0.4, 0.8, chance()), 2),
				lamps: twoLamps(chance),
			}),
	},
	{
		on: ["mesh", "fade", "bloom", "shore", "haze", "ink"],
		often: 1.4,
		add: (gradient, chance) =>
			withEffect(gradient, "streaks", {
				amount: round(lerp(0.45, 0.95, chance()), 2),
				size: round(lerp(0.3, 0.75, chance()), 2),
				angle: Math.round(lerp(-90, 90, chance())),
			}),
	},
	{
		on: ["orbit", "aurora", "ring"],
		often: 3,
		add: (gradient, chance) =>
			withEffect(gradient, "stars", {
				amount: round(lerp(0.35, 0.8, chance()), 2),
				size: round(lerp(0.3, 0.8, chance()), 2),
				angle: Math.round(lerp(-180, 180, chance())),
			}),
	},
	{
		on: ["fade", "mesh", "ember", "bloom", "ink"],
		often: 0.7,
		add: (gradient, chance) =>
			withEffect({ ...gradient, grain: 0 }, "dither", {
				amount: round(lerp(0.45, 0.8, chance()), 2),
				size: round(lerp(0.2, 0.45, chance()), 2),
			}),
	},
	// Seen from straight on it's as it was.
	{
		on: SMOOTH_SHAPES.map(({ id }) => id).filter((id) => !SOFT.includes(id)),
		often: 2,
		add: (gradient, chance) =>
			withEffect(gradient, "depth", { amount: round(lerp(0.35, 0.7, chance()), 2) }),
	},
];

/** How often there's nothing over it, beside those. */
const NOTHING = 3;

const withExtra = (gradient: TGradient, chance: TChance) => {
	const fitting = EXTRAS.filter(({ on }) => on.includes(gradient.shape));
	const none = SOFT.includes(gradient.shape) ? NOTHING / 3 : NOTHING;
	let left = chance() * fitting.reduce((sum, { often }) => sum + often, none);

	for (const { often, add } of fitting) {
		left -= often;

		if (left < 0) {
			return add(gradient, chance);
		}
	}

	return gradient;
};

/** A whole new one of the same size: its shape, its colors and every setting. */
export const anotherGradient = (
	{ width, height, shape: last }: Pick<TGradient, "width" | "height"> & Partial<TGradient>,
	seed = newSeed(),
): TGradient => {
	const chance = seededRandom(seed);
	const others = SMOOTH_SHAPES.map(({ id }) => id).filter((id) => id !== last);
	const first = oneOf(others, chance);
	const shape = SOFT.includes(first) && chance() < SELDOM ? oneOf(others, chance) : first;
	const zoom =
		chance() < ZOOMING ? round(lerp(0.25, 0.7, chance()), 2) * (chance() < 0.75 ? 1 : -1) : 0;
	const made = GradientSchema.parse({
		width,
		height,
		shape,
		...settingsFor(shape, chance),
		colors: spreadOut(colorsFor(shape, chance, "")),
		zoom,
	});

	return withExtra(made, chance);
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
