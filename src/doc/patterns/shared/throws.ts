import { seededRandom, thousandths } from "#/lib/math";

/** The ways to throw a number, a choice or a chance, all from one seed. */
export const throwsOf = (seed: number) => {
	const random = seededRandom(seed);
	const between = (from: number, to: number) => thousandths(from + random() * (to - from));
	const whole = (from: number, to: number) => Math.floor(from + random() * (to - from + 1));
	const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)];
	const chance = (share: number) => random() < share;

	return { between, whole, pick, chance };
};

export type TThrows = ReturnType<typeof throwsOf>;
