import { useEffect, useMemo, useReducer, useRef, useState } from "react";

import {
	plateAlone,
	type TOverprint,
	type TOverprintInk,
	type TPlate,
} from "#/doc/print/overprint";
import { keepOnHotReload } from "#/lib/hot";

import type { IPlateWork, IPrintWindowWork } from "../pictures/smallPictures";
import { startPatternWorker } from "../workers/startPatternWorker";
import { NotWantedError, openWorkerPool } from "../workers/workerPool";

import { type IPrintWindow, makePlate, makePrintWindow } from "./platePicture";

/**
 * The plates of overprints, drawn once by workers and kept: an ink slid, turned, recolored or made
 * thinner is the same plate, so the page only ever lays pictures over each other
 * (`printPicture.ts`).
 */

type TJob = IPlateWork | IPrintWindowWork;

const openPool = (workers?: number) =>
	openWorkerPool<TJob, TJob, ImageBitmap>({
		start: startPatternWorker,
		workOf: (job) => job,
		makeHere: (job) =>
			job.kind === "plate"
				? makePlate(job.plate, job.width)
				: makePrintWindow(job.print, job.window),
		workers,
		restMs: 30_000,
	});

/** The print itself never waits for the small pictures round it. */
const pools = keepOnHotReload("overprintPools", () => ({ small: openPool(2), large: openPool() }));

interface IKeptPlate {
	image: ImageBitmap;
	width: number;
}

/** How wide the plates of small pictures are (a color set's chip, a print to pick), in pixels. */
export const SMALL_PLATE = 220;

/**
 * Each plate as drawn so far, by what's on it: small, and the largest it was asked for. A small
 * picture takes the small one, so putting another color in it costs next to nothing.
 */
const kept = keepOnHotReload("overprintKeptPlates", () => ({
	small: new Map<string, IKeptPlate>(),
	large: new Map<string, IKeptPlate>(),
}));

type TPlateSize = keyof typeof kept;

const sizeOf = (width: number): TPlateSize => (width <= SMALL_PLATE ? "small" : "large");

/** How many pixels of plates are kept: those of a few prints at their full size. */
const MOST_KEPT_PIXELS = 60_000_000;

const keys = new WeakMap<object, Map<string, string>>();

/** What a plate goes by. Settings never change once made, so each is only read through once. */
export const keyOfPlate = (plate: TPlate) => {
	const { pattern, ...rest } = plate;
	const sheet = JSON.stringify(rest);
	const known = keys.get(pattern) ?? new Map<string, string>();
	keys.set(pattern, known);
	const key = known.get(sheet) ?? `${sheet}${JSON.stringify(pattern)}`;
	known.set(sheet, key);

	return key;
};

const keep = (key: string, plate: IKeptPlate) => {
	const plates = kept[sizeOf(plate.width)];

	if ((plates.get(key)?.width ?? 0) >= plate.width) {
		return;
	}

	plates.delete(key);
	plates.set(key, plate);
	let pixels = 0;

	for (const [one, { image }] of [...plates].reverse()) {
		pixels += image.width * image.height;

		if (pixels > MOST_KEPT_PIXELS && one !== key) {
			// Not closed: something on the page may still show it.
			plates.delete(one);
		}
	}
};

/** The plate's picture as far as there is one: the size asked for, or else the other. */
export const plateNow = (
	ink: TOverprintInk,
	print: TOverprint,
	size: TPlateSize = "large",
): ImageBitmap | null => {
	const key = keyOfPlate(plateAlone(ink, print));
	const plates = kept[size];
	const plate = plates.get(key);

	if (plate) {
		// Shown just now, so it's the last to be let go of.
		plates.delete(key);
		plates.set(key, plate);

		return plate.image;
	}

	return kept[size === "large" ? "small" : "large"].get(key)?.image ?? null;
};

/** Lets what's no longer wanted go quietly; anything else that went wrong is told. */
export const unlessUnwanted = (error: unknown) => {
	if (!(error instanceof NotWantedError)) {
		throw error;
	}
};

/** The plates being drawn, and how many want each: the same one is on many small pictures. */
interface IAskedPlate {
	name: string;
	job: IPlateWork;
	made: Promise<void>;
	wantedBy: number;
}

const asked = keepOnHotReload("overprintAskedPlates", () => new Map<string, IAskedPlate>());

const askFor = (key: string, plate: TPlate, width: number) => {
	const name = `${width}:${key}`;
	const known = asked.get(name);

	if (known) {
		known.wantedBy += 1;

		return known;
	}

	const job: IPlateWork = { kind: "plate", plate, width };
	const made = pools[sizeOf(width)]
		.ask(job)
		.then((image) => keep(key, { image, width }))
		.finally(() => {
			if (asked.get(name) === one) {
				asked.delete(name);
			}
		});
	const one: IAskedPlate = { name, job, made, wantedBy: 1 };
	asked.set(name, one);

	return one;
};

/** Lets go of plates nobody wants any longer, but for one that's being drawn already. */
const noLongerWant = (plates: IAskedPlate[], width: number) => {
	for (const one of plates) {
		one.wantedBy -= 1;
	}

	pools[sizeOf(width)].letGo((job) => {
		const one = plates.find((each) => each.job === job && each.wantedBy === 0);

		if (one) {
			// At once, so whoever asks next has it drawn after all.
			asked.delete(one.name);
		}

		return one !== undefined;
	});
};

/**
 * Has the plates of some prints drawn, each at least `width` pixels wide for its sheet, and draws
 * the page again as they come. `plateNow()` gives what there is.
 */
export const usePlates = (prints: TOverprint[], width: number) => {
	const [, drawAgain] = useReducer((count: number) => count + 1, 0);
	const wanted = useMemo(() => {
		const plates = new Map<string, TPlate>();

		for (const print of prints) {
			for (const ink of print.inks) {
				const plate = plateAlone(ink, print);
				plates.set(keyOfPlate(plate), plate);
			}
		}

		return plates;
	}, [prints]);
	const wantedKey = [...wanted.keys()].join("\n");
	useEffect(() => {
		if (width <= 0) {
			return;
		}

		let isCurrent = true;
		const wants: IAskedPlate[] = [];

		for (const [key, plate] of wanted) {
			if ((kept[sizeOf(width)].get(key)?.width ?? 0) < width) {
				const one = askFor(key, plate, width);
				wants.push(one);
				one.made.then(() => isCurrent && drawAgain()).catch(unlessUnwanted);
			}
		}

		return () => {
			isCurrent = false;
			noLongerWant(wants, width);
		};
	}, [wantedKey, width]);
};

/**
 * A print to show while the next one's plates are drawn: the last one that had them all, so nothing
 * is ever seen half printed.
 */
export const useWholePrint = (print: TOverprint): TOverprint | null => {
	const last = useRef<TOverprint | null>(null);

	if (print.inks.every((ink) => plateNow(ink, print))) {
		last.current = print;
	}

	return last.current;
};

/** How long the view rests before it's drawn sharp. */
const REST_MS = 300;

/**
 * What's in view of a print drawn from its shapes, once the view and the print have rested, or null
 * until then. Nothing is asked for without a window: where the plates are fine enough.
 */
export const useSharpWindow = (print: TOverprint | null, view: IPrintWindow | null) => {
	const key = print && view && JSON.stringify([view, print]);
	const [made, setMade] = useState<{ key: string; image: ImageBitmap } | null>(null);
	useEffect(() => {
		if (!key || !print || !view) {
			return;
		}

		const job: IPrintWindowWork = { kind: "printWindow", print, window: view };
		let isCurrent = true;
		const rest = window.setTimeout(() => {
			pools.large
				.ask(job)
				.then((image) => isCurrent && setMade({ key, image }))
				.catch(unlessUnwanted);
		}, REST_MS);

		return () => {
			isCurrent = false;
			window.clearTimeout(rest);
			pools.large.letGo((one) => one === job);
		};
	}, [key]);

	return made && made.key === key ? made.image : null;
};
