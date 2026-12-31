import type { TGradient, TGradientShape } from "#/doc/gradients/gradientSchema";
import { gradientShapeOf } from "#/doc/gradients/gradientShapes";
import { lerp, round, seededRandom, type TChance } from "#/lib/math";

export const oneOf = <T>(all: readonly T[], chance: TChance) =>
	all[Math.min(Math.floor(chance() * all.length), all.length - 1)];

/** A shape arranged as one of those picked by eye. */
export const arranged = (shape: TGradientShape, pick: number) => {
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
