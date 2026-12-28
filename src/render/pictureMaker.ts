import type { TDrawingAsk, TDrawingReply } from "./drawingWorker";
import { type IOffPage, workOffPage } from "./offPage";

export const startDrawingWorker = () =>
	new Worker(new URL("./drawingWorker.ts", import.meta.url), { type: "module" });

/** Takes the picture while it's called: what a worker made is let go after. */
export type TPictureAnswer = (picture: CanvasImageSource) => void;

export interface IPictureMaker<TRequest> {
	/** Gives back a way to drop what's no longer wanted. */
	ask: (wanted: Omit<TRequest, "id">, answer: TPictureAnswer) => () => void;
	stop: () => void;
}

/**
 * Someone to make pictures one after another, in the order they're asked for: a worker, or the
 * page where there can't be one, each in a task of its own. The next is sent once the one before
 * is there, so what's dropped meanwhile is never made.
 */
export const startPictureMaker = <TRequest extends { id: number }>(
	kind: "lines" | "still",
	toAsk: (request: TRequest) => TDrawingAsk,
	drawHere: (request: TRequest) => HTMLCanvasElement | Promise<HTMLCanvasElement>,
): IPictureMaker<TRequest> => {
	const waiting: { request: TRequest; answer: TPictureAnswer | null }[] = [];
	let lastId = 0;
	let isBusy = false;
	let isStopped = false;
	let worker: IOffPage<TDrawingAsk> | null = null;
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
			worker.ask(toAsk(first.request));
		} else {
			window.setTimeout(async () => {
				const picture = await Promise.resolve(first.request)
					.then(drawHere)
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
	worker = workOffPage<TDrawingAsk, TDrawingReply>(startDrawingWorker, {
		onReply: (reply) => {
			if (reply.kind !== kind) {
				return;
			}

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
			const job = { request: { ...wanted, id: lastId } as TRequest, answer } as {
				request: TRequest;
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
