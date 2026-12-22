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
