import { useEffect, useRef, useState } from "react";

import type { IPatternPicture } from "#/editor/patternLink";
import { keepOnHotReload } from "#/lib/hot";

import { type IWholeWork, makeWhole } from "./smallPictures";
import { startPatternWorker } from "./startPatternWorker";
import { NotWantedError, openWorkerPool } from "./workerPool";

interface IJob {
	/** Whose it is, so it can be let go of. */
	owner: object;
	work: IWholeWork;
}

/**
 * Two workers, so one that's slow to draw a pattern no one wants any more doesn't hold up the one
 * asked for since. They're let go of once they've been idle a while.
 */
const pool = keepOnHotReload("wholePictures", () =>
	openWorkerPool<IJob, IWholeWork, ImageBitmap>({
		start: startPatternWorker,
		workOf: ({ work }) => work,
		makeHere: makeWhole,
		workers: 2,
		restMs: 10_000,
	}),
);

/** Kept of those drawn last, so going back and forth between two sets of colors draws nothing. */
const DRAWINGS_KEPT = 4;
const drawings = keepOnHotReload("wholeDrawings", () => new Map<string, ImageBitmap>());

const keep = (key: string, image: ImageBitmap) => {
	drawings.delete(key);
	drawings.set(key, image);
	const [oldest] = drawings.keys();
	if (drawings.size > DRAWINGS_KEPT) {
		drawings.delete(oldest);
	}
};

/**
 * All of a pattern, still, drawn by a worker `width` pixels wide; null for none, until the first is
 * there. While another is drawn the one before stays, and of several asked for on the way each
 * that comes takes the place of an older one, so there's always something of what was pressed.
 */
export const useWholePicture = (picture: IPatternPicture | null, width: number) => {
	const [shown, setShown] = useState<{ image: ImageBitmap; key: string } | null>(null);
	/** Counts what's asked for, so nothing older than what's shown is shown after it. */
	const order = useRef({ asked: 0, shown: 0 });
	const key = picture && width > 0 ? JSON.stringify([width, picture]) : null;
	useEffect(() => {
		const { current } = order;
		current.asked += 1;
		const at = current.asked;
		const show = (image: ImageBitmap | null) => {
			if (at > current.shown) {
				current.shown = at;
				setShown(image && key ? { image, key } : null);
			}
		};
		const kept = key ? drawings.get(key) : null;
		if (!picture || !key || kept) {
			if (width > 0) {
				show(kept ?? null);
			}
			return;
		}
		const owner = {};
		pool
			.ask({ owner, work: { kind: "whole", picture, width } })
			.then((image) => {
				keep(key, image);
				show(image);
			})
			.catch((error) => {
				if (!(error instanceof NotWantedError)) {
					throw error;
				}
			});
		return () => {
			pool.letGo((job) => job.owner === owner);
		};
	}, [key]);
	return { image: shown?.image ?? null, isWaiting: key !== null && shown?.key !== key };
};
