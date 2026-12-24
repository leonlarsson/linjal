/**
 * Starts a worker for patterns, whatever it's to make: a picture in hand or a loop's frames
 * (`usePatternList()`), that picture drawn (`usePainter()`), or small ones (`workerPool.ts`). They're one script because each
 * would hold all the kinds, a quarter of a megabyte to load: whichever comes first loads it for
 * the others.
 */
export const startPatternWorker = () =>
	new Worker(new URL("./patternWorker.ts", import.meta.url), { type: "module" });
