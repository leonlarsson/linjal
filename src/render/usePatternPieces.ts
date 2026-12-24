import { useEffect, useState } from "react";

import { colorSetPatch, type IColorSet } from "#/doc/patterns";
import type { IPicturePart } from "#/doc/pictureParts";
import { DEFAULT_GRID } from "#/editor/patternLink";
import type { TPatternSettings } from "#/editor/patterns";
import { keepOnHotReload } from "#/lib/hot";

import { type IPiece, type IPieceWork, makePiece } from "./patternPieces";
import { startPatternWorker } from "./startPatternWorker";
import { NotWantedError, openWorkerPool } from "./workerPool";

/** The pictures in the settings column, of the pattern in hand: its color sets. */

interface IJob {
	/** Whose it is, so all of it can be let go at once. */
	owner: object;
	work: IPieceWork;
}

/** One worker for the whole column, let go of once it's been idle a while: the picture comes first. */
const pool = keepOnHotReload("patternPieces", () =>
	openWorkerPool<IJob, IPieceWork, IPiece>({
		start: startPatternWorker,
		workOf: ({ work }) => work,
		makeHere: makePiece,
		workers: 1,
		restMs: 10_000,
	}),
);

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
				pool.ask({
					owner,
					work: {
						kind: "piece",
						picture: {
							...picture,
							settings: set ? { ...settings, ...colorSetPatch(settings, set) } : settings,
							grid: DEFAULT_GRID,
						},
						part,
						...size,
					},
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
