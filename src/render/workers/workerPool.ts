/**
 * A few workers with one queue, for pictures that don't wait on each other: they're done about
 * as many times sooner as there are workers, and take nothing from what's being scrolled or
 * typed. Where there are no workers, or none that can draw, the page makes them, one at a time.
 */

/** The page keeps a core to itself, and what's in hand has a worker of its own already. */
export const WORKERS = Math.max(
	1,
	Math.min(3, (typeof navigator === "undefined" ? 2 : navigator.hardwareConcurrency) - 1),
);

/** Why something that was asked for never came: it's no longer wanted. */
export class NotWantedError extends Error {}

export interface IPoolRequest<TWork> {
	id: number;
	work: TWork;
}

export interface IPoolReply<TMade> {
	id: number;
	/** Null where it couldn't be made there, for the page or another worker to make. */
	made: TMade | null;
}

interface IPoolOptions<TJob, TWork, TMade> {
	/** Starts a worker, one that answers each `IPoolRequest` with an `IPoolReply`. */
	start: () => Worker;
	/** What a worker is sent of a job, asked for when its turn comes. */
	workOf: (job: TJob) => TWork;
	/** Which parts of that are handed to the worker, and gone from the page, instead of copied. */
	handedOver?: (work: TWork) => Transferable[];
	/** Makes one on the page. */
	makeHere: (work: TWork) => Promise<TMade>;
	/** How many workers at the most; a few, left out. */
	workers?: number;
	/** How long the workers are kept once nothing's left to make, in ms; until it's closed, left out. */
	restMs?: number;
	/**
	 * How many each may make before a fresh one takes its place, when `renew()` is called or at the
	 * latest once it has made twice as many; as many as it likes, left out. What a worker has once
	 * taken for a picture it seldom gives back.
	 */
	mostEach?: number;
}

export interface IWorkerPool<TJob, TMade> {
	/** Makes a job in its turn. */
	ask: (job: TJob) => Promise<TMade>;
	/** Lets go of those that haven't begun and are no longer wanted, and says how many there were. */
	letGo: (isUnwanted: (job: TJob) => boolean) => number;
	/** The same for those that have: a worker can't be told to stop, so it goes, and another starts. */
	stop: (isUnwanted: (job: TJob) => boolean) => void;
	/** A good moment for fresh workers: nothing's waited for. */
	renew: () => void;
	close: () => void;
}

interface IAsked<TJob, TMade> {
	id: number;
	job: TJob;
	resolve: (made: TMade) => void;
	reject: (reason: unknown) => void;
}

export const openWorkerPool = <TJob, TWork, TMade>({
	start,
	workOf,
	handedOver = () => [],
	makeHere,
	workers: mostWorkers = WORKERS,
	restMs,
	mostEach = Number.POSITIVE_INFINITY,
}: IPoolOptions<TJob, TWork, TMade>): IWorkerPool<TJob, TMade> => {
	const waiting: IAsked<TJob, TMade>[] = [];
	/** What each worker is on, null when it's free. */
	const workers = new Map<Worker, IAsked<TJob, TMade> | null>();
	/** How many each has made. */
	const madeBy = new WeakMap<Worker, number>();
	/** How many there may be: one fewer for each that couldn't, until the page makes them itself. */
	let most = mostWorkers;
	/** Whether a worker has made one yet: then what one can't make is no fault of the workers. */
	let canWorkersMake = false;
	let nextId = 1;
	let isMakingHere = false;
	let isClosed = false;
	let rest: ReturnType<typeof setTimeout> | undefined;

	/** The page makes one itself, once it has answered what it's in the middle of. */
	const makeOneHere = async (asked: IAsked<TJob, TMade>) => {
		await new Promise((resolve) => setTimeout(resolve, 0));

		try {
			asked.resolve(await makeHere(workOf(asked.job)));
		} catch (error) {
			asked.reject(error);
		}
	};
	const makeNextHere = async (asked: IAsked<TJob, TMade>) => {
		isMakingHere = true;
		await makeOneHere(asked);
		isMakingHere = false;
		pump();
	};

	/** Lets a worker go that can't, what it was on first in the queue again. */
	const giveUpOn = (worker: Worker) => {
		const asked = workers.get(worker);

		if (asked) {
			waiting.unshift(asked);
		}

		workers.delete(worker);
		worker.terminate();
		most -= 1;
		pump();
	};

	/** A fresh one in a worker's place, on its way at once so it's there when it's needed. */
	const replace = (worker: Worker) => {
		workers.delete(worker);
		worker.terminate();
		addWorker();
	};

	const addWorker = (): Worker | null => {
		try {
			const worker = start();
			workers.set(worker, null);
			worker.onmessage = ({ data }: MessageEvent<IPoolReply<TMade>>) => {
				const asked = workers.get(worker);

				if (asked?.id !== data.id) {
					return;
				}

				if (data.made === null && !canWorkersMake) {
					giveUpOn(worker);

					return;
				}

				workers.set(worker, null);

				if (data.made === null) {
					void makeOneHere(asked);
				} else {
					canWorkersMake = true;
					asked.resolve(data.made);
				}

				const made = (madeBy.get(worker) ?? 0) + 1;
				madeBy.set(worker, made);

				if (made >= mostEach * 2) {
					replace(worker);
				}

				pump();
			};
			worker.onerror = () => giveUpOn(worker);

			return worker;
		} catch {
			// No workers here: the page makes them.
			most = 0;

			return null;
		}
	};

	const letWorkersGo = () => {
		for (const worker of workers.keys()) {
			worker.terminate();
		}

		workers.clear();
	};

	const pump = () => {
		clearTimeout(rest);

		if (isClosed) {
			return;
		}

		while (waiting.length > 0) {
			const free = [...workers].find(([, asked]) => asked === null)?.[0];
			const worker = free ?? (workers.size < most ? addWorker() : null);

			if (!worker) {
				break;
			}

			const asked = waiting.shift() as IAsked<TJob, TMade>;

			try {
				const work = workOf(asked.job);
				const request: IPoolRequest<TWork> = { id: asked.id, work };
				worker.postMessage(request, handedOver(work));
				workers.set(worker, asked);
			} catch (error) {
				asked.reject(error);
			}
		}

		if (most <= 0 && !isMakingHere) {
			const next = waiting.shift();

			if (next) {
				void makeNextHere(next);
			}
		}

		const isIdle = workers.size > 0 && [...workers.values()].every((asked) => asked === null);

		if (restMs !== undefined && isIdle) {
			rest = setTimeout(letWorkersGo, restMs);
		}
	};

	const letGo = (isUnwanted: (job: TJob) => boolean) => {
		let count = 0;

		for (let i = waiting.length - 1; i >= 0; i--) {
			if (isUnwanted(waiting[i].job)) {
				waiting.splice(i, 1)[0].reject(new NotWantedError());
				count += 1;
			}
		}

		return count;
	};

	const stop = (isUnwanted: (job: TJob) => boolean) => {
		letGo(isUnwanted);

		for (const [worker, asked] of [...workers]) {
			if (asked && isUnwanted(asked.job)) {
				workers.delete(worker);
				worker.terminate();
				asked.reject(new NotWantedError());
			}
		}

		pump();
	};

	const renew = () => {
		for (const [worker, asked] of [...workers]) {
			if (asked === null && (madeBy.get(worker) ?? 0) >= mostEach) {
				replace(worker);
			}
		}
	};

	return {
		renew,
		ask: (job) =>
			new Promise((resolve, reject) => {
				if (isClosed) {
					reject(new NotWantedError());

					return;
				}

				waiting.push({ id: nextId++, job, resolve, reject });
				pump();
			}),
		letGo,
		stop,
		close: () => {
			isClosed = true;
			clearTimeout(rest);
			letGo(() => true);

			for (const asked of workers.values()) {
				asked?.reject(new NotWantedError());
			}

			letWorkersGo();
		},
	};
};
