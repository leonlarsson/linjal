import { GRADIENT_PALETTES, spreadOut } from "#/doc/gradients/gradientColors";
import {
	GradientSchema,
	MOST_COLORS,
	type TGradient,
	type TGradientColor,
	type TGradientLamp,
	type TGradientShape,
} from "#/doc/gradients/gradientSchema";
import { gradientShapeOf, SMOOTH_SHAPES, usualSecondsOf } from "#/doc/gradients/gradientShapes";
import { keptIn, roundKept, tasteOfColors } from "#/doc/gradients/keptColors";
import { palettesRound } from "#/doc/gradients/ownPalettes";
import { lightnessOf } from "#/lib/color";
import { clamp, lerp, round, seededRandom, type TChance } from "#/lib/math";
import { newSeed } from "#/lib/newSeed";

import { arranged, oneOf } from "./arranged";
import { withEffect } from "./effects";
import { THROWN_EFFECTS, withThrownEffect } from "./effectThrows";
import { SHAPES_IN_PAIRS, withPickedPair } from "./pickedPairs";
import { PICKED_THROWS } from "./pickedThrows";
import { besideIn, reseeded } from "./secondShape";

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
	"filament",
	"whirl",
	"globe",
	"cellophane",
	"cocoon",
	"delta",
	"lens",
	"fringe",
];
/** How often those are in one hue. */
const PLAIN = 0.2;
/** Those that are still a picture in colors that never get dark. */
const CARRIES_PALE: TGradientShape[] = ["pearls", "nacre", "cellophane", "cocoon", "lens"];
/** Any color can lie beside any other in these, and the darkest beside the lightest is a gray smudge. */
const WITHOUT_DARKEST: TGradientShape[] = ["mesh", "bloom"];
/** Colors that go from blue straight to red, and the shapes that are only blotches in them. */
const LEAPING = ["signal", "primaries", "arcade"];
const WITHOUT_LEAPING: TGradientShape[] = [
	"clouds",
	"strata",
	"nacre",
	"cords",
	"globe",
	"cellophane",
	"pool",
	"smoke",
	"fringe",
];
/** Sets that come out gray or brown on nearly every shape: there to be picked, and never thrown. */
const NEVER_THROWN = ["harbor", "cactus", "champagne", "cinder", "terracotta"];
/** Sets that end in a strong color, where a light would be flat, and the shapes without one. */
const ENDING_STRONG = ["paradise", "beach-bar", "tropics", "citrus"];
const WITHOUT_LIGHTS: TGradientShape[] = [
	"fade",
	"mesh",
	"bloom",
	"shore",
	"ink",
	"dunes",
	"sheets",
	"pleats",
	"nacre",
	"drape",
];
/** Those that are too bare or too hard, too often, to come unasked. */
const NEVER_COMING: TGradientShape[] = ["carafe", "ink"];
/** Any white in these is a large bare patch. */
const WITHOUT_WHITE: TGradientShape[] = ["fade", "mesh", "bloom", "ink"];
const WHITE = 0.93;
/** The only sets for shapes that are choosy, picked by eye. */
const ONLY_IN: Partial<Record<TGradientShape, string[]>> = {
	veil: ["skylark", "hydrangea", "bubblegum", "fiesta", "arcade"],
	cellophane: [
		"fiesta",
		"bazaar",
		"midnight-oil",
		"ultraviolet",
		"volcano",
		"firefly",
		"northern",
		"nightclub",
		"skylark",
		"afterglow",
		"electric",
		"spice-market",
		"hydrangea",
		"bubblegum",
		"starling",
		"vineyard",
	],
	fade: [
		"fiesta",
		"paradise",
		"tropics",
		"arcade",
		"primaries",
		"signal",
		"nightclub",
		"midnight-oil",
		"electric",
		"ultraviolet",
		"starling",
		"wildfire",
		"volcano",
		"riviera",
		"afterglow",
		"hothouse",
		"snapdragon",
	],
	ink: [
		"tropics",
		"paradise",
		"fiesta",
		"bubblegum",
		"arcade",
		"sundown",
		"skylark",
		"hydrangea",
		"spice-market",
	],
	mercury: [
		"volcano",
		"wildfire",
		"hothouse",
		"electric",
		"marigold",
		"afterglow",
		"snapdragon",
		"violet-hour",
		"deep-sea",
		"garnet",
		"nightclub",
	],
	mesh: [
		"ultraviolet",
		"vineyard",
		"starling",
		"electric",
		"signal",
		"nightclub",
		"midnight-oil",
		"snapdragon",
		"hothouse",
		"firefly",
		"fiesta",
		"primaries",
		"arcade",
		"afterglow",
		"northern",
	],
	bloom: [
		"arcade",
		"fiesta",
		"primaries",
		"bubblegum",
		"tropics",
		"paradise",
		"ultraviolet",
		"nightclub",
		"electric",
		"starling",
		"midnight-oil",
		"signal",
	],
	dunes: [
		"fiesta",
		"arcade",
		"primaries",
		"spice-market",
		"sundown",
		"mango",
		"tropics",
		"paradise",
		"beach-bar",
		"hydrangea",
		"grapefruit",
		"bubblegum",
	],
	nacre: [
		"bubblegum",
		"skylark",
		"hydrangea",
		"starling",
		"vineyard",
		"dragonfly",
		"ultraviolet",
		"opaline",
		"sweet-pea",
		"candyfloss",
		"peacock",
		"northern",
		"paradise",
		"beach-bar",
	],
	shore: ["paradise", "fiesta", "arcade", "primaries", "tropics", "sundown", "skylark"],
};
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
	"whirl",
	"cellophane",
	"cocoon",
	"delta",
];
const RAINBOW = 0.15;
/** Soft ones, which are much alike. */
const SOFT: TGradientShape[] = ["fade", "mesh", "bloom", "shore"];
/** Those that come half as often as the rest, and how often another takes their place. */
const SELDOM_THROWN: TGradientShape[] = [...SOFT, "mercury"];
const SELDOM = 0.5;
/** How often one goes into itself as it plays, or now and then out of itself. */
const ZOOMING = 0.35;

const namesOf = (colors: TGradientColor[]) => colors.map(({ color }) => color).join();

/** How often colors round those that are kept are made for them, and not a set made to hold them. */
const MADE_ROUND = 0.6;

/** Colors a shape is good in, with those that are kept among them, and never `not`. */
const colorsFor = (
	shape: TGradientShape,
	chance: TChance,
	kept: TGradientColor[],
	not = "",
): TGradientColor[] => {
	const { suits } = gradientShapeOf(shape);

	if (kept.length >= MOST_COLORS) {
		return kept;
	}

	const anyOf = (all: TGradientColor[][]) => {
		const others = all.filter((colors) => namesOf(colors) !== not);

		return oneOf(others.length > 0 ? others : all, chance);
	};

	if (kept.length > 0 && chance() < MADE_ROUND) {
		const round = palettesRound(kept.map(({ color }) => color));
		const fitting = round.filter(
			({ range }) => suits.includes(range) && (range !== "pale" || CARRIES_PALE.includes(shape)),
		);

		return anyOf((fitting.length > 0 ? fitting : round).map(({ colors }) => colors));
	}

	const only = ONLY_IN[shape];
	const isPlain = CARRIES_PLAIN.includes(shape) && chance() < PLAIN;
	const first = WITHOUT_DARKEST.includes(shape) ? 1 : 0;
	const fitting = GRADIENT_PALETTES.filter(
		(one) =>
			(only?.includes(one.id) ?? suits.includes(one.range)) &&
			(only || one.isPlain === isPlain) &&
			(only || one.range !== "pale" || CARRIES_PALE.includes(shape)) &&
			!NEVER_THROWN.includes(one.id) &&
			!(ENDING_STRONG.includes(one.id) && !WITHOUT_LIGHTS.includes(shape)) &&
			!(LEAPING.includes(one.id) && WITHOUT_LEAPING.includes(shape)),
	).map(({ colors }) => {
		const hasWhite =
			WITHOUT_WHITE.includes(shape) && lightnessOf(colors[colors.length - 1]) > WHITE;

		return roundKept(spreadOut(colors.slice(first, hasWhite ? -1 : undefined)), kept);
	});

	return anyOf(
		kept.length > 0
			? // Not every set takes every color well: only the better half.
				fitting
					.sort((one, other) => tasteOfColors(other) - tasteOfColors(one))
					.slice(0, Math.ceil(fitting.length / 2))
			: fitting,
	);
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

/** How dark colors begin, as the sets of colors say it. */
const rangeOf = ({ colors }: Pick<TGradient, "colors">) => {
	const darkest = Math.min(...colors.map(({ color }) => lightnessOf(color)));

	return darkest < 0.22 ? "deep" : darkest < 0.6 ? "full" : "pale";
};

/** One in the colors of another, or null where those do its shape no good. */
export const inColorsOf = (gradient: TGradient, { colors, blend }: TGradient): TGradient | null => {
	const { shape } = gradient;
	const range = rangeOf({ colors });
	const isGood =
		gradientShapeOf(shape).suits.includes(range) &&
		(range !== "pale" || CARRIES_PALE.includes(shape));

	return isGood ? { ...gradient, colors, blend } : null;
};

/** Another of the same, each of its shapes arranged anew, and as it was otherwise. */
export const rearranged = (gradient: TGradient, seed = newSeed()): TGradient => ({
	...gradient,
	seed,
	moreShapes: reseeded(gradient.moreShapes, seed),
	spots: [],
	shiftX: 0,
	shiftY: 0,
});

/** The same in other colors, but for those that are kept. */
export const recolored = (gradient: TGradient, seed = newSeed()): TGradient => ({
	...gradient,
	colors: colorsFor(gradient.shape, seededRandom(seed), keptIn(gradient), namesOf(gradient.colors)),
});

/** The same shape and what hands did to it, with everything else thrown anew. */
export const thrownAgain = (gradient: TGradient, seed = newSeed()): TGradient => {
	const chance = seededRandom(seed);
	const settings = settingsFor(gradient.shape, chance);

	return {
		...gradient,
		...settings,
		colors: colorsFor(gradient.shape, chance, keptIn(gradient), namesOf(gradient.colors)),
		moreShapes: gradient.moreShapes.map((one) => ({
			...one,
			...besideIn(
				{ size: 1, turn: 0, ...settings },
				one.shape,
				oneOf(PICKED_THROWS[one.shape], chance),
			),
		})),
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

/** Ribs wide enough to see what each of them bends. */
const ofGlass = (chance: TChance) => ({
	amount: round(lerp(0.45, 0.75, chance()), 2),
	size: round(lerp(0.55, 0.9, chance()), 2),
});

/** What a new one can have over it, at the most one of them. */
const EXTRAS: IExtra[] = [
	{
		on: ["fade", "orbit", "gleam"],
		often: 1,
		add: (gradient, chance) => withEffect(gradient, "flutes", ofGlass(chance)),
	},
	{
		on: ["orbit"],
		often: 0.6,
		add: (gradient, chance) =>
			withEffect({ ...gradient, sway: round(lerp(0.5, 1, chance()), 2) }, "trails", {
				amount: round(lerp(0.45, 0.85, chance()), 2),
				size: round(lerp(0.45, 0.85, chance()), 2),
			}),
	},
	{
		on: ["mercury", "pleats", "drape", "dunes", "whirl", "globe", "delta"],
		often: 0.9,
		add: (gradient, chance) =>
			withEffect(gradient, "lamps", {
				amount: round(lerp(0.6, 0.85, chance()), 2),
				size: round(lerp(0.4, 0.8, chance()), 2),
				lamps: twoLamps(chance),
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
		on: ["ember"],
		often: 0.4,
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
	{ on: SHAPES_IN_PAIRS, often: 2, add: withPickedPair },
	...THROWN_EFFECTS.map(
		(one): IExtra => ({
			on: one.on,
			often: one.often,
			add: (gradient, chance) => withThrownEffect(gradient, one, chance),
		}),
	),
];

/** How often there's nothing over it, beside those. */
const NOTHING = 3;
/** Too plain to be a picture with nothing over them. */
const NEVER_BARE: TGradientShape[] = ["fade", "mesh", "bloom"];

const withExtra = (gradient: TGradient, chance: TChance) => {
	const fitting = EXTRAS.filter(({ on }) => on.includes(gradient.shape));
	const none = NEVER_BARE.includes(gradient.shape) ? 0 : NOTHING;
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
	{
		width,
		height,
		shape: last,
		colors = [],
	}: Pick<TGradient, "width" | "height"> & Partial<TGradient>,
	seed = newSeed(),
): TGradient => {
	const chance = seededRandom(seed);
	const others = SMOOTH_SHAPES.map(({ id }) => id).filter(
		(id) => id !== last && !NEVER_COMING.includes(id),
	);
	const first = oneOf(others, chance);
	const shape = SELDOM_THROWN.includes(first) && chance() < SELDOM ? oneOf(others, chance) : first;
	const zoom =
		chance() < ZOOMING ? round(lerp(0.25, 0.7, chance()), 2) * (chance() < 0.75 ? 1 : -1) : 0;
	const made = GradientSchema.parse({
		width,
		height,
		shape,
		...settingsFor(shape, chance),
		colors: colorsFor(shape, chance, keptIn({ colors })),
		loopSeconds: usualSecondsOf(shape),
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

	const isUsual =
		gradient.others.length === 0 && gradient.loopSeconds === usualSecondsOf(gradient.shape);
	const loopSeconds = isUsual ? usualSecondsOf(shape) : gradient.loopSeconds;

	return { ...gradient, ...kept, ...starts, shape, loopSeconds };
};
