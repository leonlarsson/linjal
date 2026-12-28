import { keepOnHotReload } from "#/lib/hot";

import { startPatternWorker } from "../workers/startPatternWorker";
import { type IWorkerPool, NotWantedError, openWorkerPool } from "../workers/workerPool";

import { type ISwatchWork, makeSwatch } from "./smallPictures";

const kept = keepOnHotReload("kind-pictures", () => ({
	pool: null as IWorkerPool<HTMLCanvasElement, ImageBitmap> | null,
	/** What each canvas on the page is to show, as last asked for. */
	wanted: new Map<HTMLCanvasElement, Omit<ISwatchWork, "kind">>(),
	/** The canvases whose turn hasn't come. */
	waiting: new Set<HTMLCanvasElement>(),
	/** How many pictures were asked for so far, and which of them each canvas shows. */
	asked: 0,
	shownBy: new WeakMap<HTMLCanvasElement, number>(),
}));

const poolNow = () => {
	kept.pool ??= openWorkerPool<HTMLCanvasElement, ISwatchWork, ImageBitmap>({
		start: startPatternWorker,
		// Asked for only now that its turn has come, so it's the latest that's drawn.
		workOf: (shown) => {
			kept.waiting.delete(shown);
			const work = kept.wanted.get(shown);

			if (!work) {
				throw new NotWantedError();
			}

			return { kind: "swatch", ...work };
		},
		makeHere: makeSwatch,
		// They're small: a second worker would take longer to start than it saves.
		workers: 1,
	});

	return kept.pool;
};

const draw = async (shown: HTMLCanvasElement) => {
	kept.waiting.add(shown);
	kept.asked += 1;
	const turn = kept.asked;

	try {
		const picture = await poolNow().ask(shown);

		// Workers may finish out of turn: a newer one stays.
		if (turn > (kept.shownBy.get(shown) ?? 0)) {
			kept.shownBy.set(shown, turn);
			shown.width = picture.width;
			shown.height = picture.height;
			shown.getContext("2d")?.drawImage(picture, 0, 0);
		}

		picture.close();
	} catch (error) {
		if (!(error instanceof NotWantedError)) {
			console.error(error);
		}
	}
};

/**
 * Draws a pattern into a small canvas soon, away from the page: a color that's dragged, with
 * every kind's picture following it, waits for none of them. Gives back what lets it go. Asked
 * again at once, as while something's dragged, it keeps its place in line and is drawn as last
 * asked for, so they all follow the drag and not only the first few.
 */
export const drawKindSoon = (shown: HTMLCanvasElement, work: Omit<ISwatchWork, "kind">) => {
	kept.wanted.set(shown, work);

	if (!kept.waiting.has(shown)) {
		void draw(shown);
	}

	return () => {
		kept.wanted.delete(shown);
		queueMicrotask(() => {
			if (!kept.wanted.has(shown) && kept.waiting.delete(shown)) {
				kept.pool?.letGo((job) => job === shown);
			}

			// The worker stays while any kind's picture is there, since starting one takes longer
			// than drawing them: another family's are then there at once.
			if (kept.wanted.size === 0) {
				kept.pool?.close();
				kept.pool = null;
			}
		});
	};
};
