import { GIFEncoder } from "gifenc";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { type IDisplayList } from "#/doc/display/drawList";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import { type TDoc } from "#/doc/schema";
import { DEFAULT_GRID, docOfPicture } from "#/editor/patterns/patternLink";

import type { IPoolRequest } from "../workers/workerPool";

import { exportWorkersFor, framesAhead, openFrameMaker } from "./exportFrames";
import {
	type IExportStart,
	type IGifLook,
	makeFromDoc,
	newExportAnswerer,
	openingLengthOf,
	type TExportJob,
} from "./exportWork";

/** Hexagons that grow and shrink, so every frame is another. */
const movingDoc = (): TDoc =>
	docOfPicture({
		settings: startingSettingsOf("hexagons"),
		motion: {
			duration: 2,
			tracks: [
				{
					property: "size",
					keys: [
						{ id: "a", time: 0, value: 60, ease: "linear" },
						{ id: "b", time: 2, value: 90, ease: "linear" },
					],
				},
			],
		},
		grid: DEFAULT_GRID,
		width: 320,
		height: 200,
	});

type TBehavior = "works" | "fails" | "is silent";

/** How many workers there may be. */
const WORKERS = 3;

/** Workers that run here, a little later, and are sent copies as real ones are. */
const fakeWorkers = (behavior: TBehavior = "works", onAnswer = () => {}) => {
	const started: { isStopped: boolean; asked: number }[] = [];
	const start = () => {
		const told = { isStopped: false, asked: 0 };
		started.push(told);
		let answer: ReturnType<typeof newExportAnswerer> | null = null;
		const worker = {
			onmessage: null as ((event: { data: unknown }) => void) | null,
			postMessage: (sent: IExportStart | IPoolRequest<TExportJob>) => {
				const data = structuredClone(sent);

				if ("exporting" in data) {
					answer = newExportAnswerer(data);

					return;
				}

				told.asked += 1;
				const answerSoon = () => {
					// None is done before all have begun, however slow the computer that runs this.
					if (behavior === "works" && started.length < WORKERS && !told.isStopped) {
						setTimeout(answerSoon, 1);
					} else if (behavior === "fails") {
						worker.onmessage?.({ data: { id: data.id, made: null } });
					} else if (behavior === "works" && !told.isStopped) {
						onAnswer();
						answer?.(data, (reply) => worker.onmessage?.({ data: structuredClone(reply) }));
					}
				};
				setTimeout(answerSoon, 1);
			},
			terminate: () => {
				told.isStopped = true;
			},
		};

		return worker as unknown as Worker;
	};

	return { started, start };
};

const COUNT = 36;
const timeOf = (at: number) => (at / COUNT) * 2;

/** The page's clock, each look at it so many ms after the last: every frame takes it that long. */
const takingAFrame = (ms: number) => {
	let now = 0;
	vi.spyOn(performance, "now").mockImplementation(() => {
		now += ms;

		return now;
	});

	/** Time that passes while workers are waited for. */
	return (waited: number) => {
		now += waited;
	};
};

const makerWith = (doc: TDoc, startWorker: () => Worker, signal?: AbortSignal) =>
	openFrameMaker(doc, {
		frameBytes: 0,
		// A turn for whatever waits, as the page's own gives, so workers' answers come in between.
		breathe: async () => {
			await new Promise((done) => setTimeout(done, 0));
			signal?.throwIfAborted();
		},
		signal,
		startWorker,
		workers: WORKERS,
	});

describe("the frames of an export", () => {
	beforeEach(() => {
		// One that can't be drawn on: what's drawn is left to the page.
		vi.stubGlobal(
			"OffscreenCanvas",
			class {
				getContext = () => null;
			},
		);
	});
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
		vi.useRealTimers();
	});

	const listsBy = async (doc: TDoc, startWorker: () => Worker) => {
		const lists: IDisplayList[] = [];
		const maker = makerWith(doc, startWorker);
		await maker.each(
			"list",
			COUNT,
			(at) => ({ time: timeOf(at) }),
			(list, at) => {
				expect(at).toBe(lists.length);
				lists.push(list);
			},
		);
		maker.close();

		return lists;
	};
	const listsOf = (doc: TDoc) =>
		Array.from({ length: COUNT }, (_, at) => buildDisplayList(doc, timeOf(at)));

	it("are made by workers where they take the page long, in order and just the same", async () => {
		const doc = movingDoc();
		const { started, start } = fakeWorkers();
		takingAFrame(200);
		expect(await listsBy(doc, start)).toEqual(listsOf(doc));
		expect(started).toHaveLength(WORKERS);
		expect(started.reduce((sum, { asked }) => sum + asked, 0)).toBeGreaterThan(COUNT / 2);
		expect(started.every(({ isStopped }) => isStopped)).toBe(true);
	});

	it("are made by the page where that's as quick", async () => {
		const doc = movingDoc();
		const { started, start } = fakeWorkers();
		takingAFrame(4);
		expect(await listsBy(doc, start)).toEqual(listsOf(doc));
		expect(started).toHaveLength(0);
	});

	it("are made by the page where workers fail or there are none", async () => {
		const doc = movingDoc();
		takingAFrame(200);
		const { started, start } = fakeWorkers("fails");
		expect(await listsBy(doc, start)).toEqual(listsOf(doc));
		expect(started.every(({ isStopped }) => isStopped)).toBe(true);
		const none = () => {
			throw new Error("no workers");
		};
		expect(await listsBy(doc, none)).toEqual(listsOf(doc));
	});

	it("are the page's again where workers turn out to take longer", async () => {
		const doc = movingDoc();
		const pass = takingAFrame(200);
		const { started, start } = fakeWorkers("works", () => pass(900));
		expect(await listsBy(doc, start)).toEqual(listsOf(doc));
		expect(started.every(({ isStopped }) => isStopped)).toBe(true);
		const asked = started.reduce((sum, worker) => sum + worker.asked, 0);
		expect(asked).toBeGreaterThan(0);
		expect(asked).toBeLessThan(COUNT);
	});

	it("don't wait for ever for workers that say nothing", async () => {
		const doc = movingDoc();
		const { started, start } = fakeWorkers("is silent");
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		takingAFrame(200);
		const made = listsBy(doc, start);
		await vi.advanceTimersByTimeAsync(60_000);
		expect(await made).toEqual(listsOf(doc));
		expect(started.every(({ isStopped }) => isStopped)).toBe(true);
	});

	it("are made only a few ahead, and not at all once it's stopped", async () => {
		const doc = movingDoc();
		const { started, start } = fakeWorkers();
		const controller = new AbortController();
		takingAFrame(200);
		const maker = makerWith(doc, start, controller.signal);
		let used = 0;
		const making = maker.each(
			"list",
			COUNT,
			(at) => ({ time: timeOf(at) }),
			async () => {
				used += 1;
				await new Promise((done) => setTimeout(done, 0));
				const asked = started.reduce((sum, worker) => sum + worker.asked, 0);
				expect(asked).toBeLessThanOrEqual(used + framesAhead(WORKERS, 0));

				if (used === 8) {
					controller.abort();
					expect(started.every(({ isStopped }) => isStopped)).toBe(true);
				}
			},
		);
		await expect(making).rejects.toHaveProperty("name", "AbortError");
		expect(used).toBe(8);
	});

	it("leave a core to the page, and fit in memory", () => {
		expect([1, 2, 4, 8, 16].map((cores) => exportWorkersFor(cores, false))).toEqual([
			1, 1, 3, 6, 8,
		]);
		expect(exportWorkersFor(8, true)).toBe(2);
		expect(framesAhead(3, 1920 * 1080 * 4)).toBe(6);
		expect(framesAhead(8, 3840 * 2160 * 4)).toBe(4);
		expect(framesAhead(8, 1e9)).toBe(1);
	});
});

describe("a GIF's frames, each made by itself", () => {
	const [width, height] = [6, 5];
	const pictureOf = (seed: number) => ({
		width,
		height,
		data: new Uint8ClampedArray(
			Array.from({ length: width * height }, (_, i) =>
				(i + seed) % 3 === 0 ? [255, 0, 0, 255] : [0, 0, 255, 255],
			).flat(),
		),
	});

	for (const colorCount of [2, 5, 256]) {
		for (const repeats of [true, false]) {
			it(`come to one file, of ${colorCount} colors, ${repeats ? "over and over" : "once"}`, () => {
				const palette = Array.from({ length: colorCount }, (_, i) =>
					i === 0 ? [255, 0, 0] : [0, 0, 256 - i],
				);
				const look: IGifLook = { palette, format: "rgb565", delay: 40, repeats, clearIndex: -1 };
				const frames = [0, 1, 2].map((at) =>
					makeFromDoc({} as TDoc, "gifFrame", {
						time: 0,
						scale: 1,
						look,
						pixels: pictureOf(at),
						isFirst: at === 0,
					}),
				);
				const whole = GIFEncoder();

				for (const at of [0, 1, 2]) {
					const { data } = pictureOf(at);
					const index = Uint8Array.from({ length: width * height }, (_, i) =>
						data[i * 4] > 0 ? 0 : 1,
					);
					whole.writeFrame(index, width, height, {
						palette: at === 0 ? palette : undefined,
						delay: 40,
						repeat: repeats ? 0 : -1,
						transparent: false,
						transparentIndex: 0,
						dispose: 0,
					});
				}

				expect(frames.flatMap((bytes) => [...bytes])).toEqual([...whole.bytes()]);
				const start = openingLengthOf(frames[0], repeats);
				// What says how long a frame stays up is the first of it.
				expect([...frames[0].subarray(start, start + 3)]).toEqual([0x21, 0xf9, 4]);
			});
		}
	}
});
