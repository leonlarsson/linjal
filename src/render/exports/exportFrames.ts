import type { TDoc } from "#/doc/schema";

import { newListReceiver, openedList } from "../playing/patternWire";
import { isSmallDevice } from "../workers/smallDevice";
import { startPatternWorker } from "../workers/startPatternWorker";
import { drawTestCard } from "../workers/workerDrawing";
import { type IWorkerPool, openWorkerPool } from "../workers/workerPool";

import {
	type IExportMade,
	type IExportSent,
	type IExportStart,
	type IExportWork,
	type IListSent,
	makeFromDoc,
	makeFromList,
	type TExportJob,
	type TExportSent,
	type TExportThing,
} from "./exportWork";

/**
 * Makes the frames of an export that moves, one after another for whoever puts the file together.
 * The page begins, and where it sees that it will take a while, workers go on: several frames at
 * once, a few ahead of the one that's used, and in order. Nothing is kept once it has been used.
 * What no worker makes, the page does, so an export never fails for want of one.
 */

/** More of them take more memory than they save time: each has the document and what it's made of. */
const MOST_WORKERS = 8;

/** The page has a core to itself, and where there are many, so does what packs a video. */
export const exportWorkersFor = (cores: number, isSmall: boolean) =>
	Math.max(1, Math.min(isSmall ? 2 : MOST_WORKERS, cores - (cores > 4 ? 2 : 1)));

/** How much the frames made ahead may take, in bytes of pixels: three of a 4K one. */
const MOST_AHEAD_BYTES = 128 * 1024 * 1024;

/** How many frames are being made or wait to be used at the most: two for each worker. */
export const framesAhead = (workers: number, frameBytes: number) =>
	Math.max(1, Math.min(workers * 2, Math.floor(MOST_AHEAD_BYTES / frameBytes)));

/** How long the page works before it's asked whether workers would be quicker, in ms. */
const TRIED_MS = 250;
/**
 * How long what's left has to take the page for workers to be worth starting, and how long each
 * frame, in ms: most of a quicker one is putting it in the file, which stays the page's.
 */
const WORTH_MS = 2000;
const WORTH_FRAME_MS = 30;
/** About how long their first frame takes to come, in ms: those until then are the page's. */
const START_MS = 1000;
/** A worker that's this many times slower than the page, and this long, in ms, isn't coming. */
const LATE_TIMES = 20;
const LATE_MS = 15_000;

interface IFrameMakerOptions {
	/** How many bytes a frame's pixels take, or none for frames that have no pixels. */
	frameBytes: number;
	/** Lets the page breathe between frames. */
	breathe: () => Promise<void>;
	/** Lets go of the workers at once. */
	signal?: AbortSignal;
	startWorker?: () => Worker;
	workers?: number;
}

export interface IFrameMaker {
	/**
	 * Makes one thing of each of `count` frames, `workAt()` saying which, and hands them to `use`
	 * one at a time, in order. A picture is gone once `use` is done with it.
	 */
	each: <Thing extends TExportThing>(
		thing: Thing,
		count: number,
		workAt: (at: number) => IExportWork[Thing],
		use: (made: IExportMade[Thing], at: number) => Promise<void> | void,
	) => Promise<void>;
	close: () => void;
}

/** A frame a worker sent, still to be opened. */
interface ITaken<Thing extends TExportThing> {
	sent: unknown;
	open: () => IExportMade[Thing];
}

/** A frame the workers were asked for. */
interface IAsked<Thing extends TExportThing> {
	job: TExportJob;
	work: IExportWork[Thing];
	taken: Promise<ITaken<Thing> | null>;
}

/** Gives the memory of a picture that has been used, or won't be, back at once. */
const letGo = (made: unknown) => {
	if (typeof ImageBitmap !== "undefined" && made instanceof ImageBitmap) {
		made.close();
	}
};

/**
 * Takes in what workers send, as it comes, and gives a way to open each once it's its turn: what
 * a worker left to the page is drawn then, not before.
 */
const newTaker = () => {
	// Each names outlines by their place in the list it sent before, so each has its own receiver.
	const receivers = new Map<number, ReturnType<typeof newListReceiver>>();

	return <Thing extends TExportThing>(
		sent: IExportSent[Thing] | IListSent,
		thing: Thing,
		work: IExportWork[Thing],
	): ITaken<Thing> => {
		if (!("workerId" in sent)) {
			// All but a list come over as what they are.
			return { sent, open: () => sent as unknown as IExportMade[Thing] };
		}

		const { workerId, list } = sent as IListSent;
		const receive = receivers.get(workerId) ?? newListReceiver(null);
		receivers.set(workerId, receive);
		const kept = receive(list);

		return { sent, open: () => makeFromList(() => openedList(kept), thing, work) };
	};
};

export const openFrameMaker = (
	doc: TDoc,
	{
		frameBytes,
		breathe,
		signal,
		startWorker = startPatternWorker,
		workers = exportWorkersFor(navigator.hardwareConcurrency ?? 2, isSmallDevice()),
	}: IFrameMakerOptions,
): IFrameMaker => {
	const mostAhead = framesAhead(workers, frameBytes);
	const take = newTaker();
	let pool: IWorkerPool<TExportJob, TExportSent> | null = null;
	/** Workers that take longer than the page would, on a computer that's busy, are let go of. */
	let crew: "none" | "starting" | "working" | "gone" = "none";
	/** How long the page took over a frame, in ms, when it last made some. */
	let pace = 0;

	const close = () => {
		signal?.removeEventListener("abort", close);
		pool?.close();
		crew = "gone";
	};

	const openPool = () => {
		const card = drawTestCard();
		let started = 0;
		const start = () => {
			const worker = startWorker();
			started += 1;

			try {
				worker.postMessage({
					exporting: doc,
					workerId: started,
					card,
				} satisfies IExportStart);
			} catch (error) {
				worker.terminate();
				throw error;
			}

			return worker;
		};
		signal?.addEventListener("abort", close);

		return openWorkerPool<TExportJob, TExportJob, TExportSent>({
			start,
			workOf: (job) => job,
			// What's drawn already is handed over, not copied.
			handedOver: ({ thing, work }) =>
				thing === "gifFrame" && work.pixels ? [work.pixels.data.buffer] : [],
			// The page makes it when it comes to it, not before.
			makeHere: () => Promise.reject(new Error("No worker made it.")),
			workers: Math.min(workers, mostAhead),
		});
	};

	/** Asks the workers for a frame, which comes out null when none of them made it. */
	const askFor = <Thing extends TExportThing>(
		thing: Thing,
		work: IExportWork[Thing],
	): IAsked<Thing> => {
		const job = { thing, work } as TExportJob;
		const taken = async () => {
			try {
				const sent = await pool?.ask(job);

				if (sent && crew === "starting") {
					crew = "working";
				}

				return sent ? take(sent as IExportSent[Thing] | IListSent, thing, work) : null;
			} catch {
				return null;
			}
		};

		return { job, work, taken: taken() };
	};

	/** Waits for a worker's, but not for ever: past that, all of them are let go of. */
	const inGoodTime = async <T>(asked: Promise<T>) => {
		const late = setTimeout(close, Math.max(LATE_MS, pace * LATE_TIMES));
		const made = await asked;
		clearTimeout(late);

		return made;
	};

	const each: IFrameMaker["each"] = async (thing, count, workAt, use) => {
		let at = 0;
		let spent = 0;
		let madeHere = 0;
		const makeHere = async (work = workAt(at)) => {
			const startedAt = performance.now();
			await use(makeFromDoc(doc, thing, work), at);
			at += 1;
			madeHere += 1;
			spent += performance.now() - startedAt;
			pace = spent / madeHere;
			await breathe();
		};

		while (crew === "none" && at < count) {
			await makeHere();

			if (spent > TRIED_MS && pace > WORTH_FRAME_MS && pace * (count - at) > WORTH_MS) {
				pool = openPool();
				crew = "starting";
			}
		}

		/** When the first of the workers' was used, and how many have been since. */
		let since = 0;
		let usedSince = 0;
		/** Only against frames of the same thing: a GIF's colors and its frames don't take as long. */
		const areWorkersSlower = () => {
			if (usedSince === 0) {
				since = performance.now();
			}

			usedSince += 1;
			const passed = usedSince - 1;

			return madeHere > 0 && passed >= mostAhead * 2 && performance.now() - since > pace * passed;
		};
		let asked = crew === "starting" ? at + Math.floor(START_MS / pace) : at;
		const ahead: IAsked<typeof thing>[] = [];
		const askAhead = async () => {
			while (crew !== "gone" && asked < count && ahead.length < mostAhead) {
				ahead.push(askFor(thing, workAt(asked)));
				asked += 1;
				// The first has a worker started, which is sent the whole document.
				await breathe();
			}
		};
		const passOver = ({ job, taken }: IAsked<typeof thing>) => {
			pool?.letGo((one) => one === job);
			void taken.then((made) => letGo(made?.sent));
		};

		try {
			await askAhead();

			while (at < count) {
				const isAsked = asked - ahead.length <= at;
				const next = isAsked ? ahead.shift() : undefined;

				if (next && crew === "working") {
					const taken = await inGoodTime(next.taken);
					signal?.throwIfAborted();
					await use(taken?.open() ?? makeFromDoc(doc, thing, next.work), at);
					letGo(taken?.sent);
					at += 1;

					if (areWorkersSlower()) {
						close();
					}

					await breathe();
				} else {
					// Until the first of the workers' comes, the page doesn't wait for them.
					if (next) {
						passOver(next);
					}

					await makeHere(next?.work);
				}

				await askAhead();
			}
		} finally {
			for (const left of ahead) {
				passOver(left);
			}
		}
	};

	return { each, close };
};
