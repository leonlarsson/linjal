import { useEffect, useSyncExternalStore } from "react";

import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import {
	drawnOutline,
	type ILaidPattern,
	type IPlacedPiece,
	type IPlacedSlice,
	placedOnce,
	placedSlice,
	type TSlice,
	type TSlicePiece,
	type TSliceSize,
} from "#/doc/slice/slice";
import { DEFAULT_GRID } from "#/editor/patterns/patternLink";
import { keepOnHotReload } from "#/lib/hot";
import type { TVec } from "#/lib/math";

import { type IWidthsWork, makeWidths } from "../pictures/smallPictures";
import { isSmallDevice, workersFor } from "../workers/smallDevice";
import { startPatternWorker } from "../workers/startPatternWorker";
import { openWorkerPool } from "../workers/workerPool";

/**
 * Draws slices. Each pattern in one is a picture a worker made of it, larger than what shows, so
 * cutting, sliding and sizing only lay pictures, and cost the same however busy the pattern is.
 * Each comes in two: a coarse one for while something moves, and one as fine as it's looked at.
 * What's wanted is said ahead, in order (`wantPictures()`), so it's there before the hand is.
 */

type TPatterned = Pick<TSlicePiece, "patternSize"> & { pattern: TPatternSettings };

/** How wide the coarse one is, in pixels: a little finer than a phone shows it as it moves. */
const COARSE = 1280;
const COARSE_ON_SMALL = 900;
/** How wide the fine one is: the first of these that's enough. */
const FINE = [1600, 2400, 3200];
const FINEST_ON_SMALL = 1600;
/** How much of memory the pictures may take, in pixels of four bytes. */
const MOST_PIXELS = 48e6;
const MOST_PIXELS_ON_SMALL = 16e6;
/** On a phone, pieces past this many have a fine picture, and what a cut in them opens, only where there's room. */
const ALWAYS_ON_SMALL = 9;
/** A tile's picture, and how many of them are kept. */
const THUMB_WIDTH = 320;
const THUMB_WIDTH_ON_SMALL = 240;
const MOST_THUMBS = 260;
const MOST_THUMBS_ON_SMALL = 90;

interface IPictures {
	coarse?: ImageBitmap;
	fine?: ImageBitmap;
}

/** What's asked for: the pictures shown, what the next cut opens, and what may come after that. */
const SOURCES = ["shown", "next", "later", "board"] as const;
type TSource = (typeof SOURCES)[number];

interface IWish {
	key: string;
	piece: TPatterned;
	/** How wide its fine one is to be, or 0 where the coarse one does. */
	fine: number;
}

const kept = keepOnHotReload("slicePictures", () => ({
	pictures: new Map<string, IPictures>(),
	thumbs: new Map<string, ImageBitmap>(),
	wishes: new Map<TSource, IWish[]>(),
	/** What's being made, and what couldn't be. */
	making: new Set<string>(),
	failed: new Set<string>(),
	/** Tiles waiting for their pictures. */
	waiting: [] as { key: string; piece: TPatterned }[],
	isMakingThumb: false,
	/** Told which pattern has a new picture, or a tile's. */
	listeners: new Set<(key: string) => void>(),
	thumbListeners: new Set<(key: string) => void>(),
}));

const mostWorkers = Math.min(2, workersFor(typeof navigator === "undefined" ? {} : navigator));

const pool = keepOnHotReload("slicePicturePool", () =>
	openWorkerPool<IWidthsWork, IWidthsWork, ImageBitmap[]>({
		start: startPatternWorker,
		workOf: (work) => work,
		makeHere: makeWidths,
		workers: mostWorkers,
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

/** Whether a pattern that has a new picture is one of a slice's. */
export const isInSlice = (slice: TSlice, key: string) =>
	slice.pieces.some(
		({ pattern, patternSize }) => pattern && keyOf({ pattern, patternSize }) === key,
	);

const tell = (listeners: Set<(key: string) => void>, key: string) => {
	for (const listener of listeners) {
		listener(key);
	}
};

/** Has a listener told when a pattern has a new picture, until what this gives back is called. */
export const hearPictures = (listener: (key: string) => void) => {
	kept.listeners.add(listener);

	return () => {
		kept.listeners.delete(listener);
	};
};

const coarseWidth = () => (isSmallDevice() ? COARSE_ON_SMALL : COARSE);

/** How wide a pattern's fine picture is to be where so many pixels are shown of it; 0 for none. */
const fineFor = (wanted: number) => {
	if (coarseWidth() >= wanted * 0.9) {
		return 0;
	}

	const finest = isSmallDevice() ? FINEST_ON_SMALL : (FINE.at(-1) as number);

	return Math.min(FINE.find((width) => width >= wanted * 0.9) ?? finest, finest);
};

/** All that's asked for, the first first, with fine ones only as far as there's room for them. */
const wishesNow = () => {
	const wishes = new Map<string, IWish & { source: TSource }>();
	const isSmall = isSmallDevice();
	let left = isSmall ? MOST_PIXELS_ON_SMALL : MOST_PIXELS;

	for (const source of SOURCES) {
		for (const [at, wish] of (kept.wishes.get(source) ?? []).entries()) {
			const { width, height } = wish.piece.patternSize;
			const known = wishes.get(wish.key);
			const pixels = (wish.fine * wish.fine * height) / width;
			const coarse = known ? 0 : (coarseWidth() ** 2 * height) / width;
			const isExtra = isSmall && at >= ALWAYS_ON_SMALL;

			if (isExtra && source !== "shown" && coarse > left) {
				continue;
			}

			const fine = (source === "shown" && !isExtra) || pixels <= left ? wish.fine : 0;
			left -= coarse;

			if (fine > (known?.fine ?? 0)) {
				left -= pixels;
			}

			wishes.set(wish.key, {
				...wish,
				source: known?.source ?? source,
				fine: Math.max(fine, known?.fine ?? 0),
			});
		}
	}

	return wishes;
};

const sizeOf = (one?: ImageBitmap) => (one ? one.width * one.height : 0);

/** Lets go of pictures nobody asks for, those not used for longest first, while there are too many. */
const tidy = (wishes: ReturnType<typeof wishesNow>) => {
	const most = isSmallDevice() ? MOST_PIXELS_ON_SMALL : MOST_PIXELS;
	let sum = 0;

	for (const { coarse, fine } of kept.pictures.values()) {
		sum += sizeOf(coarse) + sizeOf(fine);
	}

	for (const level of ["fine", "coarse"] as const) {
		for (const [key, pictures] of [...kept.pictures]) {
			if (sum <= most) {
				return;
			}

			const wish = wishes.get(key);

			if (wish && (level === "coarse" || wish.fine > 0)) {
				continue;
			}

			sum -= sizeOf(pictures[level]);
			pictures[level]?.close();
			pictures[level] = undefined;

			if (!pictures.coarse && !pictures.fine) {
				kept.pictures.delete(key);
			}
		}
	}
};

const workOf = ({ pattern, patternSize }: TPatterned, widths: number[]): IWidthsWork => ({
	kind: "widths",
	picture: { settings: { ...pattern, repeats: false }, grid: DEFAULT_GRID, ...patternSize },
	widths,
	isSeeThrough: true,
});

/** Which widths of a pattern that's asked for aren't there yet. */
const missingOf = ({ key, fine }: IWish) => {
	const there = kept.pictures.get(key);

	return [
		...(there?.coarse ? [] : [coarseWidth()]),
		...(fine > (there?.fine?.width ?? 0) ? [fine] : []),
	];
};

const make = async ({ key, piece }: IWish, widths: number[]) => {
	kept.making.add(key);

	try {
		const made = await pool.ask(workOf(piece, widths));
		const there = kept.pictures.get(key) ?? {};

		for (const picture of made) {
			const level = picture.width === coarseWidth() ? "coarse" : "fine";
			there[level]?.close();
			there[level] = picture;
		}

		kept.pictures.set(key, there);
		tidy(wishesNow());
	} catch {
		kept.failed.add(key);
	} finally {
		kept.making.delete(key);
	}

	tell(kept.listeners, key);
	pump();
};

const makeThumb = async ({ key, piece }: { key: string; piece: TPatterned }) => {
	kept.isMakingThumb = true;

	try {
		const width = isSmallDevice() ? THUMB_WIDTH_ON_SMALL : THUMB_WIDTH;
		const [thumb] = await pool.ask(workOf(piece, [width]));
		kept.thumbs.set(key, thumb);
		const most = isSmallDevice() ? MOST_THUMBS_ON_SMALL : MOST_THUMBS;

		for (const [oldest, one] of [...kept.thumbs].slice(0, Math.max(kept.thumbs.size - most, 0))) {
			kept.thumbs.delete(oldest);
			one.close();
		}

		tell(kept.thumbListeners, key);

		if (!kept.pictures.has(key)) {
			// Better than none, until there's one.
			tell(kept.listeners, key);
		}
	} catch {
		// Asked for again when it's next drawn.
	} finally {
		kept.isMakingThumb = false;
	}

	pump();
};

/** Has the workers make what's asked for first: a tile's picture once there's all the next cut needs. */
const pump = () => {
	const wishes = [...wishesNow().values()].filter(
		(wish) => !kept.making.has(wish.key) && !kept.failed.has(wish.key),
	);
	const missing = wishes.filter((wish) => missingOf(wish).length > 0);
	// Something to show for each comes before anything fine.
	const jobs = [
		...missing.filter(({ key }) => !kept.pictures.has(key)),
		...missing.filter(({ key }) => kept.pictures.has(key)),
	];
	const soon = jobs.filter(({ source }) => source === "shown" || source === "next");
	const free = () => mostWorkers - kept.making.size - (kept.isMakingThumb ? 1 : 0);

	for (const job of soon.slice(0, Math.max(free(), 0))) {
		void make(job, missingOf(job));
	}

	while (free() > 0 && !kept.isMakingThumb && kept.waiting.length > 0) {
		const next = kept.waiting.shift();

		if (next && !kept.thumbs.has(next.key)) {
			void makeThumb(next);
		}
	}

	const later = jobs.filter((job) => !soon.includes(job));

	for (const job of later.slice(0, Math.max(free(), 0))) {
		void make(job, missingOf(job));
	}
};

/**
 * Asks for the pictures of some pieces, the first first, in place of those `source` asked for
 * before. `scale` is how many pixels are to show one of a pattern's own px; without it coarse does.
 */
export const wantPictures = (
	source: TSource,
	pieces: { piece: Omit<TSlicePiece, "id">; scale?: number }[],
) => {
	kept.wishes.set(
		source,
		pieces.flatMap(({ piece: { pattern, patternSize }, scale = 0 }) => {
			const piece = pattern && { pattern, patternSize };

			return piece ? [{ key: keyOf(piece), piece, fine: fineFor(patternSize.width * scale) }] : [];
		}),
	);

	for (const { key } of kept.wishes.get(source) ?? []) {
		const there = kept.pictures.get(key);

		if (there) {
			// Used last, so let go of last.
			kept.pictures.delete(key);
			kept.pictures.set(key, there);
		}
	}

	pump();
};

/** Whether all that's seen of a picture is there, as fine as it was asked for. */
export const isShownFine = (slice: TSlice) => {
	const wishes = wishesNow();

	return placedOnce(slice).pieces.every(({ piece: { pattern, patternSize }, outline }) => {
		if (!pattern || outline.length < 3) {
			return true;
		}

		const key = keyOf({ pattern, patternSize });
		const wish = wishes.get(key);

		return !!wish && (missingOf(wish).length === 0 || kept.failed.has(key));
	});
};

/** Has something done once every picture shown is as fine as asked for; what's given back stops it. */
export const onceShownFine = (slice: TSlice, then: () => void) => {
	if (isShownFine(slice)) {
		then();

		return () => {};
	}

	const stop = hearPictures(() => {
		if (isShownFine(slice)) {
			stop();
			then();
		}
	});

	return stop;
};

/** Whether a picture is looked at from so close, so many pixels to one of its px, that no fine one does. */
export const isPastFine = (slice: TSlice, scale: number) => {
	const finest = isSmallDevice() ? FINEST_ON_SMALL : (FINE.at(-1) as number);

	return placedOnce(slice).pieces.some(
		({ piece: { pattern, patternSize }, laid }) =>
			pattern && patternSize.width * laid.scale * scale > finest * 1.15,
	);
};

/** The picture to lay for a pattern where so many pixels show all of it: the coarse one if it's enough. */
const pictureFor = (piece: TPatterned, shownWide: number): ImageBitmap | undefined => {
	const key = keyOf(piece);
	const { coarse, fine } = kept.pictures.get(key) ?? {};

	return coarse && (!fine || coarse.width >= shownWide * 0.9)
		? coarse
		: (fine ?? kept.thumbs.get(key));
};

const hearThumbs = (listener: () => void) => {
	kept.thumbListeners.add(listener);

	return () => {
		kept.thumbListeners.delete(listener);
	};
};

/** A pattern's small picture for a tile, or null while it's made, which it only is once it's near. */
export const useThumb = ({ pattern, patternSize }: Omit<TSlicePiece, "id">, isNear: boolean) => {
	const key = pattern && keyOf({ pattern, patternSize });
	const thumb = useSyncExternalStore(
		hearThumbs,
		() => (key && kept.thumbs.get(key)) || null,
		() => null,
	);
	useEffect(() => {
		if (key && !thumb && isNear && !kept.waiting.some((one) => one.key === key)) {
			kept.waiting.push({ key, piece: { pattern, patternSize } });
			pump();
		}
	}, [key, thumb, isNear]);

	return thumb;
};

/** Forgets the tiles that were waited for: what's asked for next is of other colors. */
export const dropThumbs = () => {
	kept.waiting.length = 0;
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

const fillOutline = (
	context: CanvasRenderingContext2D,
	outline: TVec[],
	place: ISlicePlace,
	color: string,
) => {
	traceOutline(context, outline, place);
	context.fillStyle = color;
	context.fill();
};

interface ILook {
	hasGap: boolean;
	ground: string;
	/** Whether it's one of many frames, which are quicker to lay than the picture that stays. */
	isMoving: boolean;
}

const layPicture = (
	context: CanvasRenderingContext2D,
	{ pattern, patternSize }: TSlicePiece,
	laid: ILaidPattern,
	{ scale }: ISlicePlace,
	isMoving: boolean,
) => {
	const [wide, high] = [patternSize.width * laid.scale, patternSize.height * laid.scale];
	const picture = pattern && pictureFor({ pattern, patternSize }, wide * scale);

	if (picture) {
		context.imageSmoothingQuality = isMoving ? "low" : "high";
		context.drawImage(picture, laid.x, laid.y, wide, high);
	}
};

const drawPiece = (
	context: CanvasRenderingContext2D,
	one: IPlacedPiece,
	place: ISlicePlace,
	look: ILook,
) => {
	const outline = drawnOutline(one, look.hasGap);

	if (outline.length < 3) {
		return;
	}

	if (one.ring && look.hasGap) {
		fillOutline(context, one.ring, place, look.ground);
	}

	context.save();
	traceOutline(context, outline, place);
	// The pattern is one picture, so what's cut is all of it at once, with no hairline of what's under.
	context.clip();
	// Under a pattern that leaves its ground bare too, as in the document.
	context.fillStyle = one.piece.color;
	context.fill();
	layPicture(context, one.piece, one.laid, place, look.isMoving);
	context.restore();
};

/** Keeps what's drawn next off some parts of a picture, such as the windows over it. */
export const clipRound = (
	context: CanvasRenderingContext2D,
	outlines: TVec[][],
	place: ISlicePlace,
	{ width, height }: TSliceSize,
) => {
	for (const outline of outlines) {
		traceOutline(context, outline, place);
		context.rect(0, 0, width, height);
		context.clip("evenodd");
	}
};

/** Draws a line on a picture and no further, its width in the canvas's px. */
export const drawLine = (
	context: CanvasRenderingContext2D,
	spots: TVec[],
	{ x, y, scale }: ISlicePlace,
	size: TSliceSize,
	{ color, width, strength }: { color: string; width: number; strength: number },
) => {
	context.save();
	context.beginPath();
	context.rect(x, y, size.width * scale, size.height * scale);
	context.clip();
	context.beginPath();

	for (const spot of spots) {
		context.lineTo(x + spot[0] * scale, y + spot[1] * scale);
	}

	context.globalAlpha = strength;
	context.strokeStyle = color;
	context.lineWidth = width;
	context.lineJoin = "round";
	// Past its end, so a side that's aslant has no corner left there.
	context.lineCap = "square";
	context.stroke();
	context.restore();
};

interface IWashLook {
	/** How much of what's under it the piece's color hides, and over that its pattern. */
	veil: number;
	strength: number;
	/** What it goes round and not over, as outlines in the picture. */
	round: TVec[][];
	hasGap: boolean;
}

/** Lays all of a piece over what's there, see-through: what it will be, before it is. */
export const washPiece = (
	context: CanvasRenderingContext2D,
	one: IPlacedPiece,
	place: ISlicePlace,
	size: TSliceSize,
	{ veil, strength, round, hasGap }: IWashLook,
) => {
	const outline = drawnOutline(one, hasGap);

	if (outline.length < 3) {
		return;
	}

	context.save();
	clipRound(context, round, place, size);
	traceOutline(context, outline, place);
	context.clip();
	context.globalAlpha = veil;
	context.fillStyle = one.piece.color;
	context.fill();
	context.globalAlpha = strength;
	layPicture(context, one.piece, one.laid, place, true);
	context.restore();
};

interface IDrawSliceOptions {
	placed?: IPlacedSlice;
	hasGap?: boolean;
	isMoving?: boolean;
	/** Only these pieces, over a picture that has the rest already; all of them, left out. */
	only?: Set<string> | null;
}

/** Draws a picture as its document does (`docOfSlice()`). */
export const drawSlice = (
	context: CanvasRenderingContext2D,
	slice: TSlice,
	place: ISlicePlace,
	{
		placed = placedSlice(slice),
		hasGap = slice.gap > 0,
		isMoving = false,
		only = null,
	}: IDrawSliceOptions = {},
) => {
	const { width, height, ground } = slice;
	const look: ILook = { hasGap, ground: ground.color, isMoving };
	context.save();
	context.setTransform(place.scale, 0, 0, place.scale, place.x, place.y);
	context.beginPath();
	context.rect(0, 0, width, height);
	context.clip();

	if (only) {
		for (const { piece, seated } of placed.pieces) {
			if (only.has(piece.id) && seated.length > 2) {
				fillOutline(context, seated, place, look.ground);
			}
		}
	} else {
		context.fillStyle = look.ground;
		context.fillRect(0, 0, width, height);
	}

	for (const one of placed.pieces) {
		// A window lies over what's drawn again.
		if (!only || only.has(one.piece.id) || one.ring) {
			drawPiece(context, one, place, look);
		}
	}

	context.restore();
};
