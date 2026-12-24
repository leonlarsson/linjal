import { useEffect, useState } from "react";

import { apartFromColors, colorSetPatch, type IColorSet } from "#/doc/patterns";
import { type IPicturePart, isOnlyNudged } from "#/doc/pictureParts";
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
		const timer = window.setTimeout(() => {
			drawRest().catch(unlessUnwanted);
		}, REST_MS);
		return () => {
			isDropped = true;
			window.clearTimeout(timer);
			pool.letGo((job) => job.owner === owner);
		};
	}, [key, sets.map(colorSetKey).join(), isNear]);
	return isStill(shown) ? shown.pictures : NO_PICTURES;
};
