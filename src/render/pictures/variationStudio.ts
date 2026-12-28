import { type IPatternPicture } from "#/editor/patterns/patternLink";

import { startPatternWorker } from "../workers/startPatternWorker";
import { NotWantedError, openWorkerPool } from "../workers/workerPool";

import { type IVariationWork, makeVariation } from "./smallPictures";
import type { IVariationPicture } from "./variationPicture";

/** Where variations are drawn, so six pictures of a fine pattern don't hold the page up. */

interface IJob {
	/** What it's for, so all of it can be let go at once. */
	purpose: string;
	work: IVariationWork;
}

export interface IVariationStudio {
	/** Draws a pattern `width` pixels wide, in its turn. */
	draw: (purpose: string, picture: IPatternPicture, width: number) => Promise<IVariationPicture>;
	/** Lets go of all that's asked for, and turns down what's asked next, but for these purposes. */
	keepOnly: (purposes: string[]) => void;
	close: () => void;
}

export const openVariationStudio = (workerCount?: number): IVariationStudio => {
	const pool = openWorkerPool<IJob, IVariationWork, IVariationPicture>({
		start: startPatternWorker,
		workOf: ({ work }) => work,
		makeHere: makeVariation,
		workers: workerCount,
	});
	let wanted: string[] | null = null;

	return {
		draw: (purpose, picture, width) =>
			wanted && !wanted.includes(purpose)
				? Promise.reject(new NotWantedError())
				: pool.ask({ purpose, work: { kind: "variation", picture, width } }),
		keepOnly: (purposes) => {
			wanted = purposes;
			pool.letGo(({ purpose }) => !purposes.includes(purpose));
		},
		close: pool.close,
	};
};
