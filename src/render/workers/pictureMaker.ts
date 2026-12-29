import { type IDocStillAsk, stillOf } from "../playing/docStill";

import type { TDrawingReply } from "./drawingWorker";
import { type IOffPage, workOffPage } from "./offPage";

const startDrawingWorker = () =>
	new Worker(new URL("./drawingWorker.ts", import.meta.url), { type: "module" });

/** Takes the picture while it's called: what a worker made is let go after. */
type TPictureAnswer = (picture: CanvasImageSource) => void;

export interface IPictureMaker {
	/** Gives back a way to drop what's no longer wanted. */
	ask: (wanted: Omit<IDocStillAsk, "id">, answer: TPictureAnswer) => () => void;
	stop: () => void;
}

/**
 * Someone to make pictures of kept documents one after another, in the order they're asked for.
 * The next is sent once the one before is there, so what's dropped meanwhile is never made.
 */
export const startPictureMaker = (): IPictureMaker => {
	const waiting: { request: IDocStillAsk; answer: TPictureAnswer | null }[] = [];
	let lastId = 0;
	let isBusy = false;
	let isStopped = false;
	let worker: IOffPage<IDocStillAsk> | null = null;
	/** Without a picture where none could be made: the next one is waiting for it. */
	const done = (picture: CanvasImageSource | null) => {
		const job = waiting.shift();

		if (picture) {
			job?.answer?.(picture);
		}

		isBusy = false;
		next();
	};
	const next = () => {
		if (isBusy || isStopped) {
			return;
		}

		while (waiting[0]?.answer === null) {
			waiting.shift();
		}

		const [first] = waiting;

		if (!first) {
			return;
		}

		isBusy = true;

		if (worker) {
			worker.ask(first.request);
		} else {
			window.setTimeout(async () => {
				const picture = await Promise.resolve(first.request)
					.then(stillOf)
					.catch(() => null);

				if (!isStopped) {
					done(picture);
				}
			}, 0);
		}
	};
	const workHere = () => {
		worker?.stop();
		worker = null;
		isBusy = false;
		next();
	};
	worker = workOffPage<IDocStillAsk, TDrawingReply>(startDrawingWorker, {
		onReply: (reply) => {
			if (!reply.bitmap) {
				workHere();

				return;
			}

			done(reply.bitmap);
			reply.bitmap.close();
		},
		onFail: workHere,
	});

	return {
		ask: (wanted, answer) => {
			lastId += 1;
			const job = { request: { ...wanted, id: lastId }, answer } as {
				request: IDocStillAsk;
				answer: TPictureAnswer | null;
			};
			waiting.push(job);
			next();

			return () => {
				job.answer = null;
			};
		},
		stop: () => {
			isStopped = true;
			waiting.length = 0;
			worker?.stop();
			worker = null;
		},
	};
};
