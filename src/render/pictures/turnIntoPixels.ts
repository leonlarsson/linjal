import { docMoves } from "#/doc/animation/pose";
import { artworkBox } from "#/doc/artboard";
import { buildDisplayList } from "#/doc/display/buildDisplayList";
import type { IDisplayList } from "#/doc/display/drawList";
import { newId } from "#/doc/ids";
import {
	countColors,
	LOOKS_IN_PIXEL,
	mainColors,
	matcherOf,
	ownColorsOf,
	paintFromPicture,
} from "#/doc/pixels/fromPicture";
import { packedPaint } from "#/doc/pixels/paint";
import { MATERIALS } from "#/doc/pixels/ramps";
import {
	colorIdsOf,
	colorsOf,
	MOST_PIXELS_ACROSS,
	newPixels,
	type TPixels,
} from "#/doc/pixels/schema";
import { pixelShape } from "#/doc/pixels/shape";
import type { TDoc } from "#/doc/schema";
import type { TShape } from "#/doc/schema/shape";
import type { IBounds } from "#/lib/math";

import { spareCanvas } from "../canvas/context";
import { drawDisplayList } from "../canvas/drawCanvas";

/** Object → Turn into pixels: a drawing, or what's selected of it, drawn again as a pixel picture. */

export interface IPixelsFrom {
	/** What's drawn: these shapes on nothing, or null for all of it on its background. */
	shapeIds: string[] | null;
	/** How large a pixel is on the page, in px. */
	pixelSize: number;
	/** A palette's id, or null for the drawing's own colors. */
	paletteId: string | null;
	/** How many of its own colors. */
	colorCount: number;
	/** 0 to 1: how much of the grid of dots between two colors there is. */
	dither: number;
	/** How many pictures a second; null for a still one. */
	framesPerSecond: number | null;
}

/** The most frames that are made. */
export const MOST_FRAMES = 120;

export const frameCountOf = ({ framesPerSecond }: IPixelsFrom, doc: TDoc) =>
	framesPerSecond === null
		? 1
		: Math.min(Math.max(Math.round(doc.animation.duration * framesPerSecond), 1), MOST_FRAMES);

/** Whether any of it moves, so there are frames to make. */
export const movesAtAll = (doc: TDoc) => docMoves(doc);

const listAt = (doc: TDoc, shapeIds: ReadonlySet<string> | null, time: number): IDisplayList => {
	const list = buildDisplayList(doc, time);

	return shapeIds
		? {
				...list,
				backdrop: [],
				groups: list.groups.filter((group) => shapeIds.has(group.drawnWithId ?? group.shapeId)),
			}
		: list;
};

/** Where the picture goes: the artboard, or round what's selected, a whole number of pixels each way. */
const placeOf = (doc: TDoc, { shapeIds, pixelSize }: IPixelsFrom) => {
	const box: IBounds | null = shapeIds
		? artworkBox(doc, shapeIds)
		: { minX: 0, minY: 0, maxX: doc.width, maxY: doc.height };

	if (!box) {
		return null;
	}

	const size = Math.max(
		pixelSize,
		Math.ceil(Math.max(box.maxX - box.minX, box.maxY - box.minY) / (MOST_PIXELS_ACROSS - 1)),
	);
	// On the grid from the artboard's corner, so two made of one drawing line up.
	const [left, top] = [Math.floor(box.minX / size), Math.floor(box.minY / size)];

	return {
		size,
		left,
		top,
		width: Math.max(Math.ceil(box.maxX / size) - left, 1),
		height: Math.max(Math.ceil(box.maxY / size) - top, 1),
	};
};

const breath = () => new Promise<void>((resolve) => window.setTimeout(resolve));

/** Draws it at some moments; whoever makes many of them is let breathe between. */
const maker = (doc: TDoc, options: IPixelsFrom) => {
	const place = placeOf(doc, options);

	if (!place) {
		return null;
	}

	const { size, left, top, width, height } = place;
	const canvas = spareCanvas();
	canvas.width = width * LOOKS_IN_PIXEL;
	canvas.height = height * LOOKS_IN_PIXEL;
	const context = canvas.getContext("2d", { willReadFrequently: true });

	if (!context) {
		return null;
	}

	const ids = options.shapeIds && new Set(options.shapeIds);
	const scale = LOOKS_IN_PIXEL / size;
	const pictureAt = (time: number) => {
		context.setTransform(1, 0, 0, 1, 0, 0);
		context.clearRect(0, 0, canvas.width, canvas.height);
		drawDisplayList(
			context,
			listAt(doc, ids, time),
			[scale, 0, 0, scale, -left * LOOKS_IN_PIXEL, -top * LOOKS_IN_PIXEL],
			{ clipsToArtboard: ids === null },
		);

		return context.getImageData(0, 0, canvas.width, canvas.height).data;
	};
	/** Colors are picked from these, so a color that comes later in the loop is there too. */
	const pixelsFrom = (pictures: readonly Uint8ClampedArray[]) => {
		const empty: TPixels = { ...newPixels(width, height), lights: [], daylight: 1 };
		const pixels: TPixels = options.paletteId
			? { ...empty, paletteId: options.paletteId }
			: {
					...empty,
					colors: ownColorsOf(mainColors(countColors(pictures), options.colorCount), newId),
				};
		const from = options.paletteId ? 0 : MATERIALS.length;
		const until = options.paletteId ? MATERIALS.length : undefined;
		const matcher = matcherOf(colorsOf(pixels).slice(from, until).flat());
		const ids = colorIdsOf(pixels);
		const paintOf = (data: Uint8ClampedArray) =>
			packedPaint(
				paintFromPicture(data, { width, height }, matcher, { dither: options.dither, from }),
				ids,
			);

		return { pixels, paintOf };
	};
	const shapeOf = (pixels: TPixels): TShape =>
		pixelShape(pixels, {
			minX: left * size,
			minY: top * size,
			maxX: (left + width) * size,
			maxY: (top + height) * size,
		});

	return { pictureAt, pixelsFrom, shapeOf };
};

/** It as a still picture of one moment. */
export const pixelsAt = (doc: TDoc, options: IPixelsFrom, time: number): TShape | null => {
	const make = maker(doc, options);

	if (!make) {
		return null;
	}

	const picture = make.pictureAt(time);
	const { pixels, paintOf } = make.pixelsFrom([picture]);
	const [frame] = pixels.frames;
	const [layer] = pixels.layers;

	return make.shapeOf({
		...pixels,
		layers: [{ ...layer, kind: "paint", sheets: [{ frameId: frame.id, paint: paintOf(picture) }] }],
	});
};

/** How many of a loop's moments the colors are picked from. */
const MOMENTS_FOR_COLORS = 8;

/** It as a picture with a frame for each moment of the loop, or a still one where that's asked. */
export const pixelsThrough = async (
	doc: TDoc,
	options: IPixelsFrom,
	time: number,
	onFrame: (done: number, all: number) => boolean,
): Promise<TShape | null> => {
	const count = frameCountOf(options, doc);

	if (count === 1) {
		return pixelsAt(doc, options, time);
	}

	const make = maker(doc, options);

	if (!make) {
		return null;
	}

	const seconds = doc.animation.duration / count;
	const moments = Math.min(MOMENTS_FOR_COLORS, count);
	const pictures: Uint8ClampedArray[] = [];

	for (let i = 0; i < moments; i++) {
		pictures.push(make.pictureAt((doc.animation.duration * i) / moments));
		await breath();
	}

	const { pixels, paintOf } = make.pixelsFrom(pictures);
	const frames = Array.from({ length: count }, () => ({ id: newId(), seconds }));
	const sheets: { frameId: string; paint: ReturnType<typeof paintOf> }[] = [];
	let last = "";

	for (const [i, { id }] of frames.entries()) {
		const paint = paintOf(make.pictureAt(i * seconds));
		// One that's as the last was is held, not kept twice.
		const look = JSON.stringify(paint);

		if (look !== last) {
			sheets.push({ frameId: id, paint });
			last = look;
		}

		if (!onFrame(i + 1, count)) {
			return null;
		}

		await breath();
	}

	const [layer] = pixels.layers;

	return make.shapeOf({ ...pixels, frames, layers: [{ ...layer, kind: "paint", sheets }] });
};
