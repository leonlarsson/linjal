import { useEffect, useReducer } from "react";

import { buildDisplayList, type IDisplayList } from "#/doc/displayList";
import { newDocOf } from "#/doc/makers";
import { makePattern } from "#/doc/patterns";
import {
	drawnOutline,
	type IPlacedSlice,
	placedSlice,
	type TSlice,
	type TSlicePiece,
	type TSliceSize,
} from "#/doc/slice";
import { DEFAULT_GRID } from "#/editor/patternLink";
import type { TPatternSettings } from "#/editor/patterns";
import { SLICE_LOOKS } from "#/editor/slices";
import { keepOnHotReload } from "#/lib/hot";
import type { TVec } from "#/lib/math";

import { drawDisplayList } from "./drawCanvas";
import { isSmallDevice, workersFor } from "./smallDevice";
import { type IWholeWork, makeWhole } from "./smallPictures";
import { startPatternWorker } from "./startPatternWorker";
import { openWorkerPool } from "./workerPool";

/**
 * Draws slices. The patterns put forward are a few flat shapes each, so they're drawn from those
 * every time, sharp however close, and a cut can follow the pointer with nothing to wait for. One
 * of the generator's own can be anything: a worker draws it once, and its picture is laid instead.
 */

/** How many of each are kept: those of a picture, of what's just been, and of the tiles to pick from. */
const MOST_LISTS = 160;
const MOST_PICTURES = 6;
/** How wide a worker draws one, in pixels: for the first moment, and then across a large window. */
const FIRST_WIDTH = 480;
/** Smaller where there's little memory, or where one picture holds more of them than are kept. */
const widthFor = (count: number) => (count > MOST_PICTURES || isSmallDevice() ? 1200 : 2400);

const kept = keepOnHotReload("sliceDrawings", () => ({
	lists: new Map<string, IDisplayList>(),
	pictures: new Map<string, ImageBitmap>(),
	asked: new Set<string>(),
	listeners: new Set<() => void>(),
}));

const pool = keepOnHotReload("slicePool", () =>
	openWorkerPool<IWholeWork, IWholeWork, ImageBitmap>({
		start: startPatternWorker,
		workOf: (work) => work,
		makeHere: makeWhole,
		workers: Math.min(2, workersFor(typeof navigator === "undefined" ? {} : navigator)),
		restMs: 6_000,
	}),
);

const keys = new WeakMap<TPatternSettings, string>();

const keyOf = (pattern: TPatternSettings, { width, height }: TSliceSize) => {
	const key = keys.get(pattern) ?? JSON.stringify(pattern);
	keys.set(pattern, key);
	return `${width} ${height} ${key}`;
};

/** Puts one in, and lets go of those not used for longest. */
const keep = <T>(
	among: Map<string, T>,
	key: string,
	made: T,
	most: number,
	letGo: (one: T) => void = () => {},
) => {
	const before = among.get(key);
	if (before !== undefined && before !== made) {
		letGo(before);
	}
	among.delete(key);
	among.set(key, made);
	for (const [oldest, one] of among) {
		if (among.size <= most) {
			break;
		}
		among.delete(oldest);
		letGo(one);
	}
};

const FLAT_KINDS = new Set(SLICE_LOOKS.map(({ settings }) => settings.kind));

/** Whether it's a few flat shapes, as the ones put forward are. */
const isFlat = ({ kind, size, count, finishes, coloring }: TPatternSettings) =>
	FLAT_KINDS.has(kind) &&
	size >= 40 &&
	count <= 100 &&
	finishes.length === 0 &&
	coloring === "tiled";

const listOf = (pattern: TPatternSettings, size: TSliceSize) => {
	const key = keyOf(pattern, size);
	const { width, height } = size;
	const list =
		kept.lists.get(key) ??
		buildDisplayList(
			newDocOf({
				width,
				height,
				...makePattern({
					...pattern,
					repeats: false,
					box: { minX: 0, minY: 0, maxX: width, maxY: height },
				}),
			}),
			0,
		);
	keep(kept.lists, key, list, MOST_LISTS);
	return list;
};

/** The most pictures a slice drawn so far is of, which are kept however many. */
let picturesShown = 0;

const keepPicture = (key: string, picture: ImageBitmap) =>
	keep(kept.pictures, key, picture, Math.max(MOST_PICTURES, picturesShown), (one) => one.close());

const pictureOf = (pattern: TPatternSettings, { width, height }: TSliceSize) => {
	const key = keyOf(pattern, { width, height });
	const picture = kept.pictures.get(key);
	if (picture) {
		keepPicture(key, picture);
	}
	if (!picture && !kept.asked.has(key)) {
		kept.asked.add(key);
		void (async () => {
			try {
				for (const wide of [FIRST_WIDTH, widthFor(picturesShown)]) {
					const image = await pool.ask({
						kind: "whole",
						picture: {
							settings: { ...pattern, repeats: false },
							grid: DEFAULT_GRID,
							width,
							height,
						},
						width: wide,
					});
					keepPicture(key, image);
					for (const listener of kept.listeners) {
						listener();
					}
				}
			} finally {
				// Asked for again once it's been let go of.
				kept.asked.delete(key);
			}
		})();
	}
	return picture;
};

/** Where a picture is on a canvas: its corner, and how many pixels to one of its px. */
export interface ISlicePlace {
	x: number;
	y: number;
	scale: number;
}

let spare: CanvasRenderingContext2D | null = null;

/** A canvas to draw a piece's whole pattern on, at least as large as the one it's for, and empty so far. */
const spareFor = ({ width, height }: HTMLCanvasElement) => {
	spare ??= document.createElement("canvas").getContext("2d");
	if (spare) {
		spare.canvas.width = Math.max(spare.canvas.width, width);
		spare.canvas.height = Math.max(spare.canvas.height, height);
	}
	return spare;
};

const traceOutline = (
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

const drawPattern = (
	context: CanvasRenderingContext2D,
	{ color }: TSlicePiece,
	pattern: TPatternSettings,
	size: TSliceSize,
	{ x, y, scale }: ISlicePlace,
) => {
	if (isFlat(pattern)) {
		drawDisplayList(context, listOf(pattern, size), [scale, 0, 0, scale, x, y], {
			clipsToArtboard: true,
		});
		return;
	}
	const picture = pictureOf(pattern, size);
	context.setTransform(scale, 0, 0, scale, x, y);
	if (picture) {
		context.imageSmoothingQuality = "high";
		context.drawImage(picture, 0, 0, size.width, size.height);
	} else {
		context.fillStyle = color;
		context.fillRect(0, 0, size.width, size.height);
	}
};

/** Which of a canvas's pixels an outline reaches: the corner, and how many across and down. */
const pixelsOf = (outline: TVec[], { x, y, scale }: ISlicePlace, canvas: HTMLCanvasElement) => {
	const acrossOf = outline.map(([across]) => x + across * scale);
	const downOf = outline.map(([, down]) => y + down * scale);
	const left = Math.max(Math.floor(Math.min(...acrossOf)), 0);
	const top = Math.max(Math.floor(Math.min(...downOf)), 0);
	return {
		left,
		top,
		width: Math.min(Math.ceil(Math.max(...acrossOf)), canvas.width) - left,
		height: Math.min(Math.ceil(Math.max(...downOf)), canvas.height) - top,
	};
};

const drawPiece = (
	context: CanvasRenderingContext2D,
	piece: TSlicePiece,
	outline: TVec[],
	size: TSliceSize,
	place: ISlicePlace,
) => {
	if (outline.length < 3) {
		return;
	}
	const { pattern, color } = piece;
	if (!pattern) {
		traceOutline(context, outline, place);
		context.fillStyle = color;
		context.fill();
		return;
	}
	const { left, top, width, height } = pixelsOf(outline, place, context.canvas);
	const whole = width > 0 && height > 0 && spareFor(context.canvas);
	if (!whole) {
		return;
	}
	// The pattern is cut off once it's whole. Cut off as it's drawn, each color under another shows
	// through along the cut, as a hairline.
	whole.save();
	whole.beginPath();
	whole.rect(left, top, width, height);
	whole.clip();
	drawPattern(whole, piece, pattern, size, place);
	traceOutline(whole, outline, place);
	whole.globalCompositeOperation = "destination-in";
	whole.fill();
	whole.restore();
	context.setTransform(1, 0, 0, 1, 0, 0);
	context.drawImage(whole.canvas, left, top, width, height, left, top, width, height);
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
	picturesShown = Math.max(
		picturesShown,
		pieces.filter(({ pattern }) => pattern && !isFlat(pattern)).length,
	);
	context.save();
	context.setTransform(place.scale, 0, 0, place.scale, place.x, place.y);
	context.beginPath();
	context.rect(0, 0, width, height);
	context.clip();
	context.fillStyle = ground.color;
	context.fillRect(0, 0, width, height);
	for (const one of placed.pieces) {
		drawPiece(context, one.piece, drawnOutline(one, hasGap), slice, place);
	}
	context.restore();
};

/** Draws whoever asks for it again when a worker has made one of their pictures. */
export const useSlicePictures = () => {
	const [version, again] = useReducer((times: number) => times + 1, 0);
	useEffect(() => {
		kept.listeners.add(again);
		return () => {
			kept.listeners.delete(again);
		};
	}, []);
	return version;
};
