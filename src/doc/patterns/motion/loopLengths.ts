import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { MOST_SQUARES } from "../oneLine/oneLineCourse";

/** The size of picture a loop's pace is worked out for, since the settings don't say their own. */
const USUAL_AREA = 1920 * 1080;

/** About how long One line's line is, in px. */
export const lengthOfLine = ({ size }: TPatternSettings) =>
	USUAL_AREA / Math.max(size, Math.sqrt(USUAL_AREA / MOST_SQUARES));

/** As whole seconds, no longer than a loop can be set to. */
export const loopOf = (seconds: number) => Math.round(Math.min(Math.max(seconds, 4), 20));

/**
 * How long One line's loop is for what runs along it to be easy to follow, the quickest of it.
 * A pulse goes on to where the next one was, as often as its speed says, a swell to the next swell.
 */
export const loopOfFlow = (settings: TPatternSettings) => {
	const { pulses, swells } = settings.oneLine;
	const places = pulses
		.filter(({ strength }) => strength > 0)
		.map(({ count, speed }) => Math.abs(speed) / count);
	const spacings = swells.filter(({ strength }) => strength > 0).map(({ spacing }) => spacing);

	return places.some((share) => share > 0)
		? loopOf((lengthOfLine(settings) * Math.max(...places)) / 700)
		: loopOf((Math.max(...spacings, 6) * settings.size) / 90);
};

/**
 * How a city's day goes by: by which hour it has come how far, as a share of it.
 * Noon and the dead of night are over sooner than dawn, and dusk, the best of it, has the most time.
 */
export const DAY_PACE = [
	{ hour: 4, share: 0 },
	{ hour: 8, share: 0.18 },
	{ hour: 14.5, share: 0.36 },
	{ hour: 21.5, share: 0.79 },
	{ hour: 28, share: 1 },
];
