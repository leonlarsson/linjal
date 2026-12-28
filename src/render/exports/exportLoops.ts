/**
 * How many times over an export holds its loop. It's asked for either way, as a number of loops
 * or as a length, and always comes out as whole loops, so the end of the file meets its start.
 */

/** What was asked for: so many loops, or about so many seconds. */
export type TWantedLoops = { loops: number } | { seconds: number };

/** The longest file made by repeating a loop, in seconds: past this it's a file nobody can send. */
export const MOST_REPEATED_SECONDS = 600;

/** How many times a loop of this length can repeat in one file. */
export const mostLoopsOf = (loopSeconds: number) =>
	Math.max(Math.floor(MOST_REPEATED_SECONDS / loopSeconds + 1e-6), 1);

/**
 * The whole loops that come nearest to what was asked for: at least one. A length stays what was
 * asked for as the loop itself gets faster, slower or shorter, and a number of loops stays that
 * number.
 */
export const loopsFor = (wanted: TWantedLoops, loopSeconds: number) => {
	const loops = "loops" in wanted ? wanted.loops : wanted.seconds / loopSeconds;

	return Math.min(Math.max(Math.round(loops), 1), mostLoopsOf(loopSeconds));
};

/**
 * What a file does when it comes to the end of its part: starts over (`loop`), runs home again
 * the way it came and then starts over (`backAndForth`), or stops there (`once`).
 */
export type TPlayback = "loop" | "backAndForth" | "once";

/** How many frames a part takes, from how many steps long it is. */
export const framesFor = (steps: number, playback: TPlayback = "loop") =>
	({ loop: steps, backAndForth: steps * 2, once: steps + 1 })[playback];

/** How many frames' time a part lasts: a last frame to stop on takes none of its own. */
export const lastingFramesOf = (count: number, playback: TPlayback = "loop") =>
	playback === "once" ? Math.max(count - 1, 1) : count;

/**
 * How far into its part a frame is, from 0 to 1. A loop stops a frame short of the end, which is
 * its start again. Back and forth, the first half of the frames run to the end and the rest run
 * home, each end shown once: whatever the part, the frame after the last is the first. Played
 * once, the last frame is the very end, so what it stops on is how the animation ends.
 */
export const shareOfFrame = (frame: number, count: number, playback: TPlayback = "loop") => {
	if (playback === "backAndForth") {
		return 1 - Math.abs(1 - (2 * frame) / count);
	}

	return frame / lastingFramesOf(count, playback);
};

/** The part of the loop asked for, and which of its ends was set last. */
export interface IWantedPart {
	start: number;
	end: number;
	last: "start" | "end";
}

/** The shortest part of a loop there is, in seconds. */
const SHORTEST_PART = 0.1;

/**
 * The part of a loop to export. The end set last stands: one put past the other lets go of that
 * other one, which goes back to its end of the loop, rather than being held to a sliver beside it.
 */
export const partOf = ({ start, end, last }: IWantedPart, duration: number) => {
	const shortest = Math.min(SHORTEST_PART, duration);

	if (last === "start") {
		const from = Math.min(Math.max(start, 0), duration - shortest);

		return { start: from, end: end - from < shortest - 1e-9 ? duration : Math.min(end, duration) };
	}

	const to = Math.min(Math.max(end, shortest), duration);

	return { start: to - start < shortest - 1e-9 ? 0 : Math.max(start, 0), end: to };
};
