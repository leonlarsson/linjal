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
 * How far into its part a frame is, from 0 to 1. Back and forth, the first half of the frames run
 * to the end and the rest run home again, each end shown once: whatever the part, the frame after
 * the last is the first.
 */
export const shareOfFrame = (frame: number, count: number, isBackAndForth = false) =>
	isBackAndForth ? 1 - Math.abs(1 - (2 * frame) / count) : frame / count;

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
