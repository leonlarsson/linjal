import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { workersFor } from "./smallDevice";
import { type IPoolReply, type IPoolRequest, NotWantedError, openWorkerPool } from "./workerPool";

/** A worker that answers when the test says so. */
interface IFakeWorker {
	onmessage: ((event: { data: IPoolReply<string> }) => void) | null;
	onerror: (() => void) | null;
	sent: IPoolRequest<string>[];
	/** What was handed over with each, not copied. */
	handed: Transferable[][];
	isStopped: boolean;
	answer: (made: string | null) => void;
}

const fakeWorkers = () => {
	const started: IFakeWorker[] = [];
	const start = () => {
		const worker: IFakeWorker & {
			postMessage: (sent: IPoolRequest<string>, handed: Transferable[]) => void;
		} = {
			onmessage: null,
			onerror: null,
			sent: [],
			handed: [],
			isStopped: false,
			postMessage: (request, handed) => {
				worker.sent.push(request);
				worker.handed.push(handed);
			},
			answer: (made) => worker.onmessage?.({ data: { id: worker.sent.at(-1)?.id ?? 0, made } }),
		};
		started.push(worker);

		return Object.assign(worker, {
			terminate: () => {
				worker.isStopped = true;
			},
		}) as unknown as Worker;
	};

	return { started, start };
};

const poolWith = (start: () => Worker, restMs?: number) =>
	openWorkerPool<string, string, string>({
		start,
		workOf: (job) => job,
		makeHere: async (work) => {
			if (work === "bad") {
				throw new Error("can't be made");
			}

			return `${work} here`;
		},
		restMs,
	});

const JOBS = ["a", "b", "c", "d", "e", "f"];

describe("a pool of workers", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	it("stops one that's no longer wanted, and goes on with the next in another worker", async () => {
		const { started, start } = fakeWorkers();
		const pool = openWorkerPool<string, string, string>({
			start,
			workOf: (job) => job,
			makeHere: async (work) => work,
			workers: 1,
		});
		const [unwanted, wanted] = [pool.ask("a"), pool.ask("b")];
		pool.stop((job) => job === "a");
		await expect(unwanted).rejects.toBeInstanceOf(NotWantedError);
		expect(started.map((worker) => worker.isStopped)).toEqual([true, false]);
		started[1].answer("b made");
		expect(await wanted).toBe("b made");
	});

	it("gives each worker one at a time, in the order they're asked for", async () => {
		const { started, start } = fakeWorkers();
		const pool = poolWith(start);
		const asked = JOBS.map((job) => pool.ask(job));
		const sent = () => started.flatMap((worker) => worker.sent.map(({ work }) => work)).sort();
		expect(sent()).toEqual(JOBS.slice(0, started.length));
		started[0].answer("a made");
		expect(await asked[0]).toBe("a made");
		expect(sent()).toEqual(JOBS.slice(0, started.length + 1));
		pool.close();
		await expect(asked[1]).rejects.toBeInstanceOf(NotWantedError);
		await Promise.allSettled(asked);
	});

	it("puts a fresh worker in the place of one that has made many, when it's a good moment", async () => {
		const { started, start } = fakeWorkers();
		const pool = openWorkerPool<string, string, string>({
			start,
			workOf: (job) => job,
			makeHere: async (work) => work,
			workers: 1,
			mostEach: 2,
		});
		const make = async (job: string) => {
			const asked = pool.ask(job);
			started.at(-1)?.answer(job);
			await asked;
		};
		await make("a");
		pool.renew();
		expect(started).toHaveLength(1);
		await make("b");
		expect(started).toHaveLength(1);
		pool.renew();
		expect(started.map(({ isStopped }) => isStopped)).toEqual([true, false]);

		// With no good moment it's done anyway, once it has made twice as many.
		for (const job of ["c", "d", "e", "f"]) {
			await make(job);
		}

		expect(started.map(({ isStopped }) => isStopped)).toEqual([true, true, false]);
		pool.close();
	});

	it("starts as many as it's told it may, and hands over what it's told to", async () => {
		const { started, start } = fakeWorkers();
		const pixels = new Uint8Array(4).buffer;
		const pool = openWorkerPool<string, string, string>({
			start,
			workOf: (job) => job,
			handedOver: (work) => (work === "b" ? [pixels] : []),
			makeHere: async (work) => work,
			workers: 5,
		});
		const asked = JOBS.map((job) => pool.ask(job));
		expect(started).toHaveLength(5);
		expect(started.map(({ handed }) => handed)).toEqual([[[]], [[pixels]], [[]], [[]], [[]]]);
		pool.close();
		await Promise.allSettled(asked);
	});

	it("never makes one let go before its turn", async () => {
		const { started, start } = fakeWorkers();
		const pool = poolWith(start);
		const asked = JOBS.map((job) => pool.ask(job));
		expect(pool.letGo((job) => job === "f")).toBe(1);
		await expect(asked[5]).rejects.toBeInstanceOf(NotWantedError);
		// Begun already, so it's made all the same.
		expect(pool.letGo((job) => job === "a")).toBe(0);
		started[0].answer("a made");
		expect(await asked[0]).toBe("a made");
		pool.close();
		await Promise.allSettled(asked);
	});

	it("makes them on the page where no worker can", async () => {
		const { started, start } = fakeWorkers();
		const pool = poolWith(start);
		const asked = JOBS.map((job) => pool.ask(job));

		while (started.some((worker) => !worker.isStopped)) {
			started.find((worker) => !worker.isStopped)?.answer(null);
		}

		await vi.runAllTimersAsync();
		expect(await Promise.all(asked)).toEqual(JOBS.map((job) => `${job} here`));
	});

	it("makes them on the page where there are no workers", async () => {
		const pool = poolWith(() => {
			throw new Error("no workers");
		});
		const asked = JOBS.map((job) => pool.ask(job));
		await vi.runAllTimersAsync();
		expect(await Promise.all(asked)).toEqual(JOBS.map((job) => `${job} here`));
	});

	it("keeps its workers when it's the picture that can't be made", async () => {
		const { started, start } = fakeWorkers();
		const pool = poolWith(start);
		const first = pool.ask("a");
		started[0].answer("a made");
		await first;
		const bad = pool.ask("bad");
		const failed = expect(bad).rejects.toThrow("can't be made");
		started[0].answer(null);
		await vi.runAllTimersAsync();
		await failed;
		expect(started[0].isStopped).toBe(false);
		pool.close();
	});

	it("lets its workers go after a rest, and starts them again", async () => {
		const { started, start } = fakeWorkers();
		const pool = poolWith(start, 1000);
		const first = pool.ask("a");
		vi.advanceTimersByTime(5000);
		expect(started[0].isStopped).toBe(false);
		started[0].answer("a made");
		await first;
		vi.advanceTimersByTime(1001);
		expect(started[0].isStopped).toBe(true);
		const second = pool.ask("b");
		expect(started).toHaveLength(2);
		started[1].answer("b made");
		expect(await second).toBe("b made");
		pool.close();
	});
});

it("goes by the machine for how many workers there may be", () => {
	expect(workersFor({ deviceMemory: 8, hardwareConcurrency: 8 })).toBe(3);
	expect(workersFor({ deviceMemory: 8, hardwareConcurrency: 4 })).toBe(2);
	expect(workersFor({ hardwareConcurrency: 12 })).toBe(2);
	expect(workersFor({ deviceMemory: 2, hardwareConcurrency: 8 })).toBe(1);
});
