import { skyFor } from "#/doc/gradients/gradientDay";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { usualSecondsOf } from "#/doc/gradients/gradientShapes";

import { loopThrough } from "./loop";

/** The hours a loop through a day stops at: dawn, morning, noon, sundown, dusk and midnight. */
const STOPS = [6, 8.5, 13, 18.5, 20.25, 0];
const DAY_SECONDS = 24;

/** The same gradient in the sky's colors at an hour, which then stay. */
export const inLightOf = (gradient: TGradient, hour: number): TGradient => ({
	...gradient,
	colors: skyFor(gradient, hour),
	followsDay: false,
});

/** The same gradient from dawn to night, as a loop. */
export const throughDay = (gradient: TGradient): TGradient => ({
	...loopThrough(STOPS.map((hour) => ({ ...inLightOf(gradient, hour), others: [], place: 0 }))),
	loopSeconds: Math.max(DAY_SECONDS, usualSecondsOf(gradient.shape) * 2),
});

const sameColors = (one: TGradient, other: TGradient) =>
	one.colors.length === other.colors.length &&
	one.colors.every(
		({ color, at }, i) => color === other.colors[i].color && at === other.colors[i].at,
	);

/** What was changed on one that follows the day: with other colors than the sky's, it no longer does. */
export const keptToDay = (shown: TGradient, next: TGradient): TGradient =>
	next.followsDay && shown.followsDay && !sameColors(shown, next)
		? { ...next, followsDay: false }
		: next;
