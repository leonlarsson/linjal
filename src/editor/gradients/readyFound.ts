import { gradientEffectOf } from "#/doc/gradients/gradientEffects";
import type {
	TGradient,
	TGradientEffectKind,
	TGradientShape,
} from "#/doc/gradients/gradientSchema";
import { gradientShapeOf } from "#/doc/gradients/gradientShapes";
import { colorWordsOf } from "#/lib/colorWords";
import { matchesFilter } from "#/lib/matchesFilter";

import { GRADIENT_PATTERNS } from "./gradientPatterns";
import { type IReadyGradient, READY_GRADIENTS } from "./readyGradients";
import TONES from "./readyTones.json";

const hasEffect = ({ effects }: TGradient, wanted: TGradientEffectKind) =>
	effects.some(({ kind }) => kind === wanted);

/** What the ready-made ones look like: by their shape, or by what lies over them. */
const LOOKS: {
	id: string;
	name: string;
	/** What someone would call a gradient of it. */
	word: string;
	shapes?: TGradientShape[];
	effects?: TGradientEffectKind[];
}[] = [
	{ id: "cloth", name: "Cloth", word: "Silk", shapes: ["drape", "whirl"] },
	{ id: "metal", name: "Metal", word: "Metal", shapes: ["mercury", "gleam"] },
	{ id: "paint", name: "Paint", word: "Liquid", shapes: ["ink"] },
	{ id: "soft", name: "Soft", word: "Soft", shapes: ["mesh", "bloom", "fade"] },
	{ id: "glow", name: "Glow", word: "Glowing", shapes: ["ember", "smoke", "ring", "cocoon"] },
	{ id: "streaks", name: "Streaks", word: "Motion blur", effects: ["streaks"] },
	{
		id: "sky",
		name: "Sky",
		word: "Sky",
		shapes: ["orbit", "aurora", "shore", "clouds", "globe"],
		effects: ["stars"],
	},
	{ id: "hills", name: "Hills", word: "Layered", shapes: ["dunes", "haze", "sheets"] },
	{
		id: "stone",
		name: "Stone and shell",
		word: "Stone and shell",
		shapes: ["strata", "nacre", "echo"],
	},
	{ id: "pleats", name: "Pleats", word: "Striped", shapes: ["pleats"] },
	{
		id: "strands",
		name: "Strands",
		word: "Flowing line",
		shapes: ["strands", "cords", "plume", "filament", "delta", "fringe"],
	},
	{
		id: "light",
		name: "Light",
		word: "Light ray",
		shapes: ["sunburst", "beams", "lens"],
		effects: ["rays"],
	},
	{
		id: "glass",
		name: "Glass",
		word: "Glass",
		shapes: ["carafe", "veil", "cellophane", "lens"],
		effects: ["flutes", "frost", "rain"],
	},
	{ id: "water", name: "Water", word: "Water", shapes: ["pool"], effects: ["puddle"] },
	{ id: "rain", name: "Rain", word: "Rainy", effects: ["rain", "downpour", "puddle"] },
	{
		id: "print",
		name: "Print",
		word: "Halftone and dither",
		effects: ["dither", "dots", "pixels"],
	},
];

const looksLike = (gradient: TGradient, { shapes = [], effects = [] }: (typeof LOOKS)[number]) =>
	shapes.includes(gradient.shape) || effects.some((kind) => hasEffect(gradient, kind));

/** What one looks like most, if like any. */
export const lookOf = ({ gradient }: IReadyGradient) =>
	LOOKS.find((look) => looksLike(gradient, look));

/** What the ready-made ones can be narrowed down to. */
export const READY_GROUPS: {
	id: string;
	name: string;
	has: (ready: IReadyGradient) => boolean;
}[] = [
	{ id: "all", name: "All", has: () => true },
	...LOOKS.map((look) => ({
		id: look.id,
		name: look.name,
		has: ({ gradient }: IReadyGradient) => looksLike(gradient, look),
	})),
	{ id: "pairs", name: "Two shapes", has: ({ gradient }) => gradient.moreShapes.length > 0 },
	{ id: "ribbons", name: "Ribbons", has: ({ gradient }) => gradient.ribbons.length > 0 },
	{ id: "trails", name: "Trails", has: ({ gradient }) => hasEffect(gradient, "trails") },
	{ id: "extras", name: "Extras", has: ({ isExtra }) => isExtra },
];

/** Everything a search finds a gradient by: its name, its shape, what lies over it and its colors. */
export const wordsOfGradient = (name: string, gradient: TGradient) => {
	const colors = gradient.colors.map(({ color }) => color);

	return [
		name,
		...[gradient, ...gradient.moreShapes].flatMap(({ shape }) => [
			gradientShapeOf(shape).name,
			// Said of what's in it, and not of how the whole of it looks.
			gradientShapeOf(shape).line.replace(/\b(light|dark)\b/gi, ""),
		]),
		gradient.ribbons.length > 0 && "ribbons",
		...gradient.effects.flatMap(({ kind, pattern }) => [
			gradientEffectOf(kind).name,
			GRADIENT_PATTERNS.find(({ id }) => id === pattern)?.name,
		]),
		...gradient.ribbons.map(({ text }) => text),
		...colorWordsOf(colors),
		gradient.others.length > 0 && "loop",
	]
		.filter(Boolean)
		.join(" ");
};

/** Those a search finds, by the words of each. */
export const foundBy = <T>(all: T[], wordsOf: (one: T) => string, query: string) => {
	const wanted = query.trim().toLowerCase();

	return wanted === "" ? all : all.filter((one) => matchesFilter(wordsOf(one), wanted));
};

/** Which are dark, light or vivid, as seen on the picture of each: their colors alone don't say. */
const tonesOf = (id: string) =>
	Object.entries(TONES).flatMap(([tone, ids]) => (ids.includes(id) ? [tone] : []));

const READY_WORDS = new Map(
	READY_GRADIENTS.map(({ id, name, gradient }) => [
		id,
		[wordsOfGradient(name, gradient), ...tonesOf(id)].join(" "),
	]),
);

export const wordsOfReady = ({ id, name }: IReadyGradient) => READY_WORDS.get(id) ?? name;
