import { clamp, TAU } from "#/lib/math";

/**
 * The light over an Isometric city by the hour. The sun comes up on the left and goes down on the
 * right, so shadows are long at both ends of the day and lie the other way in the evening, and
 * the side that was in shade takes the light. Everything comes back to where it was after 24
 * hours, and what turns around at night (which way shadows lie) does so when it's too dark to see.
 */
export interface ICityLight {
	/** From day at 0 to night at 1. */
	night: number;
	/** How low and warm the sun is, from 0 to 1: at its most just after it's up and before it's gone. */
	warmth: number;
	/** How far a shadow goes on the plan for how high what throws it stands: below 0, the other way. */
	shadowLength: number;
	/** How much of the shadows the light at that hour leaves, from 0 to 1. */
	shadowShare: number;
	/** How many more windows are lit than the setting says: most in the evening, few before dawn. */
	windows: number;
	/** Which side of the houses has the light: 1 is the left one, 0 the right one. */
	fromLeft: number;
}

const HOURS = 24;

export const smoothly = (from: number, to: number, value: number) => {
	const t = clamp((value - from) / (to - from), 0, 1);
	return t * t * (3 - 2 * t);
};

/** Whether it's dark enough for street lamps to be on. */
export const isLitOutside = ({ night }: Pick<ICityLight, "night">) => night > 0.25;

export const cityLightAt = (hour: number): ICityLight => {
	const h = ((hour % HOURS) + HOURS) % HOURS;
	/** How high the sun is: 1 at noon, 0 at 6 and at 18, below 0 under the ground. */
	const sun = Math.cos(((h - 12) / 12) * Math.PI);
	const night = 1 - smoothly(-0.42, 0.3, sun);
	return {
		night,
		warmth: Math.exp(-(((sun - 0.1) / 0.24) ** 2)),
		shadowLength: clamp((12 - h) * 0.183, -1.05, 1.05),
		shadowShare: smoothly(-0.3, 0.04, sun),
		windows: 0.8 + night * (0.2 + 0.65 * Math.cos(((h - 20.5) / HOURS) * TAU)),
		fromLeft: h < 17 ? 1 - smoothly(11.4, 14, h) : smoothly(20, 22, h),
	};
};
