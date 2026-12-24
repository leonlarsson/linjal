import { useEffect, useRef, useState } from "react";

import { colorSetPatch, type IColorSet } from "#/doc/patterns";
import type { IPicturePart } from "#/doc/pictureParts";
import { DEFAULT_GRID } from "#/editor/patternLink";
import type { TPatternSettings } from "#/editor/patterns";
import { keepOnHotReload } from "#/lib/hot";

import {
	type IPiece,
	type IPieceWork,
	type ITrack,
	type ITrackWork,
	makePiece,
	makeTrack,
} from "./patternPieces";
import { startPatternWorker } from "./startPatternWorker";
import { NotWantedError, openWorkerPool } from "./workerPool";

/** The pictures in the settings column, of the pattern in hand: its color sets, and its sliders' tracks. */

interface IJob {
	/** Whose it is, so all of it can be let go at once. */
	owner: object;
	work: IPieceWork | ITrackWork;
}

const make = (work: IPieceWork | ITrackWork): Promise<IPiece | ITrack> =>
	work.kind === "piece" ? makePiece(work) : makeTrack(work);

/** One worker for the whole column, let go of once it's been idle a while: the picture comes first. */
const pool = keepOnHotReload("patternPieces", () =>
	openWorkerPool<IJob, IJob["work"], IPiece | ITrack>({
		start: startPatternWorker,
		workOf: ({ work }) => work,
		makeHere: make,
		workers: 1,
		restMs: 10_000,
	}),
);

const ask = <T extends IPiece | ITrack>(owner: object, work: IJob["work"]) =>
	pool.ask({ owner, work }) as Promise<T>;

const letGoOf = (owner: object) => pool.letGo((job) => job.owner === owner);

/** Lets what's no longer wanted go quietly; anything else that went wrong is told. */
const unlessUnwanted = (error: unknown) => {
	if (!(error instanceof NotWantedError)) {
		throw error;
	}
};

/** A pattern left alone this long has its pictures drawn: one being changed keeps those it had. */
const REST_MS = 350;

/** What was made lately, by what it's of, so an undo or a look at another kind has it at once. */
const newMemory = <T>(most: number) => {
	const kept = new Map<string, T>();
	return {
		get: (key: string) => kept.get(key),
		set: (key: string, made: T) => {
			kept.delete(key);
			kept.set(key, made);
			for (const oldest of kept.keys()) {
				if (kept.size <= most) {
					break;
				}
				kept.delete(oldest);
			}
		},
	};
};

interface IPictureSize {
	width: number;
	height: number;
}

type TSetPictures = ReadonlyMap<string, ImageBitmap>;

const NO_PICTURES: TSetPictures = new Map();

/** What a set's picture goes by. */
export const colorSetKey = ({ colors, landColors }: Pick<IColorSet, "colors" | "landColors">) =>
	JSON.stringify([colors, landColors]);

const setMemory = keepOnHotReload("colorSetPictures", () => newMemory<Map<string, ImageBitmap>>(6));

/** A pattern that takes longer than this for one picture, in ms, keeps its sets as plain colors. */
const MOST_FOR_PIECE = 700;

/**
 * The pattern in hand in each set of colors, by `colorSetKey()`: the same part of it in all of
 * them, `size` pixels large. Those of a changed pattern take the place of the last ones as they're
 * done; another kind starts with none, and one that takes too long has none.
 */
export const useColorSetPictures = (
	settings: TPatternSettings,
	sets: IColorSet[],
	picture: IPictureSize,
	size: IPictureSize,
	isNear: boolean,
): TSetPictures => {
	// Whatever its own colors are, it's one pattern: in any set, it's the same.
	const uncolored = { ...settings, ...colorSetPatch(settings, sets[0]) };
	const key = JSON.stringify([uncolored, picture.width, picture.height]);
	const [shown, setShown] = useState({ kind: settings.kind, pictures: NO_PICTURES });
	const [owner] = useState(() => ({}));
	useEffect(() => {
		const kept = setMemory.get(key);
		if (kept?.size === sets.length) {
			setShown({ kind: settings.kind, pictures: kept });
			return;
		}
		if (!isNear) {
			return;
		}
		const drawAll = async () => {
			const pieceOf = (part: IPicturePart | null, set?: IColorSet) =>
				ask<IPiece>(owner, {
					kind: "piece",
					picture: {
						...picture,
						settings: set ? { ...settings, ...colorSetPatch(settings, set) } : settings,
						grid: DEFAULT_GRID,
					},
					part,
					...size,
				});
			const { part, took } = await pieceOf(null);
			if (took > MOST_FOR_PIECE) {
				setShown({ kind: settings.kind, pictures: NO_PICTURES });
				return;
			}
			const made = new Map<string, ImageBitmap>();
			await Promise.all(
				sets.map(async (set) => {
					const { image } = await pieceOf(part, set);
					made.set(colorSetKey(set), image);
					setShown((now) => ({
						kind: settings.kind,
						pictures: new Map(now.kind === settings.kind ? now.pictures : []).set(
							colorSetKey(set),
							image,
						),
					}));
				}),
			);
			setMemory.set(key, made);
		};
		const timer = window.setTimeout(() => {
			drawAll().catch(unlessUnwanted);
		}, REST_MS);
		return () => {
			window.clearTimeout(timer);
			letGoOf(owner);
		};
	}, [key, isNear]);
	return shown.kind === settings.kind ? shown.pictures : NO_PICTURES;
};

const trackMemory = keepOnHotReload("trackPictures", () => newMemory<ImageBitmap | null>(40));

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
					trackMemory.set(key, image);
					show(image);
				})
				.catch(unlessUnwanted);
		}, REST_MS);
		return () => {
			window.clearTimeout(timer);
			letGoOf(owner);
		};
	}, [key]);
	return shown?.kind === least.kind ? shown.image : null;
};
