import { clamp } from "#/lib/math";

/**
 * The light over an Isometric city by the hour. The sun comes up on the left and goes down on the
 * right, so shadows are long at both ends of the day and lie the other way in the evening, and
 * the side that was in shade takes the light. Between day and night there are two lights of their
 * own, and both take their time: first the low sun's gold, then the blue that's left in the sky
 * once it's gone, with the windows coming on in it. Everything comes back to where it was after 24
 * hours, and what turns around at night (which way shadows lie) does so when it's too dark to see.
 */
export interface ICityLight {
	/** From day at 0 to night at 1. */
	night: number;
	/** How golden it is, from 0 to 1: while the sun is low. */
	gold: number;
	/** How blue it is, from 0 to 1: once the sun is gone and the sky still gives light. */
	blue: number;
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

/** How the light is at some hours; between two of them it goes from one to the other. */
const STOPS = [
	{ at: 0, night: 1, gold: 0, blue: 0, shadowShare: 0, windows: 1.05 },
	{ at: 3.4, night: 0.94, gold: 0, blue: 0.12, shadowShare: 0, windows: 0.5 },
	{ at: 4.9, night: 0.5, gold: 0, blue: 1, shadowShare: 0, windows: 0.55 },
	{ at: 6, night: 0.16, gold: 0.62, blue: 0.4, shadowShare: 0.35, windows: 0.75 },
	{ at: 7, night: 0, gold: 1, blue: 0, shadowShare: 1, windows: 0.8 },
	{ at: 9, night: 0, gold: 0.2, blue: 0, shadowShare: 1, windows: 0.7 },
	{ at: 11, night: 0, gold: 0, blue: 0, shadowShare: 1, windows: 0.65 },
	{ at: 14, night: 0, gold: 0.06, blue: 0, shadowShare: 1, windows: 0.7 },
	{ at: 15.8, night: 0, gold: 0.6, blue: 0, shadowShare: 1, windows: 0.8 },
	{ at: 17.2, night: 0.02, gold: 1, blue: 0, shadowShare: 1, windows: 1 },
	{ at: 18.2, night: 0.16, gold: 0.72, blue: 0.4, shadowShare: 0.4, windows: 1.3 },
	{ at: 19.4, night: 0.46, gold: 0, blue: 1, shadowShare: 0, windows: 1.9 },
	{ at: 20.6, night: 0.7, gold: 0, blue: 0.75, shadowShare: 0, windows: 2 },
	{ at: 22.2, night: 1, gold: 0, blue: 0, shadowShare: 0, windows: 1.6 },
	{ at: 24, night: 1, gold: 0, blue: 0, shadowShare: 0, windows: 1.05 },
];

type TStop = (typeof STOPS)[number];

/** How far before and after an hour its light is taken from, so nothing turns sharply at a stop. */
const SOFT = [-0.6, -0.36, -0.12, 0.12, 0.36, 0.6];

const inDay = (hour: number) => ((hour % HOURS) + HOURS) % HOURS;

const amountAt = (hour: number, key: keyof TStop) =>
	SOFT.reduce((sum, off) => {
		const h = inDay(hour + off);
		const next = STOPS.findIndex(({ at }) => at > h);
		const [from, to] = [STOPS[next - 1], STOPS[next]];

		return sum + from[key] + ((to[key] - from[key]) * (h - from.at)) / (to.at - from.at);
	}, 0) / SOFT.length;

/** Whether it's dark enough for street lamps to be on. */
export const isLitOutside = ({ night }: Pick<ICityLight, "night">) => night > 0.2;

export const cityLightAt = (hour: number): ICityLight => {
	const h = inDay(hour);
	const off = 12 - h;

	return {
		night: amountAt(h, "night"),
		gold: amountAt(h, "gold"),
		blue: amountAt(h, "blue"),
		// Longer and longer the lower the sun is.
		shadowLength: clamp(off * 0.14 + off ** 3 * 0.0032, -1.5, 1.5),
		shadowShare: amountAt(h, "shadowShare"),
		windows: amountAt(h, "windows"),
		fromLeft: h < 17 ? 1 - smoothly(11, 14.4, h) : smoothly(21.4, 23.4, h),
	};
};
