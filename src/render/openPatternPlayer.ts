import { type IFrameWork, type IMadeFrame, openFrame } from "./patternFrame";
import { MOST_KEPT, MOST_KEPT_SMALL } from "./patternFrameStore";
import { CannotMakeError, type IPatternPlayer, newPatternPlayer } from "./patternPlayer";
import { startPatternWorker } from "./startPatternWorker";
import { openWorkerPool, WORKERS } from "./workerPool";

/** How long after the last frame the workers and the open pictures are let go, in ms. */
const REST_MS = 10_000;

interface IJob {
	work: IFrameWork;
	isWanted: () => boolean;
}

/** A phone, a tablet, or a computer with little memory, where its browser says so. */
const isSmallDevice = () => {
	const { deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number };
	return deviceMemory <= 4 || window.matchMedia("(pointer: coarse)").matches;
};

const canvasFor = (width: number, height: number) => {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	return canvas;
};

/**
 * What plays a page's moving patterns (`patternPlayer.ts`) with workers of its own, started when
 * a frame is first asked for; null where a worker can't draw. `onReady` is told of each new one.
 */
export const openPatternPlayer = (onReady: () => void): IPatternPlayer | null => {
	if (typeof OffscreenCanvas === "undefined" || typeof Worker === "undefined") {
		return null;
	}
	const isSmall = isSmallDevice();
	const workers = Math.min(WORKERS, isSmall ? 2 : WORKERS);
	let hasMade = false;
	let resting = 0;
	const pool = openWorkerPool<IJob, IFrameWork, IMadeFrame>({
		start: startPatternWorker,
		workOf: ({ work }) => work,
		// The page is what's to be kept free: it draws the patterns itself, as it did before.
		makeHere: () => Promise.reject(hasMade ? new Error("No frame came.") : new CannotMakeError()),
		workers,
		restMs: REST_MS,
	});
	const player = newPatternPlayer<ImageBitmap>({
		make: async (work, isWanted) => {
			pool.letGo((job) => !job.isWanted());
			const made = await pool.ask({ work, isWanted });
			hasMade = true;
			return made;
		},
		open: openFrame,
		close: (image) => image.close(),
		canvasFor,
		workers,
		onReady,
		...(isSmall ? MOST_KEPT_SMALL : MOST_KEPT),
	});
	/** A page out of sight is the first a browser closes when memory runs short. */
	const onHide = () => {
		if (document.visibilityState === "hidden") {
			window.clearTimeout(resting);
			if (isSmall) {
				player.letGo();
			} else {
				player.rest();
			}
		}
	};
	document.addEventListener("visibilitychange", onHide);
	return {
		...player,
		play: (asked) => {
			window.clearTimeout(resting);
			resting = window.setTimeout(player.rest, REST_MS);
			return player.play(asked);
		},
		close: () => {
			window.clearTimeout(resting);
			document.removeEventListener("visibilitychange", onHide);
			pool.close();
			player.close();
		},
	};
};
