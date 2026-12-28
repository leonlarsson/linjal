import { buildDisplayList } from "#/doc/display/buildDisplayList";
import type { IDisplayList } from "#/doc/display/drawList";
import { sceneOf } from "#/doc/display/scene";
import { newDocOf } from "#/doc/makers";
import { makePattern } from "#/doc/patterns/makePattern";
import type { TPattern } from "#/doc/patterns/patternSchema";
import type { TDoc } from "#/doc/schema";
import { applyMatrix, boundsOf, type IBounds, type TMatrix, type TVec } from "#/lib/math";

import type { IRect } from "../canvas/context";
import { drawDisplayList } from "../canvas/drawCanvas";
import { reachOfList } from "../canvas/layers";

/**
 * A picture of one frame of a pattern that moves, by itself on nothing: what a canvas that plays
 * a document puts where the pattern is (`patternPlayer.ts`), so that it neither makes nor draws
 * it. A worker makes them, and the page the first one.
 */

/** Where a picture's pixels lie on the pattern: a place `p` of it is at `p * scale + phase`. */
export interface IFramePlace {
	scale: number;
	/** How far into a pixel the page's corner is, so the picture's pixels are the canvas's. */
	phase: TVec;
	/** The part of it to draw, in those pixels, where the whole is more than can be seen. */
	within: IRect | null;
}

/** Exactly as it is; or all but, at a third the size or less. */
export type TPacking = "exact" | "small";

const EXACT = { type: "image/png" };
const SMALL = { type: "image/webp", quality: 0.92 };
/** What's inside a pattern's box mostly lets nothing through, and is packed ten times sooner so. */
const SMALL_SOLID = { type: "image/jpeg", quality: 0.92 };

export interface IFrameWork {
	kind: "frame";
	pattern: TPattern;
	place: IFramePlace;
	/** How it's packed too, to be kept for the next time round, if it is. */
	packing: TPacking | null;
}

export interface IPatternFrame<TImage = ImageBitmap> {
	image: TImage;
	/** Which part of the pattern the picture is of, where its settings make it, in the document's px. */
	area: IRect;
	/** The box around everything in the pattern: what its group turns and grows around. */
	bounds: IBounds;
}

/** A picture packed: whole, or its rim alone, with what's inside that apart. */
export interface IPackedFrame {
	/** In bytes, all of it. */
	size: number;
	whole: Blob;
	solid: { file: Blob; x: number; y: number } | null;
}

/** One a worker made, with the same picture packed small, to be kept for the next time round. */
export interface IMadeFrame extends IPatternFrame {
	file: IPackedFrame | null;
	/** How long it took to make and to draw, and then to pack, in ms. */
	took: number;
	packed: number;
}

/** The box around every point of every shape, each where it is on the page. */
export const boundsOfShapesIn = (made: Pick<TDoc, "shapes" | "groups">): IBounds =>
	boundsOf(
		sceneOf(newDocOf(made), 0).shapes.flatMap(({ shape, matrix }) =>
			shape.points.map((point) => applyMatrix(matrix, [point.x, point.y])),
		),
	);

/** What there is to draw of a pattern's shapes and groups alone, and the box around them. */
export const patternAlone = (
	made: Pick<TDoc, "shapes" | "groups">,
): { list: IDisplayList; bounds: IBounds } => {
	const doc = newDocOf(made);

	// Nothing behind it: the page's own background is there already.
	return { list: { ...buildDisplayList(doc, 0), backdrop: [] }, bounds: boundsOfShapesIn(made) };
};

const overlapOf = (one: IRect, other: IRect | null): IRect | null => {
	if (!other) {
		return one;
	}

	const x = Math.max(one.x, other.x);
	const y = Math.max(one.y, other.y);
	const width = Math.min(one.x + one.width, other.x + other.width) - x;
	const height = Math.min(one.y + one.height, other.y + other.height) - y;

	return width > 0 && height > 0 ? { x, y, width, height } : null;
};

/** Draws a pattern alone on a canvas as large as it reaches, from `canvasFor`. */
export const drawFrame = <TCanvas extends HTMLCanvasElement | OffscreenCanvas>(
	list: IDisplayList,
	{ scale, phase, within }: IFramePlace,
	canvasFor: (width: number, height: number) => TCanvas,
): { canvas: TCanvas; area: IRect } => {
	const view: TMatrix = [scale, 0, 0, scale, phase[0], phase[1]];
	const reach = reachOfList(list, view, false);
	// Nothing of it in view is a picture of one clear pixel.
	const rect = (reach && overlapOf(reach, within)) ?? { x: 0, y: 0, width: 1, height: 1 };
	const canvas = canvasFor(rect.width, rect.height);
	// Kept in the computer's memory and drawn there: it's handed over, packed or drawn from next.
	const ctx = canvas.getContext("2d", { willReadFrequently: true }) as
		| CanvasRenderingContext2D
		| undefined;

	if (!ctx) {
		throw new Error("A canvas couldn't be drawn on.");
	}

	drawDisplayList(ctx, list, [scale, 0, 0, scale, phase[0] - rect.x, phase[1] - rect.y], {
		clipsToArtboard: false,
	});

	return {
		canvas,
		area: {
			x: (rect.x - phase[0]) / scale,
			y: (rect.y - phase[1]) / scale,
			width: rect.width / scale,
			height: rect.height / scale,
		},
	};
};

/** A hair's breadth of a pixel, for sides that lie on one. */
const HAIR = 0.01;

/** The whole pixels inside a pattern's box, where nothing shows through any of them; else null. */
const solidPartOf = (canvas: OffscreenCanvas, area: IRect, scale: number, box: IBounds) => {
	const x = Math.max(Math.ceil((box.minX - area.x) * scale - HAIR), 0);
	const y = Math.max(Math.ceil((box.minY - area.y) * scale - HAIR), 0);
	const right = Math.min(Math.floor((box.maxX - area.x) * scale + HAIR), canvas.width);
	const bottom = Math.min(Math.floor((box.maxY - area.y) * scale + HAIR), canvas.height);
	const part: IRect = { x, y, width: right - x, height: bottom - y };

	if (part.width <= 0 || part.height <= 0) {
		return null;
	}

	const pixels = canvas.getContext("2d")?.getImageData(x, y, part.width, part.height).data;

	for (let at = 3; pixels && at < pixels.length; at += 4) {
		if (pixels[at] !== 255) {
			return null;
		}
	}

	return pixels ? part : null;
};

/** `width` × `height` pixels of a canvas from `x`, `y` on. */
const copyOf = (canvas: OffscreenCanvas, { x, y, width, height }: IRect) => {
	const copy = new OffscreenCanvas(width, height);
	const ctx = copy.getContext("2d", { willReadFrequently: true });
	ctx?.drawImage(canvas, -x, -y);

	return { copy, ctx };
};

const packSmall = async (
	canvas: OffscreenCanvas,
	area: IRect,
	scale: number,
	box: IBounds,
): Promise<IPackedFrame> => {
	const { width, height } = canvas;
	const part = solidPartOf(canvas, area, scale, box);

	if (!part) {
		const whole = await canvas.convertToBlob(SMALL);

		return { size: whole.size, whole, solid: null };
	}

	const solid = copyOf(canvas, part);
	const rim = copyOf(canvas, { x: 0, y: 0, width, height });
	rim.ctx?.clearRect(part.x, part.y, part.width, part.height);
	const [file, whole] = await Promise.all([
		solid.copy.convertToBlob(SMALL_SOLID),
		rim.copy.convertToBlob(EXACT),
	]);

	return { size: file.size + whole.size, whole, solid: { file, x: part.x, y: part.y } };
};

const packExactly = async (canvas: OffscreenCanvas): Promise<IPackedFrame> => {
	const whole = await canvas.convertToBlob(EXACT);

	return { size: whole.size, whole, solid: null };
};

/** Opens a packed picture, to be drawn. */
export const openFrame = async ({ whole, solid }: IPackedFrame): Promise<ImageBitmap> => {
	if (!solid) {
		return createImageBitmap(whole);
	}

	const [rim, middle] = await Promise.all([
		createImageBitmap(whole),
		createImageBitmap(solid.file),
	]);
	const canvas = new OffscreenCanvas(rim.width, rim.height);
	const ctx = canvas.getContext("2d");
	ctx?.drawImage(rim, 0, 0);
	ctx?.drawImage(middle, solid.x, solid.y);
	rim.close();
	middle.close();

	return canvas.transferToImageBitmap();
};

/**
 * A pattern made by itself, the sheet its finishes are on called the same every time: what they
 * laid over the frame before is found by that name, and most of it is the same in every frame.
 */
const madeAlone = (pattern: TPattern) => {
	const { shapes, groups } = makePattern(pattern);

	return {
		shapes: shapes.map((shape) => (shape.finish ? { ...shape, id: "finish" } : shape)),
		groups,
	};
};

/** Makes, draws and packs one: a worker's answer (`smallPictures.ts`). */
export const makeFrame = async ({ pattern, place, packing }: IFrameWork): Promise<IMadeFrame> => {
	const started = performance.now();
	const { list, bounds } = patternAlone(madeAlone(pattern));
	const { canvas, area } = drawFrame(
		list,
		place,
		(width, height) => new OffscreenCanvas(width, height),
	);
	// A canvas draws when it's first read from.
	canvas.getContext("2d")?.getImageData(0, 0, 1, 1);
	const took = performance.now() - started;
	let file: IPackedFrame | null = null;

	// Before the picture is handed over, which leaves the canvas empty.
	if (packing) {
		file = await (packing === "exact"
			? packExactly(canvas)
			: packSmall(canvas, area, place.scale, pattern.box));
	}

	const packed = performance.now() - started - took;

	return { image: canvas.transferToImageBitmap(), file, area, bounds, took, packed };
};
