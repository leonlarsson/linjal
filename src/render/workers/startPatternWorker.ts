/**
 * Starts a worker for patterns.
 * They're one script because each would hold all the kinds, a quarter of a megabyte to load.
 * Whichever comes first loads it for the others.
 */
export const startPatternWorker = () =>
	new Worker(new URL("./patternWorker.ts", import.meta.url), { type: "module" });
