import {
	type TEase,
	type TEaseCurve,
	type TKeyValue,
	type TReadyMotion,
} from "../schema/animation";

/** The eases motions are paced with: each a curve of time across and progress up. */
export const EASE = {
	/** Fast off the mark and a long, soft landing: most of what comes in. */
	arrive: [0.16, 1, 0.3, 1],
	/** The same, less sudden. */
	settle: [0.22, 1, 0.36, 1],
	/** Slow to start and faster to the end, never so fast that the eye loses it: most of what goes out. */
	leave: [0.55, 0, 0.86, 0.38],
	/** As something falls. */
	fall: [0.4, 0, 0.9, 0.55],
	/** As something thrown up slows to its highest. */
	climb: [0.1, 0.45, 0.6, 1],
	/** From rest to rest, evenly. */
	glide: [0.65, 0, 0.35, 1],
	/** As a hand draws a line: off at once, and slower to its end. */
	draw: [0.36, 0.2, 0.3, 1],
	/** A front that uncovers: there at once, slower as it gets to the end. */
	passOn: [0.25, 0.25, 0.35, 1],
	/** And one that covers again: off gently, faster to the end. */
	passOff: [0.5, 0.05, 0.75, 0.65],
	/** From rest to rest, as a pendulum swings. */
	swing: [0.37, 0, 0.63, 1],
} satisfies Record<string, TEaseCurve>;

/** One keyframe of a motion; its ease is how it gets from here to the next. */
export interface IMotionKey<T extends TKeyValue = number> {
	at: number;
	value: T;
	ease?: TEase | TEaseCurve;
}

/** When a motion comes in and goes out in a loop so long, in seconds. */
export const timesOf = (
	duration: number,
	motion: Pick<TReadyMotion, "startTime" | "length" | "goesOut">,
) => {
	const start = Math.min(motion.startTime, duration * 0.8);
	/** What goes out needs less time than what comes in, and leaves the loop a breath of nothing. */
	const breath = Math.min(duration * 0.05, 0.2);
	const room = duration - start - breath;
	const inLength = Math.min(motion.length, motion.goesOut ? room * 0.55 : duration - start);
	const outLength = Math.min(motion.length * 0.7, room * 0.38);

	return { start, inLength, outStart: duration - breath - outLength, outLength };
};
