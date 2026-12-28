/** A worker that hasn't said it's there by now isn't coming, in ms. */
const STARTS_WITHIN = 6000;

/** What a worker says once its code is there, before anything's asked of it. */
export interface IReady {
	kind: "ready";
}

export interface IOffPage<TAsk> {
	/** `moved` is handed over, and gone from the page. */
	ask: (ask: TAsk, moved?: Transferable[]) => void;
	stop: () => void;
}

interface IOffPageAnswers<TReply> {
	onReady?: () => void;
	onReply: (reply: TReply) => void;
	/** It turns out there can't be one: whoever asked does the work on the page. */
	onFail: () => void;
}

/**
 * A worker of one's own for drawing the page shouldn't wait for.
 * It starts by saying that it's ready, so one that never comes is known.
 * Null where none may start at all.
 */
export const workOffPage = <TAsk, TReply extends { kind: string }>(
	start: () => Worker,
	{ onReady, onReply, onFail }: IOffPageAnswers<TReply>,
): IOffPage<TAsk> | null => {
	let worker: Worker;

	try {
		worker = start();
	} catch {
		return null;
	}

	let isOver = false;
	const stop = () => {
		isOver = true;
		window.clearTimeout(timer);
		worker.terminate();
	};
	const fail = () => {
		if (!isOver) {
			stop();
			onFail();
		}
	};
	const timer = window.setTimeout(fail, STARTS_WITHIN);
	worker.onerror = fail;
	worker.onmessage = ({ data }: MessageEvent<TReply | IReady>) => {
		window.clearTimeout(timer);

		if (isOver) {
			return;
		}

		if (data.kind === "ready") {
			onReady?.();
		} else {
			onReply(data as TReply);
		}
	};

	return { ask: (ask, moved = []) => worker.postMessage(ask, moved), stop };
};
