import { useEffect, useRef, useState } from "react";

import { colorSetPatch, type IColorSet, PATTERN_COLOR_SETS } from "#/doc/patterns";
import type { IPicturePart } from "#/doc/pictureParts";
import { DEFAULT_GRID } from "#/editor/patternLink";
import type { TPatternSettings } from "#/editor/patterns";
import { keepOnHotReload } from "#/lib/hot";

import type { IPiece, IPieceWork, ITrack, ITrackWork } from "./patternPieces";
import { startPatternWorker } from "./startPatternWorker";
import { NotWantedError, openWorkerPool } from "./workerPool";

/** The pictures in the settings column, of the pattern in hand: its color sets, and its sliders' tracks. */

interface IJob {
	/** Whose it is, so it can be let go of. */
	owner: object;
	work: IPieceWork | ITrackWork;
}

/**
 * One worker, let go of once it's been idle a while: the picture itself comes first. Where there
 * are no workers there are no such pictures, since the page would stand still for each of them.
 */
const pool = keepOnHotReload("patternPieces", () =>
	openWorkerPool<IJob, IJob["work"], IPiece | ITrack>({
		start: startPatternWorker,
		workOf: ({ work }) => work,
		makeHere: () => Promise.reject(new NotWantedError()),
		workers: 1,
		restMs: 10_000,
	}),
);

const ask = <T extends IPiece | ITrack>(owner: object, work: IJob["work"]) =>
	pool.ask({ owner, work }) as Promise<T>;

/** Lets what's no longer wanted go quietly; anything else that went wrong is told. */
const unlessUnwanted = (error: unknown) => {
	if (!(error instanceof NotWantedError)) {
		throw error;
	}
};

/** A pattern left alone this long has its pictures drawn: one being changed keeps those it had. */
const REST_MS = 350;

interface IPictureSize {
	width: number;
	height: number;
}

type TSetPictures = ReadonlyMap<string, ImageBitmap>;

const NO_PICTURES: TSetPictures = new Map();

/** What a set's picture goes by. */
export const colorSetKey = ({ colors, landColors }: Pick<IColorSet, "colors" | "landColors">) =>
	JSON.stringify([colors, landColors]);

/** What's drawn of a pattern: the part of it that's shown, and that part in each set so far. */
interface IDrawnSets {
	part: IPicturePart | null;
	pictures: Map<string, ImageBitmap>;
}

const PATTERNS_KEPT = 6;

/** The pictures of the patterns looked at last, so an undo or a look at another kind has them at once. */
const memory = keepOnHotReload("colorSetPictures", () => new Map<string, IDrawnSets>());

const drawnOf = (key: string): IDrawnSets => {
	const drawn = memory.get(key) ?? { part: null, pictures: new Map() };
	memory.delete(key);
	memory.set(key, drawn);
	const [oldest] = memory.keys();
	if (memory.size > PATTERNS_KEPT) {
		memory.delete(oldest);
	}
	return drawn;
};

/**
 * The pattern in hand in each set of colors, by `colorSetKey()`: the same part of it in all of
 * them, `size` pixels large. They're drawn one after the other, however long a pattern takes, and
 * no more of them once it changes; those of the changed one take the place of the last ones as
 * they're done. Another kind starts with none.
 */
export const useColorSetPictures = (
	settings: TPatternSettings,
	sets: IColorSet[],
	picture: IPictureSize,
	size: IPictureSize,
	isNear: boolean,
): TSetPictures => {
	// Whatever its own colors are, it's one pattern: in any set, it's the same. What lies over all of
	// it says nothing about its colors.
	const uncolored = {
		...settings,
		finishes: [],
		...colorSetPatch(settings, PATTERN_COLOR_SETS[0]),
	};
	const key = JSON.stringify([uncolored, picture.width, picture.height]);
	const { kind } = settings;
	const [shown, setShown] = useState({ kind, pictures: NO_PICTURES });
	useEffect(() => {
		if (!isNear) {
			return;
		}
		const show = (pictures: TSetPictures) =>
			setShown((now) => ({
				kind,
				pictures: new Map([...(now.kind === kind ? now.pictures : NO_PICTURES), ...pictures]),
			}));
		const drawn = drawnOf(key);
		show(drawn.pictures);
		const owner = {};
		let isDropped = false;
		const drawRest = async () => {
			for (const set of sets.filter((one) => !drawn.pictures.has(colorSetKey(one)))) {
				const { image, part } = await ask<IPiece>(owner, {
					kind: "piece",
					picture: {
						...picture,
						settings: { ...uncolored, ...colorSetPatch(settings, set) },
						grid: DEFAULT_GRID,
					},
					part: drawn.part,
					...size,
				});
				drawn.part = part;
				drawn.pictures.set(colorSetKey(set), image);
				if (isDropped) {
					return;
				}
				show(drawn.pictures);
			}
		};
		const timer = window.setTimeout(() => {
			drawRest().catch(unlessUnwanted);
		}, REST_MS);
		return () => {
			isDropped = true;
			window.clearTimeout(timer);
			pool.letGo((job) => job.owner === owner);
		};
	}, [key, sets.map(colorSetKey).join(), isNear]);
	return shown.kind === kind ? shown.pictures : NO_PICTURES;
};

/** The tracks drawn lately, by what they're of; null for one that can't be told by its picture. */
const trackMemory = keepOnHotReload("trackPictures", () => new Map<string, ImageBitmap | null>());

const TRACKS_KEPT = 60;

const keepTrack = (key: string, image: ImageBitmap | null) => {
	trackMemory.set(key, image);
	const [oldest] = trackMemory.keys();
	if (trackMemory.size > TRACKS_KEPT) {
		trackMemory.delete(oldest);
	}
};

interface ITrackOptions {
	/** The settings at a value of the slider's. */
	at: (value: number) => TPatternSettings;
	min: number;
	max: number;
	step: number;
	/** The size of the picture the pattern fills. */
	picture: IPictureSize;
	/** How large the track is, in px; null while it's out of view. */
	size: IPictureSize | null;
}

/** How wide a value's slice of a track is, about, in px. */
const SLICE = 27;

/**
 * A slider's track as the pattern in hand is at the values along it, or null where that can't be
 * told by it. Its own value changes nothing in it, so a slider that's dragged keeps the one it has.
 */
export const useTrackPicture = ({
	at,
	min,
	max,
	step,
	picture,
	size,
}: ITrackOptions): ImageBitmap | null => {
	const least = at(min);
	const width = size && Math.round(size.width / 10) * 10;
	const key = JSON.stringify([least, max, picture.width, picture.height, width]);
	const [shown, setShown] = useState<{ kind: string; image: ImageBitmap | null }>();
	const lastKey = useRef("");
	const [owner] = useState(() => ({}));
	useEffect(() => {
		if (!width || !size || lastKey.current === key) {
			return;
		}
		const show = (image: ImageBitmap | null) => {
			lastKey.current = key;
			setShown({ kind: least.kind, image });
		};
		const kept = trackMemory.get(key);
		if (kept !== undefined) {
			show(kept);
			return;
		}
		const timer = window.setTimeout(() => {
			const count = Math.min(Math.max(Math.round(width / SLICE), 4), 7);
			const pictures = Array.from({ length: count }, (_, i) => {
				// Each slice shows the value in its middle.
				const value = min + ((i + 0.5) / count) * (max - min);
				const settings = at(min + Math.round((value - min) / step) * step);
				return { ...picture, settings: { ...settings, finishes: [] }, grid: DEFAULT_GRID };
			});
			ask<ITrack>(owner, { kind: "track", pictures, width, height: size.height, finer: 2 })
				.then(({ image }) => {
					keepTrack(key, image);
					show(image);
				})
				.catch(unlessUnwanted);
		}, REST_MS);
		return () => {
			window.clearTimeout(timer);
			pool.letGo((job) => job.owner === owner);
		};
	}, [key]);
	return shown?.kind === least.kind ? shown.image : null;
};
