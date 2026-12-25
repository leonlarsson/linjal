import { useEffect, useReducer, useSyncExternalStore } from "react";

import {
	drawnOutline,
	type ILaidPattern,
	type IPlacedPiece,
	type IPlacedSlice,
	placedSlice,
	type TSlice,
	type TSlicePiece,
} from "#/doc/slice";
import { DEFAULT_GRID } from "#/editor/patternLink";
import type { TPatternSettings } from "#/editor/patterns";
import { keepOnHotReload } from "#/lib/hot";
import type { TVec } from "#/lib/math";

import { isSmallDevice, workersFor } from "./smallDevice";
import { type IWholeWork, makeWhole } from "./smallPictures";
import { startPatternWorker } from "./startPatternWorker";
import { NotWantedError, openWorkerPool } from "./workerPool";

/**
 * Draws slices. Each pattern in one is a picture a worker made of it, larger than what shows, so
 * cutting, sliding and sizing only lay pictures, and follow the hand on a slow computer too. A small
 * one is there first and one as fine as it's looked at follows; what the next cut may open is asked
 * for before there is one.
 */

type TPatterned = Pick<TSlicePiece, "patternSize"> & { pattern: TPatternSettings };

/** How wide a worker draws one, in pixels: for the first moment, and then as fine as it's shown. */
const WIDTHS = [480, 1600, 2400, 3200];
const FINEST_ON_SMALL = 1600;
/** How much of memory the pictures may take, in pixels. */
const MOST_PIXELS = 48e6;
const MOST_PIXELS_ON_SMALL = 14e6;
/** A tile's picture, and how many of them are kept. */
const THUMB_WIDTH = 320;
const MOST_THUMBS = 260;

const kept = keepOnHotReload("slicePictures", () => ({
	pictures: new Map<string, ImageBitmap>(),
	thumbs: new Map<string, ImageBitmap>(),
	/** What's being made, by its key and how wide. */
	asked: new Map<string, number>(),
	listeners: new Set<() => void>(),
}));

const pool = keepOnHotReload("slicePicturePool", () =>
	openWorkerPool<IWholeWork, IWholeWork, ImageBitmap>({
		start: startPatternWorker,
		workOf: (work) => work,
		makeHere: makeWhole,
		workers: Math.min(2, workersFor(typeof navigator === "undefined" ? {} : navigator)),
		restMs: 20_000,
		mostEach: 60,
	}),
);

const keys = new WeakMap<TPatternSettings, string>();

const keyOf = ({ pattern, patternSize: { width, height } }: TPatterned) => {
	const key = keys.get(pattern) ?? JSON.stringify(pattern);
	keys.set(pattern, key);
	return `${width} ${height} ${key}`;
};

const workOf = ({ pattern, patternSize }: TPatterned, width: number): IWholeWork => ({
	kind: "whole",
	picture: { settings: { ...pattern, repeats: false }, grid: DEFAULT_GRID, ...patternSize },
	width,
	isSeeThrough: true,
});

const tell = () => {
	for (const listener of kept.listeners) {
		listener();
	}
};

/** Those the last two slices drawn are of (a cut that opens is one over another), kept however many. */
let shownNow = new Set<string>();
let shownLast: string[] = [];

/** Puts one in last, and lets go of those not used for longest while there are too many. */
const keep = (
	among: Map<string, ImageBitmap>,
	key: string,
	made: ImageBitmap,
	isTooMuch: () => boolean,
) => {
	const before = among.get(key);
	if (before && before !== made) {
		before.close();
	}
	among.delete(key);
	among.set(key, made);
	for (const [oldest, one] of [...among]) {
		if (!isTooMuch()) {
			break;
		}
		if (oldest !== key && !shownNow.has(oldest)) {
			among.delete(oldest);
			one.close();
		}
	}
};

const pixelsKept = () =>
	[...kept.pictures.values()].reduce((sum, { width, height }) => sum + width * height, 0);

const keepPicture = (key: string, picture: ImageBitmap) =>
	keep(
		kept.pictures,
		key,
		picture,
		() => pixelsKept() > (isSmallDevice() ? MOST_PIXELS_ON_SMALL : MOST_PIXELS),
	);

/** How wide a pattern's picture is to be, to be sharp where so many pixels are shown of it. */
const widthFor = (wanted: number) => {
	const finest = isSmallDevice() ? FINEST_ON_SMALL : (WIDTHS.at(-1) as number);
	return Math.min(WIDTHS.find((width) => width >= wanted * 0.9) ?? finest, finest);
};

/** Has a pattern's picture made, a small one first where there's none. */
const askFor = async (piece: TPatterned, key: string, wanted: number) => {
	if ((kept.asked.get(key) ?? 0) >= wanted) {
		return;
	}
	const [smallest] = WIDTHS;
	const hasOne = kept.pictures.has(key) || kept.asked.has(key);
	kept.asked.set(key, wanted);
	try {
		for (const width of hasOne || wanted <= smallest ? [wanted] : [smallest, wanted]) {
			const made = await pool.ask(workOf(piece, width));
			// One still finer may have come in the meantime.
			if ((kept.pictures.get(key)?.width ?? 0) < made.width) {
				keepPicture(key, made);
				tell();
			} else {
				made.close();
			}
		}
	} catch (error) {
		if (!(error instanceof NotWantedError)) {
			throw error;
		}
	} finally {
		// Asked for again once it's been let go of.
		if (kept.asked.get(key) === wanted) {
			kept.asked.delete(key);
		}
	}
};

const pictureOf = (piece: TPatterned, shownWide: number) => {
	const key = keyOf(piece);
	const picture = kept.pictures.get(key);
	const wanted = widthFor(shownWide);
	if (picture) {
		keepPicture(key, picture);
	}
	if (!picture || picture.width < wanted) {
		void askFor(piece, key, wanted);
	}
	return picture;
};

/** Has a piece's pattern ready before it's shown, as sharp as it'll be when `scale` px show one of its own. */
export const prepare = ({ pattern, patternSize }: Omit<TSlicePiece, "id">, scale = 0) => {
	if (pattern) {
		const piece = { pattern, patternSize };
		const key = keyOf(piece);
		const wanted = widthFor(patternSize.width * scale);
		if ((kept.pictures.get(key)?.width ?? 0) < wanted) {
			void askFor(piece, key, wanted);
		}
	}
};

/** Tiles waiting for their pictures, the latest asked for first; one is made at a time. */
const waiting: { key: string; piece: TPatterned }[] = [];
let isMakingThumb = false;

const makeThumbs = async () => {
	if (isMakingThumb) {
		return;
	}
	isMakingThumb = true;
	for (let next = waiting.shift(); next; next = waiting.shift()) {
		const { key, piece } = next;
		if (!kept.thumbs.has(key)) {
			try {
				keep(
					kept.thumbs,
					key,
					await pool.ask(workOf(piece, THUMB_WIDTH)),
					() => kept.thumbs.size > MOST_THUMBS,
				);
				tell();
			} catch {
				// Asked for again when it's next drawn.
			}
		}
	}
	isMakingThumb = false;
};

const listen = (listener: () => void) => {
	kept.listeners.add(listener);
	return () => {
		kept.listeners.delete(listener);
	};
};

/** A pattern's small picture for a tile, or null while it's made, which it only is once it's near. */
export const useThumb = ({ pattern, patternSize }: Omit<TSlicePiece, "id">, isNear: boolean) => {
	const key = pattern && keyOf({ pattern, patternSize });
	const thumb = useSyncExternalStore(
		listen,
		() => (key && kept.thumbs.get(key)) || null,
		() => null,
	);
	useEffect(() => {
		if (key && !thumb && isNear && !waiting.some((one) => one.key === key)) {
			waiting.push({ key, piece: { pattern, patternSize } });
			void makeThumbs();
		}
	}, [key, thumb, isNear]);
	return thumb;
};

/** Forgets the tiles that were waited for: what's asked for next is of other colors. */
export const dropThumbs = () => {
	waiting.length = 0;
};

/** Where a picture is on a canvas: its corner, and how many pixels to one of its px. */
export interface ISlicePlace {
	x: number;
	y: number;
	scale: number;
}

/** A path along places in a picture, in its own px. */
export const traceOutline = (
	context: CanvasRenderingContext2D,
	outline: TVec[],
	{ x, y, scale }: ISlicePlace,
) => {
	context.setTransform(scale, 0, 0, scale, x, y);
	context.beginPath();
	for (const [across, down] of outline) {
		context.lineTo(across, down);
	}
	context.closePath();
};

const layPattern = (
	context: CanvasRenderingContext2D,
	{ pattern, patternSize, color }: TSlicePiece,
	laid: ILaidPattern,
	{ scale }: ISlicePlace,
) => {
	// Under a pattern that leaves its ground bare too, as in the document.
	context.fillStyle = color;
	context.fill();
	const picture =
		pattern && pictureOf({ pattern, patternSize }, patternSize.width * laid.scale * scale);
	if (picture) {
		context.imageSmoothingQuality = "high";
		context.drawImage(
			picture,
			laid.x,
			laid.y,
			patternSize.width * laid.scale,
			patternSize.height * laid.scale,
		);
	}
};

const drawPiece = (
	context: CanvasRenderingContext2D,
	one: IPlacedPiece,
	place: ISlicePlace,
	{ hasGap, ground }: { hasGap: boolean; ground: string },
) => {
	const outline = drawnOutline(one, hasGap);
	if (outline.length < 3) {
		return;
	}
	if (one.ring && hasGap) {
		traceOutline(context, one.ring, place);
		context.fillStyle = ground;
		context.fill();
	}
	context.save();
	traceOutline(context, outline, place);
	// The pattern is one picture, so what's cut is all of it at once, with no hairline of what's under.
	context.clip();
	layPattern(context, one.piece, one.laid, place);
	context.restore();
};

/** Draws a picture as its document does (`docOfSlice()`). */
export const drawSlice = (
	context: CanvasRenderingContext2D,
	slice: TSlice,
	place: ISlicePlace,
	{
		placed = placedSlice(slice),
		hasGap = slice.gap > 0,
	}: { placed?: IPlacedSlice; hasGap?: boolean } = {},
) => {
	const { width, height, ground, pieces } = slice;
	const keysNow = pieces.flatMap(({ pattern, patternSize }) =>
		pattern ? [keyOf({ pattern, patternSize })] : [],
	);
	shownNow = new Set([...shownLast, ...keysNow]);
	shownLast = keysNow;
	context.save();
	context.setTransform(place.scale, 0, 0, place.scale, place.x, place.y);
	context.beginPath();
	context.rect(0, 0, width, height);
	context.clip();
	context.fillStyle = ground.color;
	context.fillRect(0, 0, width, height);
	for (const one of placed.pieces) {
		drawPiece(context, one, place, { hasGap, ground: ground.color });
	}
	context.restore();
};

/** Whether every pattern in it is drawn as sharp as it's looked at, so many px to one of its own. */
export const isDrawnSharp = (slice: TSlice, scale: number, placed = placedSlice(slice)) =>
	placed.pieces.every(({ piece: { pattern, patternSize }, laid }) => {
		const wanted = widthFor(patternSize.width * laid.scale * scale);
		return !pattern || (kept.pictures.get(keyOf({ pattern, patternSize }))?.width ?? 0) >= wanted;
	});

/** Draws whoever asks for it again when a worker has made one of their pictures. */
export const useSlicePictures = () => {
	const [version, again] = useReducer((times: number) => times + 1, 0);
	useEffect(() => listen(again), []);
	return version;
};
