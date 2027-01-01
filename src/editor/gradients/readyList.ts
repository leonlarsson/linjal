import { gradientEffectOf } from "#/doc/gradients/gradientEffects";
import { GRADIENT_SHAPE_LIST } from "#/doc/gradients/gradientShapes";
import { colorWordsOf } from "#/lib/colorWords";

import { type IReadyGradient, READY_GRADIENTS } from "./readyGradients";
import { READY_LOOPS } from "./readyLoops";

const lineOf = ({ id, gradient: { colors, effects, moreShapes, ribbons } }: IReadyGradient) => {
	const more = [
		...moreShapes.map(({ shape }) => shape),
		...effects.map(({ kind }) => gradientEffectOf(kind).name.toLowerCase()),
		...(ribbons.length > 0 ? ["ribbons"] : []),
	];
	const words = colorWordsOf(colors.map(({ color }) => color)).join(" ");

	return `${id}: ${words}${more.length > 0 ? `, with ${more.join(", ")}` : ""}`;
};

/** Every ready-made gradient and loop in a line each, for a language model to choose from. */
export const readyList = (origin: string) =>
	[
		`# Every ready-made gradient, by its shape: its id, its colors from dark to light, and what else is in it. Each is at ${origin}/gradients/<id>`,
		"## Loops, each through several gradients",
		...READY_LOOPS.map(({ id, through }) => `${id}: ${through.join(", ")}`),
		...GRADIENT_SHAPE_LIST.flatMap((shape) => [
			`\n## ${shape.id}: ${shape.line.toLowerCase()}`,
			...READY_GRADIENTS.filter(({ gradient }) => gradient.shape === shape.id).map(lineOf),
		]),
		"",
	].join("\n");
