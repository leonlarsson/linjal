import { useEffect, useSyncExternalStore } from "react";

import { type IPatternPicture } from "#/editor/patterns/patternLink";
import { keepOnHotReload } from "#/lib/hot";

import { startPatternWorker } from "../workers/startPatternWorker";
import { type IWorkerPool, NotWantedError, openWorkerPool } from "../workers/workerPool";

import { type IFileWork, makeFile } from "./smallPictures";

/** How wide a picture is made: twice what a tile of the gallery shows it at, for a fine screen. */
const PICTURE_WIDTH = 640;

/** How long the workers are kept once there's nothing left to make. */
const WORKER_REST_MS = 5000;

interface IJob {
	id: string;
	pictureOf: () => IPatternPicture;
}

interface IPictures {
	/** Every picture made this visit, as the address of its file: they never change, so each is made once. */
	made: Map<string, string>;
	/** How many places want each picture that's asked for and not made yet. */
	wanted: Map<string, number>;
	/** Those waiting their turn or being made. */
	asked: Set<string>;
	listeners: Set<() => void>;
	pool: IWorkerPool<IJob, Blob>;
}

const pictures = keepOnHotReload<IPictures>("pattern-pictures", () => ({
	made: new Map(),
	wanted: new Map(),
	asked: new Set(),
	listeners: new Set(),
	pool: openWorkerPool<IJob, IFileWork, Blob>({
		start: startPatternWorker,
		workOf: ({ pictureOf }) => ({ kind: "file", picture: pictureOf(), width: PICTURE_WIDTH }),
		makeHere: makeFile,
		restMs: WORKER_REST_MS,
	}),
}));

const keep = (id: string, address: string) => {
	pictures.made.set(id, address);
	pictures.asked.delete(id);

	for (const listener of pictures.listeners) {
		listener();
	}
};

const ask = async (job: IJob) => {
	pictures.asked.add(job.id);

	try {
		keep(job.id, URL.createObjectURL(await pictures.pool.ask(job)));
	} catch (error) {
		if (!(error instanceof NotWantedError)) {
			// One that can't be drawn at all isn't asked for again: its tile keeps its color.
			keep(job.id, "");
		}
	}
};

/** Whether any picture asked for is still to be made. */
const arePicturesWaiting = () => pictures.asked.size > 0;

const subscribe = (listener: () => void) => {
	pictures.listeners.add(listener);

	return () => {
		pictures.listeners.delete(listener);
	};
};

/** The same, for what plays beside them to leave the processor to them meanwhile. */
export const usePicturesWaiting = () =>
	useSyncExternalStore(subscribe, arePicturesWaiting, () => false);

/**
 * The address of a pattern's small picture, or null until it's made (empty when it can't be).
 * It's made by a few workers, in the order they're asked for, and kept for the visit by its
 * `id`. Mount what uses it only in view: one scrolled past before its turn is never made. A
 * moving one's is its first frame.
 */
export const usePatternPicture = (id: string, pictureOf: () => IPatternPicture): string | null => {
	const made = useSyncExternalStore(
		subscribe,
		() => pictures.made.get(id) ?? null,
		() => null,
	);
	const isMade = made !== null;
	useEffect(() => {
		if (isMade) {
			return;
		}

		pictures.wanted.set(id, (pictures.wanted.get(id) ?? 0) + 1);

		if (!pictures.asked.has(id)) {
			void ask({ id, pictureOf });
		}

		return () => {
			const left = (pictures.wanted.get(id) ?? 1) - 1;

			if (left > 0) {
				pictures.wanted.set(id, left);

				return;
			}

			pictures.wanted.delete(id);

			if (pictures.pool.letGo((job) => job.id === id) > 0) {
				pictures.asked.delete(id);
			}
		};
	}, [id, isMade]);

	return made;
};
