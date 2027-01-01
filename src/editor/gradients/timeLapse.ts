import { ownLookOf } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";

/** How much of a time lapse is what came of it, playing, and for how many seconds at the most. */
const ENDING = 0.3;
const MOST_ENDING = 5;

/** How a gradient was made, as a film: what was done to it one after another, and then it plays. */
export interface ITimeLapse {
	/** All it was on the way, as one loop, however many there are. */
	made: TGradient;
	/** How long those take, and all of it, in seconds. */
	making: number;
	seconds: number;
}

/** One at rest: in a time lapse nothing moves but what's done to it. */
const atRest = (gradient: TGradient): TGradient => ({
	...gradient,
	sway: 0,
	stay: 1,
	others: [],
	place: 0,
	// That one was kept is nothing to see.
	colors: gradient.colors.map(({ isKept: _isKept, ...color }) => color),
	effects: gradient.effects
		.filter(({ kind }) => kind !== "trails")
		.map((effect) => ({
			...effect,
			lamps: effect.lamps.map((lamp) => ({ ...lamp, swing: 0 })),
		})),
});

/** Whether another gradient came in its place, rather than something being done to it. */
const isAnother = (one: TGradient, next: TGradient) =>
	one.seed !== next.seed && JSON.stringify(one.colors) !== JSON.stringify(next.colors);

/** All that a gradient was since it came, by the pictures there were before it, each as it was at rest. */
export const stagesOf = (past: TGradient[], gradient: TGradient) => {
	const all = [...past, gradient];
	const came = all.reduce((at, one, i) => (i > 0 && isAnother(all[i - 1], one) ? i : at), 0);
	const { width, height } = gradient;

	return all
		.slice(came)
		.map((one) => ({ ...atRest(one), width, height }))
		.filter((one, i, stages) => i === 0 || JSON.stringify(one) !== JSON.stringify(stages[i - 1]));
};

/** A time lapse of so many seconds, or null where nothing was done to it. */
export const timeLapseOf = (stages: TGradient[], seconds: number): ITimeLapse | null => {
	const [first, ...then] = stages;

	if (then.length === 0) {
		return null;
	}

	return {
		made: { ...first, others: then.map((one, i) => ({ id: `o${i + 1}`, ...ownLookOf(one) })) },
		making: seconds - Math.min(seconds * ENDING, MOST_ENDING),
		seconds,
	};
};
