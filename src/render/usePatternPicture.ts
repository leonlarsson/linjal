import { useEffect, useSyncExternalStore } from "react";

import { buildDisplayList } from "#/doc/displayList";
import { docOfPicture, type IPatternPicture } from "#/editor/patternLink";
import { keepOnHotReload } from "#/lib/hot";

import { renderToCanvas } from "./drawCanvas";
import type { IPictureReply, IPictureRequest } from "./patternPictureWorker";

/** How wide a picture is made: twice what a tile of the gallery shows it at, for a fine screen. */
const PICTURE_WIDTH = 640;

/** How long the worker is kept once there's nothing left to make. */
const WORKER_REST_MS = 5000;

interface IPictures {
	/** Every picture made this visit, as the address of its file: they never change, so each is made once. */
	made: Map<string, string>;
	/** Those asked for and not begun, in the order they were asked for. */
	waiting: Map<string, () => IPatternPicture>;
	/** The one being made. */
	making: string | null;
	worker: Worker | null;
	/** No worker here, or one that can't draw: the page makes them itself. */
	isWithoutWorker: boolean;
	restTimer: number;
	listeners: Set<() => void>;
}

const pictures = keepOnHotReload<IPictures>("pattern-pictures", () => ({
	made: new Map(),
	waiting: new Map(),
	making: null,
	worker: null,
	isWithoutWorker: false,
	restTimer: 0,
	listeners: new Set(),
}));

const workerNow = (): Worker | null => {
	if (pictures.worker || pictures.isWithoutWorker) {
		return pictures.worker;
	}
	try {
		const worker = new Worker(new URL("./patternPictureWorker.ts", import.meta.url), {
			type: "module",
		});
		worker.onmessage = ({ data }: MessageEvent<IPictureReply>) => finish(data.id, data.blob);
		worker.onerror = () => {
			pictures.isWithoutWorker = true;
			letWorkerGo();
			if (pictures.making) {
				finish(pictures.making, null);
			}
		};
		pictures.worker = worker;
	} catch {
		pictures.isWithoutWorker = true;
	}
	return pictures.worker;
};

const letWorkerGo = () => {
	pictures.worker?.terminate();
	pictures.worker = null;
};

/** What the page was asked for last, to make itself where a worker couldn't. */
let inHand: { id: string; picture: IPatternPicture } | null = null;

const makeOnPage = ({ id, picture }: { id: string; picture: IPatternPicture }) => {
	// In a task of its own, so the page answers between one and the next.
	window.setTimeout(() => {
		const list = buildDisplayList(docOfPicture(picture), 0);
		renderToCanvas(list, PICTURE_WIDTH / list.width).toBlob(
			(blob) => keep(id, blob),
			"image/webp",
			0.9,
		);
	}, 0);
};

const keep = (id: string, blob: Blob | null) => {
	// One that can't be drawn at all isn't asked for again: its tile keeps its color.
	pictures.made.set(id, blob ? URL.createObjectURL(blob) : "");
	pictures.making = null;
	inHand = null;
	for (const listener of pictures.listeners) {
		listener();
	}
	makeNext();
};

const finish = (id: string, blob: Blob | null) => {
	if (id !== pictures.making) {
		return;
	}
	if (!blob && inHand) {
		makeOnPage(inHand);
		return;
	}
	keep(id, blob);
};

const makeNext = () => {
	if (pictures.making) {
		return;
	}
	window.clearTimeout(pictures.restTimer);
	const [next] = pictures.waiting;
	if (!next) {
		pictures.restTimer = window.setTimeout(letWorkerGo, WORKER_REST_MS);
		return;
	}
	const [id, pictureOf] = next;
	pictures.waiting.delete(id);
	pictures.making = id;
	inHand = { id, picture: pictureOf() };
	const worker = workerNow();
	if (worker) {
		worker.postMessage({ ...inHand, width: PICTURE_WIDTH } satisfies IPictureRequest);
	} else {
		makeOnPage(inHand);
	}
};

/** Whether any picture asked for is still to be made. */
export const arePicturesWaiting = () => pictures.making !== null || pictures.waiting.size > 0;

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
 * It's made by a worker, one at a time in the order they're asked for, and kept for the visit by
 * its `id`. Mount what uses it only in view: one scrolled past before its turn is never made. A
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
		if (isMade || pictures.making === id) {
			return;
		}
		pictures.waiting.set(id, pictureOf);
		makeNext();
		return () => {
			pictures.waiting.delete(id);
		};
	}, [id, isMade]);
	return made;
};
