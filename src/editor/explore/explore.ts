import type { ISize } from "#/doc/artboard";
import { STILL, settingsAt } from "#/doc/patterns/motion/patternMotion";
import { motionAfterThrow } from "#/doc/patterns/motion/usingPresets";
import {
	type IMoodStep,
	type IPatternVariation,
	type TVariationWay,
	VARIATION_COUNT,
} from "#/doc/patterns/variations";

import { DEFAULT_GRID, type IPatternPicture } from "../patterns/patternLink";

/**
 * Explore: walls within walls. A wall is one pattern, large, with six round it, each a step away:
 * three near it and three further off (`doc/patterns/variations.ts`). Going
 * to one of the six makes it the large one of a wall of its own, for as long as someone likes.
 * Where it's been is a trail, which is gone back along the way it was come.
 */

/** A pattern somewhere on a wall. Its pictures are kept by its `id`, so it's the same one wherever it goes. */
export interface IExploreStep {
	id: string;
	picture: IPatternPicture;
	/** What it is beside the one it was round, in a word or two: "Busier", "Ember colors". Nothing for one that's on no wall. */
	change: string;
	/** The step of a mood it's a step of, which one of its own six goes on from. */
	mood?: IMoodStep;
	/** Raised for another six round it. */
	turn: number;
	/** What its six all differ in, where that was asked for; a bit of all without it. */
	differsIn?: TVariationWay;
}

/** The six round a pattern: undefined until it's known, null where there's nothing to put. */
export type TSix = readonly (IExploreStep | null | undefined)[];

export const NO_SIX: TSix = Array.from({ length: VARIATION_COUNT }, () => undefined);

/** What a wall is known by: the pattern and which of its sixes. */
export const wallKeyOf = ({ id, turn, differsIn }: IExploreStep) =>
	`${id}:${turn}${differsIn ? `-${differsIn}` : ""}`;

/** The pattern as its pictures show it: still, as its loop begins. */
export const stillOf = (picture: IPatternPicture): IPatternPicture => ({
	...picture,
	grid: DEFAULT_GRID,
	settings: settingsAt(picture.settings, picture.motion ?? STILL, 0),
	motion: undefined,
});

/** A pattern that's on no wall yet, by an id that's the same each time it's come to. */
export const stepOf = (id: string, picture: IPatternPicture): IExploreStep => ({
	id,
	picture: { ...picture, grid: DEFAULT_GRID },
	change: "",
	turn: 1,
});

/** One of the six round a pattern is known by its way there, so it's the same after a reload. */
export const idAt = (from: IExploreStep, place: number) => `${wallKeyOf(from)}/${place}`;

/** A variation as one of the six round `from`, as large, and moving as that does where it can. */
export const stepOfVariation = (
	from: IExploreStep,
	{ settings, change, step }: IPatternVariation,
	place: number,
): IExploreStep => {
	const { picture } = from;
	const { motion } = picture;

	return {
		id: idAt(from, place),
		picture: {
			...picture,
			settings,
			motion: motion && motionAfterThrow(motion, picture.settings, settings, true),
		},
		change,
		mood: step,
		turn: 1,
		// What someone asked for goes on being so, for as far as they go.
		differsIn: from.differsIn,
	};
};

/** Every pattern gone to, the first wall's first, and which of them is the one it's at. */
export interface ITrail {
	steps: IExploreStep[];
	at: number;
}

export const hereOf = ({ steps, at }: ITrail) => steps[at];

/** On to another: what had been gone back from is let go, unless it's the very next. */
export const trailTo = ({ steps, at }: ITrail, step: IExploreStep): ITrail => {
	const here = steps[at];

	if (here.id === step.id && here.turn === step.turn) {
		// The same wall with others round it: no further in, and no way back that isn't in the menu.
		return wallKeyOf(here) === wallKeyOf(step)
			? { steps, at }
			: { steps: [...steps.slice(0, at), step], at };
	}

	const next = steps[at + 1];

	if (next && wallKeyOf(next) === wallKeyOf(step)) {
		return { steps, at: at + 1 };
	}

	return { steps: [...steps.slice(0, at + 1), step], at: at + 1 };
};

/** Back or forward to a place on the trail, as far as it goes. */
export const trailAt = ({ steps }: ITrail, at: number): ITrail => ({
	steps,
	at: Math.min(Math.max(at, 0), steps.length - 1),
});

/** How large a pattern's picture is beside its height, kept to what a wall has room for. */
export const shapeOf = ({ width, height }: ISize) => Math.min(Math.max(width / height, 0.5), 2.6);
