import { useEffect, useState } from "react";

import { colorSetPatch, type IColorSet } from "#/doc/patterns";
import type { IPicturePart } from "#/doc/pictureParts";
import { DEFAULT_GRID } from "#/editor/patternLink";
import type { TPatternSettings } from "#/editor/patterns";
import { keepOnHotReload } from "#/lib/hot";

import type { IPiece, IPieceWork } from "./patternPieces";
import { startPatternWorker } from "./startPatternWorker";
import { NotWantedError, openWorkerPool } from "./workerPool";

/** The pictures in the settings column, of the pattern in hand: its color sets. */

interface IJob {
	/** Whose it is, so it can be let go of. */
	owner: object;
	work: IPieceWork;
}

/**
 * One worker, let go of once it's been idle a while: the picture itself comes first. Where there
 * are no workers there are no such pictures, since the page would stand still for each of them.
 */
const pool = keepOnHotReload("patternPieces", () =>
	openWorkerPool<IJob, IPieceWork, IPiece>({
		start: startPatternWorker,
		workOf: ({ work }) => work,
		makeHere: () => Promise.reject(new NotWantedError()),
		workers: 1,
		restMs: 10_000,
	}),
);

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
	const uncolored = { ...settings, finishes: [], ...colorSetPatch(settings, sets[0]) };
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
		const timer = window.setTimeout(() => {
			drawRest().catch(unlessUnwanted);
		}, REST_MS);
		return () => {
			isDropped = true;
			window.clearTimeout(timer);
			pool.letGo((job) => job.owner === owner);
		};
	}, [key, isNear]);
	return shown.kind === kind ? shown.pictures : NO_PICTURES;
};
