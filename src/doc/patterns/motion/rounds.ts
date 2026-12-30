import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import type { TEaseCurve } from "#/doc/schema/animation";

import type { IPatternMotionPreset, TPatternTrack } from "./presetTypes";

/** The speeds under once round a loop. */
const SLOW_SPEEDS = [0.25, 0.5, 0.75];

/** Every speed a preset can be set to, in rounds of a loop. */
export const PRESET_SPEEDS = [...SLOW_SPEEDS, 1, 2, 3, 4, 5, 6, 7, 8];

/**
 * An even pace that only softens where it turns.
 * At its quickest it's 1.25 times its average, so every slow speed stays under the pace of 1.
 */
const TURNING: TEaseCurve = [0.2, 0, 0.8, 1];

export const isNear = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** Why a preset goes no slower than once round in these settings, or null when it does. */
export const whyNoSlower = (
	{ slowerOff }: Pick<IPatternMotionPreset, "slowerOff">,
	settings: TPatternSettings,
) => (typeof slowerOff === "function" ? slowerOff(settings) : (slowerOff ?? null));

/**
 * From one value on through so many rounds of `unit` over the loop, so it loops.
 * Whole rounds go on at an even pace, and part of one goes half as far and comes back.
 */
export const throughRounds = (
	property: string,
	from: number,
	unit: number,
	rounds: number,
	duration: number,
): TPatternTrack => {
	const isWhole = isNear(rounds, Math.round(rounds));
	const values = isWhole
		? [from, from + Math.round(rounds) * unit]
		: [from, from + (rounds * unit) / 2, from];

	return {
		property,
		keys: values.map((value, index) => ({
			id: `${property}-${index}`,
			time: (duration * index) / (values.length - 1),
			value,
			...(isWhole ? { ease: "linear" as const } : { ease: "custom" as const, easeCurve: TURNING }),
		})),
	};
};

/** How many rounds `throughRounds()` made a track of, or null when it didn't. */
const roundsOf = ({ keys }: TPatternTrack, duration: number, unit: number) => {
	const [first, second, last] = keys;
	const ease = keys.length === 2 ? "linear" : "custom";

	if (
		keys.length < 2 ||
		keys.length > 3 ||
		keys.some(({ value }) => typeof value !== "number") ||
		!keys.every(({ time }, index) => isNear(time, (duration * index) / (keys.length - 1))) ||
		!keys.slice(0, -1).every((key) => key.ease === ease)
	) {
		return null;
	}

	const rounds = (second.value as number) / unit - (first.value as number) / unit;

	if (!last) {
		return isNear(rounds, Math.round(rounds)) ? Math.round(rounds) : null;
	}

	const isTurning = keys
		.slice(0, -1)
		.every(({ easeCurve }) => easeCurve?.every((part, index) => part === TURNING[index]));

	return last.value === first.value && isTurning ? rounds * 2 : null;
};

/** The speed of a track that goes round `turns` times a loop at a speed of 1, or null when it's no preset's. */
export const speedOf = (track: TPatternTrack, duration: number, unit = 1, turns = 1) => {
	const rounds = roundsOf(track, duration, unit);

	if (rounds === null || rounds <= 0) {
		return null;
	}

	const speed = rounds / turns;

	return speed >= 1 && isNear(speed, Math.round(speed))
		? Math.round(speed)
		: (SLOW_SPEEDS.find((one) => isNear(one, speed)) ?? null);
};
