import { gradientEffectOf } from "#/doc/gradients/gradientEffects";
import type { TGradient, TGradientEffectKind } from "#/doc/gradients/gradientSchema";
import { gradientShapeOf } from "#/doc/gradients/gradientShapes";
import { colorWordsOf } from "#/lib/colorWords";
import { matchesFilter } from "#/lib/matchesFilter";

import { GRADIENT_PATTERNS } from "./gradientPatterns";
import { type IReadyGradient, READY_GRADIENTS } from "./readyGradients";
import TONES from "./readyTones.json";

const hasEffect = ({ effects }: TGradient, wanted: TGradientEffectKind) =>
	effects.some(({ kind }) => kind === wanted);

export type TReadyGroup = "all" | "ribbons" | "trails" | "extras";

/** What the ready-made ones can be narrowed down to, besides a shape. */
export const READY_GROUPS: {
	id: TReadyGroup;
	name: string;
	has: (ready: IReadyGradient) => boolean;
}[] = [
	{ id: "all", name: "All", has: () => true },
	{ id: "ribbons", name: "Ribbons", has: ({ gradient }) => gradient.ribbons.length > 0 },
	{ id: "trails", name: "Trails", has: ({ gradient }) => hasEffect(gradient, "trails") },
	{ id: "extras", name: "Extras", has: ({ isExtra }) => isExtra },
];

/** Everything a search finds a gradient by: its name, its shape, what lies over it and its colors. */
export const wordsOfGradient = (name: string, gradient: TGradient) => {
	const colors = gradient.colors.map(({ color }) => color);

	return [
		name,
		gradientShapeOf(gradient.shape).name,
		// Said of what's in it, and not of how the whole of it looks.
		gradientShapeOf(gradient.shape).line.replace(/\b(light|dark)\b/gi, ""),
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
