import type { TGradient } from "#/doc/gradients/gradientSchema";
import { keepOnHotReload } from "#/lib/hot";
import type { ISize } from "#/lib/size";

import { startPatternWorker } from "../workers/startPatternWorker";
import { openWorkerPool } from "../workers/workerPool";

import type { IPatternMapWork } from "./patternMap";

/** The most a map is drawn at, in pixels along its longer side. */
const MOST_ALONG = 4096;
/** How much finer than the picture a map is, so the edges of its cells can be smoothed. */
const FINENESS = 2;
/** A map no wider than this is a small picture's, in pixels. */
const SMALL = 1400;
/** How much of what was drawn is kept, in pixels: a few screens' worth, or a hundred small pictures. */
const MOST_KEPT = 60_000_000;
/** How far from the gradient's own shape a picture of it may be and still be the same one. */
const NEARLY = 0.02;

const openPool = () =>
	openWorkerPool<IPatternMapWork, IPatternMapWork, ImageBitmap>({
		start: startPatternWorker,
		workOf: (work) => work,
		makeHere: async (work) => (await import("./patternMap")).makePatternMap(work),
		workers: 1,
		restMs: 60_000,
	});

/** Maps of patterns are drawn away from the page, which goes on with what it has until they're there. */
const maps = keepOnHotReload("gradientPatternMaps", () => ({
	/** The picture itself never waits for the small ones round it. */
	small: openPool(),
	large: openPool(),
	kept: new Map<string, ImageBitmap>(),
	coming: new Map<string, Promise<void>>(),
	/** The ones that couldn't be drawn, which aren't asked for again. */
	failed: new Set<string>(),
}));

interface IWantedMap {
	name: string;
	work: IPatternMapWork;
}

/** The pattern over a gradient as the map a picture of a size needs, and what that's known by. */
const wantedFor = (gradient: TGradient, { width, height }: ISize): IWantedMap | null => {
	const effect = gradient.effects.find(
		({ kind, amount, pattern }) => kind === "pattern" && amount > 0 && pattern !== "",
	);

	if (!effect) {
		return null;
	}

	const by = Math.min(MOST_ALONG / Math.max(width, height), FINENESS);
	const isWhole = Math.abs((gradient.width * height) / (gradient.height * width) - 1) < NEARLY;
	const picture = isWhole ? { width: gradient.width, height: gradient.height } : { width, height };
	const map = {
		width: Math.max(Math.round(width * by), 1),
		height: Math.max(Math.round(height * by), 1),
	};
	const { pattern, size } = effect;
	const work: IPatternMapWork = { kind: "patternMap", pattern, size, picture, map };

	return { name: JSON.stringify(work), work };
};

/** The map a picture needs, if it's there yet; nothing for one without a pattern. */
export const patternMapFor = (gradient: TGradient, size: ISize) => {
	const wanted = wantedFor(gradient, size);

	return wanted && { name: wanted.name, map: maps.kept.get(wanted.name) ?? null };
};

/** A map as a web page holds it: its reds, greens and blues made small, in letters. */
export interface IPackedMap {
	packed: string;
	width: number;
	height: number;
}

/** The map of the pattern over a gradient, for a web page to hold; null for one without a pattern. */
export const packedPatternMap = async (
	gradient: TGradient,
	along: number,
): Promise<IPackedMap | null> => {
	const by = along / Math.max(gradient.width, gradient.height);
	const size = { width: Math.round(gradient.width * by), height: Math.round(gradient.height * by) };
	await needPatternMaps({ ...gradient, others: [] }, size);
	const map = patternMapFor(gradient, size)?.map;

	if (!map) {
		return null;
	}

	const { width, height } = map;
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d", { willReadFrequently: true });
	context?.drawImage(map, 0, 0);
	const pixels = context?.getImageData(0, 0, width, height).data ?? [];
	const colors = new Uint8Array(width * height * 3);

	for (let i = 0; i < colors.length; i++) {
		colors[i] = pixels[Math.floor(i / 3) * 4 + (i % 3)];
	}

	const small = new Blob([colors]).stream().pipeThrough(new CompressionStream("deflate"));
	const bytes = new Uint8Array(await new Response(small).arrayBuffer());

	return {
		packed: btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join("")),
		width,
		height,
	};
};

/** Lets go of the oldest, but for what a gradient needs just now, however much that is. */
const makeRoom = (needed: Set<string>) => {
	let pixels = 0;

	// The latest is last, so it's the oldest that go.
	for (const [name, map] of [...maps.kept].reverse()) {
		pixels += map.width * map.height;

		if (pixels > MOST_KEPT && !needed.has(name)) {
			maps.kept.delete(name);
			map.close();
		}
	}
};

const bring = ({ name, work }: IWantedMap, needed: Set<string>) => {
	const coming =
		maps.coming.get(name) ??
		(work.map.width > SMALL ? maps.large : maps.small)
			.ask(work)
			.then((map) => {
				maps.kept.set(name, map);
				makeRoom(needed);
			})
			.catch(() => {
				maps.failed.add(name);
			})
			.finally(() => maps.coming.delete(name));
	maps.coming.set(name, coming);

	return coming;
};

const neededBy = (gradient: TGradient, size: ISize) =>
	[gradient, ...gradient.others].flatMap(
		({ effects }) => wantedFor({ ...gradient, effects }, size) ?? [],
	);

/** Has the maps drawn that a gradient needs at a size; nothing to wait for where they're all there. */
export const bringPatternMaps = (gradient: TGradient, size: ISize): Promise<unknown> | null => {
	const all = neededBy(gradient, size);
	const missing = all.filter(({ name }) => !maps.kept.has(name) && !maps.failed.has(name));
	const needed = new Set(all.map(({ name }) => name));

	return missing.length > 0 ? Promise.all(missing.map((one) => bring(one, needed))) : null;
};

/** The same for a file, which is better not made at all than with another pattern, or none. */
export const needPatternMaps = async (gradient: TGradient, size: ISize) => {
	await bringPatternMaps(gradient, size);

	if (neededBy(gradient, size).some(({ name }) => !maps.kept.has(name))) {
		throw new Error("no pattern");
	}
};
