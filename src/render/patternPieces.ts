import { buildDisplayList, type IDisplayList } from "#/doc/displayList";
import { patternKindOf } from "#/doc/patterns";
import { type IPicturePart, type IPixels, readPicture, WHOLE_PICTURE } from "#/doc/pictureParts";
import { docOfPicture, type IPatternPicture } from "#/editor/patternLink";

import { drawDisplayList, spareCanvas } from "./drawCanvas";

/**
 * Small pictures of the pattern in hand for its settings: a piece of it, as large as it can be
 * told by. What's drawn is always the pattern as it's drawn large, so it's as full here as there;
 * which part of it is read off the pixels.
 */

interface ISize {
	width: number;
	height: number;
}

/** A piece of a picture, `width` × `height` pixels large. */
export interface IPieceWork extends ISize {
	kind: "piece";
	picture: IPatternPicture;
	/** Which part to show; found, and given back, where there's none yet. */
	part: IPicturePart | null;
}

export interface IPiece {
	image: ImageBitmap;
	part: IPicturePart;
	/** How long the pattern took to make and to look through, in ms. */
	took: number;
}

const listOf = (picture: IPatternPicture) => buildDisplayList(docOfPicture(picture), 0);

/** A part of a picture on a canvas of its own. */
const drawPart = (list: IDisplayList, part: IPicturePart, { width, height }: ISize) => {
	const canvas = spareCanvas();
	canvas.width = Math.max(Math.round(width), 1);
	canvas.height = Math.max(Math.round(height), 1);
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	if (!ctx) {
		throw new Error("There's no canvas to draw on.");
	}
	const scaleX = canvas.width / (part.width * list.width);
	const scaleY = canvas.height / (part.height * list.height);
	drawDisplayList(
		ctx,
		list,
		[scaleX, 0, 0, scaleY, -part.x * list.width * scaleX, -part.y * list.height * scaleY],
		{ clipsToArtboard: true },
	);
	return { canvas, ctx };
};

const pixelsOf = (list: IDisplayList, part: IPicturePart, size: ISize): IPixels => {
	const { canvas, ctx } = drawPart(list, part, size);
	const { width, height } = canvas;
	return { data: ctx.getImageData(0, 0, width, height).data, width, height };
};

/** How wide a picture is drawn to be read. */
const READ_WIDTH = 360;

const readWhole = (list: IDisplayList) => {
	const height = (READ_WIDTH * list.height) / list.width;
	return readPicture(pixelsOf(list, WHOLE_PICTURE, { width: READ_WIDTH, height }));
};

/** How many times closer than the most of it that fits a part can be. */
const CLOSER = [1, 1.5, 2, 3, 4, 6];
/** How much of what's in a picture has to be left of it, small, for it to be told. */
const LEAST_KEPT = 0.62;

/** The most of a picture that has the shape of a piece. */
const mostOf = ({ width, height }: ISize, piece: ISize): ISize => {
	const wide = Math.min(width, (height * piece.width) / piece.height);
	return { width: wide / width, height: (wide * piece.height) / piece.width / height };
};

/** A tiling is the same everywhere, so a smaller sheet of it shows its cells, all its colors too. */
const isSheet = ({ settings }: IPatternPicture) => {
	const { family, uses } = patternKindOf(settings.kind);
	return family === "mesh" && uses.includes("size") && !uses.includes("count") && !settings.repeats;
};

const sheetOf = (picture: IPatternPicture, width: number, height: number): IPatternPicture => ({
	...picture,
	settings: { ...picture.settings, margin: 0, borders: [] },
	width: Math.max(Math.round(width), 16),
	height: Math.max(Math.round(height), 16),
});

/** How many cells high a piece of a tiling is: enough to know it by, few enough to see. */
const CELLS_HIGH = 5.5;

const pieceSheet = (picture: IPatternPicture, piece: ISize) => {
	if (!isSheet(picture)) {
		return picture;
	}
	const aspect = piece.width / piece.height;
	const high = Math.min(picture.settings.size * CELLS_HIGH, picture.height, picture.width / aspect);
	return sheetOf(picture, high * aspect, high);
};

/** How many pixels of a piece there are to one of the screen's, where it's small. */
const PIECE_FINER = 2;

/**
 * The part to show of a picture: as much of it as can still be told so small, and closer where
 * that's all but bare, at its fullest.
 */
const partFor = (list: IDisplayList, piece: ISize): IPicturePart => {
	const read = readWhole(list);
	const most = mostOf(list, piece);
	let best = { seen: -1, part: WHOLE_PICTURE };
	for (const closer of CLOSER) {
		const window = { width: most.width / closer, height: most.height / closer };
		const kept = read.keptWhenSmaller((window.width * READ_WIDTH * PIECE_FINER) / piece.width);
		const { part, score } = read.partLike(window, true);
		const seen = Math.min(kept / LEAST_KEPT, 1) * score;
		if (seen > best.seen * 1.05) {
			best = { seen, part };
		}
	}
	return best.part;
};

export const makePiece = async (work: IPieceWork): Promise<IPiece> => {
	const began = performance.now();
	const list = listOf(pieceSheet(work.picture, work));
	const part = work.part ?? partFor(list, work);
	const image = await createImageBitmap(drawPart(list, part, work).canvas);
	return { image, part, took: performance.now() - began };
};
