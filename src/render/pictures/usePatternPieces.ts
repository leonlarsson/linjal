import { useEffect, useState } from "react";

import { colorSetPatch } from "#/doc/patterns/colors";
import { apartFromColors } from "#/doc/patterns/kinds/changeKind";
import type { IColorSet } from "#/doc/patterns/kinds/kindTypes";
import { type IPicturePart, isOnlyNudged } from "#/doc/patterns/pictureParts";
import type { TPatternSettings } from "#/editor/commands/patterns";
import { DEFAULT_GRID } from "#/editor/patterns/patternLink";
import { keepOnHotReload } from "#/lib/hot";

import { startPatternWorker } from "../workers/startPatternWorker";
import { NotWantedError, openWorkerPool } from "../workers/workerPool";

import type { IPiece, IPieceWork, ITrack, ITrackWork } from "./patternPieces";

/** The pictures in the settings column, of the pattern in hand: its color sets, and its sliders' tracks. */

/**
 * One worker, let go of once it's been idle a while: the picture itself comes first. Where there
 * are no workers there are no such pictures, since the page would stand still for each of them.
 */
const openOwn = <TJob, TWork, TMade>(workOf: (job: TJob) => TWork) =>
	openWorkerPool<TJob, TWork, TMade>({
		start: startPatternWorker,
		workOf,
		makeHere: () => Promise.reject(new NotWantedError()),
		workers: 1,
		restMs: 10_000,
	});

interface ISetJob {
	/** Whose it is, so it can be let go of. */
	owner: object;
	work: IPieceWork;
}

const pool = keepOnHotReload("patternPieces", () =>
	openOwn<ISetJob, IPieceWork, IPiece>(({ work }) => work),
);

interface ITrackJob {
	key: string;
	work: ITrackWork;
}

/** The tracks have a worker of their own: one of them can take seconds, and is stopped if need be. */
const trackPool = keepOnHotReload("trackPieces", () =>
	openOwn<ITrackJob, ITrackWork, ITrack>(({ work }) => work),
);

/** The color sets that aren't all drawn yet, by whose they are: tracks wait for them. */
const setsInHand = new Set<object>();
const tellSetsDone: (() => void)[] = [];

const setsLetGo = (owner: object) => {
	setsInHand.delete(owner);

	if (setsInHand.size === 0) {
		for (const tell of tellSetsDone.splice(0)) {
			tell();
		}
	}
};

const setsDone = () =>
	setsInHand.size === 0
		? Promise.resolve()
		: new Promise<void>((resolve) => {
				tellSetsDone.push(resolve);
			});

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
	const uncolored = { ...apartFromColors(settings), finishes: [] };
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
				const { image, part } = await pool.ask({
					owner,
					work: {
						kind: "piece",
						picture: {
							...picture,
							settings: { ...uncolored, ...colorSetPatch(settings, set) },
							grid: DEFAULT_GRID,
						},
						part: drawn.part,
						...size,
					},
				});
				drawn.part = part;
				drawn.pictures.set(colorSetKey(set), image);

				if (isDropped) {
					return;
				}

				show(drawn.pictures);
			}
		};
		setsInHand.add(owner);
		const timer = window.setTimeout(() => {
			drawRest()
				.catch(unlessUnwanted)
				.finally(() => setsLetGo(owner));
		}, REST_MS);

		return () => {
			isDropped = true;
			window.clearTimeout(timer);
			pool.letGo((job) => job.owner === owner);
			setsLetGo(owner);
		};
	}, [key, sets.map(colorSetKey).join(), isNear]);

	return isStill(shown) ? shown.pictures : NO_PICTURES;
};

/** The tracks drawn lately, by what they're of; null for one whose values can't be told apart. */
const trackMemory = keepOnHotReload("trackPictures", () => new Map<string, ImageBitmap | null>());

const TRACKS_KEPT = 60;

const keepTrack = (key: string, image: ImageBitmap | null) => {
	trackMemory.set(key, image);
	const [oldest] = trackMemory.keys();

	if (trackMemory.size > TRACKS_KEPT) {
		trackMemory.delete(oldest);
	}
};

/**
 * Whether tracks of one pattern can stay until those of another are drawn: where only amounts have
 * changed or it was shuffled. Not in other colors: a heavy pattern's would be the old ones for long.
 */
export const canStay = (before: TPatternSettings, now: TPatternSettings) => {
	const [was, is] = [before, now].map((settings) => ({ ...settings, finishes: [] }));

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
const SLICE = 28;

/** What a track is of: the pattern at each value along it, and how large. */
export const trackWorkOf = ({
	at,
	min,
	max,
	step,
	picture,
	size,
}: Omit<ITrackOptions, "settings"> & { size: IPictureSize }): ITrackWork => {
	const count = Math.min(Math.max(Math.round(size.width / SLICE), 4), 6);
	const pictures = Array.from({ length: count }, (_, i) => {
		// Each slice shows the value in its middle.
		const value = ((i + 0.5) / count) * (max - min);
		const settings = { ...at(min + Math.round(value / step) * step), finishes: [] };

		return { ...picture, settings, grid: DEFAULT_GRID };
	});

	return { kind: "track", pictures, ...size, finer: 2 };
};

/**
 * What a track goes by: all it's drawn from. What two sliders have at their least, or a mood at its
 * calmest, can be the very same pattern, so no one value says which track it is.
 */
export const trackKeyOf = (work: ITrackWork) => JSON.stringify(work);

/** The tracks that are waited for, by who does. One nobody waits for is stopped. */
const wantedTracks = new Map<object, string>();
/** Those on their way, so one that's asked for again meanwhile is the same. */
const tracksInHand = new Map<string, Promise<ImageBitmap | null>>();
let sweep: ReturnType<typeof setTimeout> | undefined;

const letTrackGo = (owner: object) => {
	wantedTracks.delete(owner);
	clearTimeout(sweep);
	// Once every slider has said what it wants now: most often it's what it wanted before.
	sweep = setTimeout(() => {
		const wanted = new Set(wantedTracks.values());
		trackPool.stop(({ key }) => !wanted.has(key));
	}, REST_MS + 100);
};

const trackMadeOf = (key: string, work: ITrackWork) => {
	const inHand =
		tracksInHand.get(key) ??
		trackPool
			.ask({ key, work })
			.then(({ image }) => {
				keepTrack(key, image);

				return image;
			})
			.finally(() => tracksInHand.delete(key));
	tracksInHand.set(key, inHand);

	return inHand;
};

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
			const work = trackWorkOf({ at, min, max, step, picture, size: { ...size, width } });
			const key = trackKeyOf(work);
			const kept = trackMemory.get(key);

			if (kept !== undefined) {
				setShown({ of: settings, image: kept });

				return;
			}

			wantedTracks.set(owner, key);

			if (!tracksInHand.has(key)) {
				await setsDone();
			}

			if (isDropped) {
				return;
			}

			const image = await trackMadeOf(key, work);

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
			letTrackGo(owner);
		};
	}, [settings, min, max, step, picture.width, picture.height, width]);

	return shown && canStayFor(shown.of, settings) ? shown.image : null;
};
