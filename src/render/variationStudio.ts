import type { IPatternPicture } from "#/editor/patternLink";

import { drawVariation, type IVariationPicture } from "./variationPicture";
import type { IVariationReply, IVariationRequest } from "./variationWorker";

/**
 * Where variations are drawn: a few workers with one queue, so six pictures of a fine pattern
 * don't hold the page up, and are done about as many times sooner as there are workers.
 */

/** The page keeps a core to itself, and what's in hand has a worker of its own already. */
const WORKERS = Math.max(
	1,
	Math.min(3, (typeof navigator === "undefined" ? 2 : navigator.hardwareConcurrency) - 1),
);

/** Why a picture that was asked for never came: it's no longer wanted. */
export class NotWantedError extends Error {}

interface IJob {
	id: number;
	/** What it's for, so all of it can be let go at once. */
	purpose: string;
	picture: IPatternPicture;
	width: number;
	resolve: (made: IVariationPicture) => void;
	reject: (reason: unknown) => void;
}

export interface IVariationStudio {
	/** Draws a pattern `width` pixels wide, in its turn. */
	draw: (purpose: string, picture: IPatternPicture, width: number) => Promise<IVariationPicture>;
	/** Lets go of all that's asked for, and turns down what's asked next, but for these purposes. */
	keepOnly: (purposes: string[]) => void;
	close: () => void;
}

export const openVariationStudio = (workerCount = WORKERS): IVariationStudio => {
	const waiting: IJob[] = [];
	/** What each worker is on, null when it's free. */
	const workers = new Map<Worker, IJob | null>();
	let nextId = 1;
	let isDrawingHere = false;
	let wanted: string[] | null = null;
	let isClosed = false;

	/** The page draws one itself, then lets itself breathe before the next. */
	const drawHere = async (job: IJob) => {
		isDrawingHere = true;
		await new Promise((resolve) => setTimeout(resolve, 0));
		try {
			job.resolve(await drawVariation(job.picture, job.width));
		} catch (error) {
			job.reject(error);
		}
		isDrawingHere = false;
		pump();
	};

	const addWorker = () => {
		try {
			const worker = new Worker(new URL("./variationWorker.ts", import.meta.url), {
				type: "module",
			});
			workers.set(worker, null);
			worker.onmessage = ({ data }: MessageEvent<IVariationReply>) => {
				const job = workers.get(worker);
				workers.set(worker, null);
				if (job && data.id === job.id) {
					if (data.made) {
						job.resolve(data.made);
					} else {
						waiting.unshift(job);
						closeWorker(worker);
					}
				}
				pump();
			};
			worker.onerror = () => {
				const job = workers.get(worker);
				if (job) {
					waiting.unshift(job);
				}
				closeWorker(worker);
				pump();
			};
		} catch {
			// No workers here: the page draws them.
		}
	};
	const closeWorker = (worker: Worker) => {
		workers.delete(worker);
		worker.terminate();
	};

	const pump = () => {
		if (isClosed) {
			return;
		}
		for (const [worker, job] of workers) {
			if (job === null) {
				const next = waiting.shift();
				if (!next) {
					return;
				}
				workers.set(worker, next);
				worker.postMessage({
					id: next.id,
					picture: next.picture,
					width: next.width,
				} satisfies IVariationRequest);
			}
		}
		if (workers.size === 0 && !isDrawingHere) {
			const next = waiting.shift();
			if (next) {
				void drawHere(next);
			}
		}
	};

	const keepOnly = (purposes: string[]) => {
		wanted = purposes;
		for (let i = waiting.length - 1; i >= 0; i--) {
			if (!purposes.includes(waiting[i].purpose)) {
				waiting.splice(i, 1)[0].reject(new NotWantedError());
			}
		}
	};

	for (let i = 0; i < workerCount; i++) {
		addWorker();
	}

	return {
		draw: (purpose, picture, width) =>
			new Promise((resolve, reject) => {
				if (isClosed || (wanted && !wanted.includes(purpose))) {
					reject(new NotWantedError());
					return;
				}
				waiting.push({ id: nextId++, purpose, picture, width, resolve, reject });
				pump();
			}),
		keepOnly,
		close: () => {
			isClosed = true;
			keepOnly([]);
			for (const [worker, job] of workers) {
				worker.terminate();
				job?.reject(new NotWantedError());
			}
			workers.clear();
		},
	};
};
