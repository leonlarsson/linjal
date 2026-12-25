import { useEffect, useState } from "react";

import { colorSetPatch, type IColorSet, PATTERN_COLOR_SETS } from "#/doc/patterns";
import { type IPicturePart, isOnlyNudged } from "#/doc/pictureParts";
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

/** A pattern left alone this long has its pictures drawn. */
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
 * no more of them once it changes. While a slider is dragged the last ones stay, and after Shuffle,
 * until those of the pattern as it is now take their places; any other change (Remix, another style,
 * an example) is another pattern, which starts with none, so no set shows a pattern that's gone.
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
	const uncolored = { ...settings, finishes: [], ...colorSetPatch(settings, sets[0]) };
	const keyOf = (of: typeof uncolored) => JSON.stringify([of, picture.width, picture.height]);
	const key = keyOf(uncolored);
	const [shown, setShown] = useState({ of: uncolored, key, pictures: NO_PICTURES });
	const isStill = (now: typeof shown) =>
		now.key === key ||
		isOnlyNudged(now.of, uncolored) ||
		keyOf({ ...now.of, seed: uncolored.seed }) === key;
	useEffect(() => {
		if (!isNear) {
			return;
		}
		const show = (pictures: TSetPictures) =>
			setShown((now) => ({
				of: uncolored,
				key,
				pictures: new Map([...(isStill(now) ? now.pictures : NO_PICTURES), ...pictures]),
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
	}, [key, isNear]);
	return isStill(shown) ? shown.pictures : NO_PICTURES;
};

/** The tracks drawn lately, by what they're of; null for one whose values can't be told apart. */
const trackMemory = keepOnHotReload("trackPictures", () => new Map<string, ImageBitmap | null>());

const TRACKS_KEPT = 120;

const keepTrack = (key: string, image: ImageBitmap | null) => {
	trackMemory.set(key, image);
	const [oldest] = trackMemory.keys();
	if (trackMemory.size > TRACKS_KEPT) {
		trackMemory.delete(oldest);
	}
};

/** A pattern but for its colors and what lies over all of it. */
const uncoloredOf = (settings: TPatternSettings) => ({
	...settings,
	finishes: [],
	...colorSetPatch(settings, PATTERN_COLOR_SETS[0]),
});

/**
 * Whether tracks of one pattern can stay until those of another are drawn: as for the color sets,
 * where only amounts have changed or it was shuffled, whatever its colors.
 */
const canStay = (before: TPatternSettings, now: TPatternSettings) => {
	const [was, is] = [uncoloredOf(before), uncoloredOf(now)];
	return isOnlyNudged(was, is) || JSON.stringify({ ...was, seed: is.seed }) === JSON.stringify(is);
};

/** The last answer: every track in the column asks it about the same two. */
let lastAsked: { before: TPatternSettings; now: TPatternSettings; canStay: boolean } | null = null;

const canStayFor = (before: TPatternSettings, now: TPatternSettings) => {
	if (lastAsked?.before !== before || lastAsked.now !== now) {
		lastAsked = { before, now, canStay: before === now || canStay(before, now) };
	}
	return lastAsked.canStay;
};

interface ITrackOptions {
	/** The pattern in hand. */
	settings: TPatternSettings;
	/** The same with the slider at another value. */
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
 * A slider's track as the pattern in hand is at the values along it, or null where they can't be
 * told apart. A slider's own value changes nothing in its track. Nothing is worked out until the
 * pattern has been left alone a moment, so a slider is dragged as fast as one with a plain track.
 */
export const useTrackPicture = ({
	settings,
	at,
	min,
	max,
	step,
	picture,
	size,
}: ITrackOptions): ImageBitmap | null => {
	const [shown, setShown] = useState<{ of: TPatternSettings; image: ImageBitmap | null }>();
	const width = size && Math.round(size.width / 10) * 10;
	useEffect(() => {
		if (!width || !size) {
			return;
		}
		const owner = {};
		let isDropped = false;
		const draw = async () => {
			const settingsAt = (value: number) => ({ ...at(value), finishes: [] });
			const key = JSON.stringify([settingsAt(min), max, picture.width, picture.height, width]);
			const kept = trackMemory.get(key);
			if (kept !== undefined) {
				setShown({ of: settings, image: kept });
				return;
			}
			const count = Math.min(Math.max(Math.round(width / SLICE), 4), 7);
			const pictures = Array.from({ length: count }, (_, i) => {
				// Each slice shows the value in its middle.
				const value = min + ((i + 0.5) / count) * (max - min);
				const stepped = settingsAt(min + Math.round((value - min) / step) * step);
				return { ...picture, settings: stepped, grid: DEFAULT_GRID };
			});
			const work: ITrackWork = { kind: "track", pictures, width, height: size.height, finer: 2 };
			const { image } = await ask<ITrack>(owner, work);
			keepTrack(key, image);
			if (!isDropped) {
				setShown({ of: settings, image });
			}
		};
		const timer = window.setTimeout(() => {
			draw().catch(unlessUnwanted);
		}, REST_MS);
		return () => {
			isDropped = true;
			window.clearTimeout(timer);
			pool.letGo((job) => job.owner === owner);
		};
	}, [settings, min, max, step, picture.width, picture.height, width]);
	return shown && canStayFor(shown.of, settings) ? shown.image : null;
};
