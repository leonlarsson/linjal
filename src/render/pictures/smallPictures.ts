import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { newDocOf } from "#/doc/makers";
import { makePattern } from "#/doc/patterns/makePattern";
import type { TPattern } from "#/doc/patterns/patternSchema";
import type { TOverprint, TPlate } from "#/doc/print/overprint";
import type { TSlice } from "#/doc/slice/slice";
import { docOfPicture, type IPatternPicture } from "#/editor/patterns/patternLink";

import { bitmapFrom } from "../canvas/context";
import { renderToCanvas } from "../canvas/drawCanvas";
import { type IPrintWindow, makePlate, makePrintWindow } from "../overprint/platePicture";
import { type IFrameWork, type IMadeFrame, makeFrame } from "../playing/patternFrame";
import { makeSliceWindow } from "../slice/sliceWindow";
import type { IPoolReply, IPoolRequest } from "../workers/workerPool";

import {
	type IPiece,
	type IPieceWork,
	type ITrack,
	type ITrackWork,
	makePiece,
	makeTrack,
} from "./patternPieces";
import { drawVariation, type IVariationPicture } from "./variationPicture";

/**
 * The small pictures of patterns that a pool of workers makes (`workerPool.ts`), whole: the
 * shapes and the drawing. Where there's no worker the page makes them by the same functions.
 */

/** One of the variations to choose from, and what it looks like. */
export interface IVariationWork {
	kind: "variation";
	picture: IPatternPicture;
	/** How wide to draw it, in pixels. */
	width: number;
}

/** A picture as a file, to be shown and shown again (the gallery's). */
export interface IFileWork {
	kind: "file";
	picture: IPatternPicture;
	width: number;
}

/** The pattern in hand, all of it, as the patterns' start page shows it. */
export interface IWholeWork {
	kind: "whole";
	picture: IPatternPicture;
	/** How wide to draw it, in pixels. */
	width: number;
	/** See-through where the pattern leaves its ground bare, for one that's laid on something. */
	isSeeThrough?: boolean;
}

/** The same in several widths, for not much more than one: what takes long is making its shapes. */
export interface IWidthsWork extends Omit<IWholeWork, "kind" | "width"> {
	kind: "widths";
	widths: number[];
}

/** A pattern by itself, as large as its box, which is at 0, 0 (a kind's picture). */
export interface ISwatchWork {
	kind: "swatch";
	options: TPattern;
	/** How many times finer than its box it's drawn. */
	scale: number;
}

/** One plate of an overprint: how much ink there is everywhere on it (`platePicture.ts`). */
export interface IPlateWork {
	kind: "plate";
	plate: TPlate;
	/** How wide to draw its sheet, in pixels. */
	width: number;
}

/** Part of an overprint, looked at from close by. */
export interface IPrintWindowWork {
	kind: "printWindow";
	print: TOverprint;
	window: IPrintWindow;
}

/** Part of a slice, looked at from close by. */
export interface ISliceWindowWork {
	kind: "sliceWindow";
	slice: TSlice;
	window: IPrintWindow;
}

/**
 * What a pool is asked to make: one of those, a frame of a pattern that plays (`patternFrame.ts`),
 * or a piece of the pattern in hand for its settings (`patternPieces.ts`).
 */
export type TPictureWork =
	| IVariationWork
	| IFileWork
	| IWholeWork
	| IWidthsWork
	| ISwatchWork
	| IPlateWork
	| IPrintWindowWork
	| ISliceWindowWork
	| IFrameWork
	| IPieceWork
	| ITrackWork;

export const makeVariation = ({ picture, width }: IVariationWork): Promise<IVariationPicture> =>
	drawVariation(picture, width);

/** Small to keep and quick to show; a browser that can't write it gives a PNG instead. */
const FILE = { type: "image/webp", quality: 0.9 };

export const makeFile = async ({ picture, width }: IFileWork): Promise<Blob> => {
	const list = buildDisplayList(docOfPicture(picture), 0);
	// In a worker the canvas is an OffscreenCanvas (`spareCanvas()`).
	const drawn = renderToCanvas(list, width / list.width);

	if ("convertToBlob" in drawn) {
		return (drawn as unknown as OffscreenCanvas).convertToBlob(FILE);
	}

	const blob = await new Promise<Blob | null>((resolve) => {
		drawn.toBlob(resolve, FILE.type, FILE.quality);
	});

	if (!blob) {
		throw new Error("The picture couldn't be written.");
	}

	return blob;
};

export const makeWidths = ({
	picture,
	widths,
	isSeeThrough = false,
}: Omit<IWidthsWork, "kind">): Promise<ImageBitmap[]> => {
	const doc = docOfPicture(picture);
	const list = buildDisplayList(
		isSeeThrough ? { ...doc, background: { ...doc.background, isTransparent: true } } : doc,
		0,
	);

	return Promise.all(widths.map((width) => bitmapFrom(renderToCanvas(list, width / list.width))));
};

export const makeWhole = async ({ width, ...work }: IWholeWork): Promise<ImageBitmap> => {
	const [image] = await makeWidths({ ...work, widths: [width] });

	return image;
};

export const makeSwatch = ({ options, scale }: ISwatchWork): Promise<ImageBitmap> => {
	const { maxX: width, maxY: height } = options.box;
	const list = buildDisplayList(newDocOf({ width, height, ...makePattern(options) }), 0);

	return bitmapFrom(renderToCanvas(list, scale));
};

type TMadePicture =
	| IVariationPicture
	| Blob
	| ImageBitmap
	| ImageBitmap[]
	| IMadeFrame
	| IPiece
	| ITrack;

/** Makes one, and says which parts of it are handed to the page instead of copied. */
const made = async (work: TPictureWork): Promise<[TMadePicture, Transferable[]]> => {
	switch (work.kind) {
		case "variation": {
			const variation = await makeVariation(work);

			return [variation, [variation.image]];
		}
		case "file":
			return [await makeFile(work), []];
		case "whole": {
			const image = await makeWhole(work);

			return [image, [image]];
		}
		case "widths": {
			const images = await makeWidths(work);

			return [images, images];
		}
		case "swatch": {
			const image = await makeSwatch(work);

			return [image, [image]];
		}
		case "plate": {
			const image = await makePlate(work.plate, work.width);

			return [image, [image]];
		}
		case "printWindow": {
			const image = await makePrintWindow(work.print, work.window);

			return [image, [image]];
		}
		case "sliceWindow": {
			const image = await makeSliceWindow(work.slice, work.window);

			return [image, [image]];
		}
		case "frame": {
			const frame = await makeFrame(work);

			return [frame, [frame.image]];
		}
		case "piece": {
			const piece = await makePiece(work);

			return [piece, [piece.image]];
		}
		case "track": {
			const track = await makeTrack(work);

			return [track, track.image ? [track.image] : []];
		}
	}
};

/** A worker's answer to its pool. */
export const answerPictureWork = async (
	{ id, work }: IPoolRequest<TPictureWork>,
	reply: (answer: IPoolReply<TMadePicture>, handedOver?: Transferable[]) => void,
) => {
	try {
		const [picture, handedOver] = await made(work);
		reply({ id, made: picture }, handedOver);
	} catch {
		reply({ id, made: null });
	}
};
