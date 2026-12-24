import { buildDisplayList, type IDisplayList } from "#/doc/displayList";
import { withOwnScaled } from "#/doc/patternOwnSettings";
import { patternKindOf } from "#/doc/patterns";
import { type IPictureLook, lookOfPixels } from "#/doc/pictureLook";
import { type IPicturePart, type IPixels, readPicture, WHOLE_PICTURE } from "#/doc/pictureParts";
import { docOfPicture, type IPatternPicture } from "#/editor/patternLink";
import { clamp } from "#/lib/math";

import { drawDisplayList, spareCanvas } from "./drawCanvas";

/**
 * Small pictures of the pattern in hand for its settings: a piece of it, as large as it can be
 * told by, and a slider's track that shows it at each value. What's drawn is always the pattern as
 * it's drawn large, so more of something is more here too; which part of it, and whether it can be
 * told from so little at all, is read off the pixels.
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
}

/** A slider's track: the pattern at a few values, from the least to the most, side by side. */
export interface ITrackWork extends ISize {
	kind: "track";
	pictures: IPatternPicture[];
	/** How many pixels there are to one of the screen's px, which the size is in. */
	finer: number;
}

export interface ITrack {
	/** Null where the values can't be told apart by it. */
	image: ImageBitmap | null;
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

const sheetFor = (picture: IPatternPicture, piece: ISize): IPatternPicture => {
	const aspect = piece.width / piece.height;
	const high = Math.min(picture.settings.size * CELLS_HIGH, picture.height, picture.width / aspect);
	return sheetOf(picture, high * aspect, high);
};

/** The longer side of the picture a piece is taken from, in px: what's drawn small needs no more. */
const LARGE_ENOUGH = 960;

/** The very same picture made smaller, everything in it with it: far sooner made, and drawn alike. */
const madeSmaller = (picture: IPatternPicture): IPatternPicture => {
	const by = Math.min(LARGE_ENOUGH / Math.max(picture.width, picture.height), 1);
	const { settings } = picture;
	return {
		...picture,
		width: picture.width * by,
		height: picture.height * by,
		settings: {
			...withOwnScaled(settings, by),
			size: settings.size * by,
			lineWidth: settings.lineWidth * by,
			margin: settings.margin * by,
			borders: settings.borders.map((border) => ({
				...border,
				width: border.width * by,
				offset: border.offset * by,
			})),
		},
	};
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
	const { picture } = work;
	const list = listOf(isSheet(picture) ? sheetFor(picture, work) : madeSmaller(picture));
	const part = work.part ?? partFor(list, work);
	const image = await createImageBitmap(drawPart(list, part, work).canvas);
	return { image, part };
};

/** How many cells high a tiling's track is while something else than its size is shown. */
const TRACK_CELLS = 3.2;

/** The same amount of the pattern at each value, all as large, so what's more or larger looks it. */
const partsAlong = (lists: IDisplayList[], slice: ISize): IPicturePart[] => {
	const reads = lists.map(readWhole);
	const most = mostOf(lists[0], slice);
	let best = { score: -1, parts: lists.map(() => WHOLE_PICTURE) };
	for (const closer of CLOSER) {
		const window = { width: most.width / closer, height: most.height / closer };
		const tried = reads.map((read) => {
			const kept = read.keptWhenSmaller((window.width * READ_WIDTH) / slice.width);
			const { part, score } = read.partLike(window, false);
			return { part, score: Math.min(kept / LEAST_KEPT, 1) * score };
		});
		const scores = tried.map((one) => one.score);
		// Told by the worst of them as much as by them all.
		const score = Math.min(...scores) + scores.reduce((sum, one) => sum + one, 0) / scores.length;
		if (score > best.score * 1.03) {
			best = { score, parts: tried.map((one) => one.part) };
		}
	}
	return best.parts;
};

/** How far a row of amounts goes from first to last, less what it goes the other way. */
const wayGone = (row: number[]) => {
	const whole = row[row.length - 1] - row[0];
	let against = 0;
	for (let one = 0; one < row.length; one++) {
		for (let later = one + 1; later < row.length; later++) {
			against += Math.max((row[one] - row[later]) * Math.sign(whole), 0);
		}
	}
	return Math.max(Math.abs(whole) - against, 0);
};

/** What there is to tell a value by, and how far it has to go along a track for that. */
const TOLD_BY: { of: (look: IPictureLook) => number; atLeast: number; isPlace?: boolean }[] = [
	{ of: ({ fine }) => Math.log(fine + 0.006), atLeast: 0.6 },
	{ of: ({ coarse }) => Math.log(coarse + 0.006), atLeast: 0.6 },
	{ of: ({ covered }) => covered, atLeast: 0.17 },
	{ of: ({ contrast }) => contrast, atLeast: 0.1 },
	// A tiling's track is one sheet, lighter at one end by its colors alone.
	{ of: ({ light }) => light, atLeast: 0.15, isPlace: true },
];

/** The least there is to see in the fullest of the slices, by its contrast. */
const LEAST_SEEN = 0.05;

/**
 * Whether someone who knows nothing of the setting sees which end is more: the slices go one way
 * by something, plainly, and there's something in them.
 */
export const isTold = (looks: IPictureLook[], isOneSheet: boolean) =>
	Math.max(...looks.map(({ contrast }) => contrast)) >= LEAST_SEEN &&
	TOLD_BY.some(
		({ of, atLeast, isPlace }) => !(isPlace && isOneSheet) && wayGone(looks.map(of)) >= atLeast,
	);

/** The space between two slices, in the screen's px. */
const GAP = 1;

const drawTrack = ({ pictures, width, height, finer }: ITrackWork) => {
	const count = pictures.length;
	const slice = { width: width / count, height };
	const isOneSheet = pictures.every(isSheet);
	const sizes = pictures.map(({ settings }) => settings.size);
	const [least, largest] = [Math.min(...sizes), Math.max(...sizes)];
	// As high as the largest cell and a little more, or a few cells where they're all one size.
	const high = least === largest ? largest * TRACK_CELLS : largest * 1.1;
	const wide = (high * width) / height;
	const lists = pictures.map((picture) =>
		listOf(isOneSheet ? sheetOf(picture, wide, high) : madeSmaller(picture)),
	);
	const parts = isOneSheet
		? lists.map((_, i) => ({ x: i / count, y: 0, width: 1 / count, height: 1 }))
		: partsAlong(lists, slice);
	const looks = lists.map((list, i) => {
		const small = pixelsOf(list, parts[i], slice);
		return lookOfPixels(small.data, small.width, small.height);
	});
	if (!isTold(looks, isOneSheet)) {
		return null;
	}
	const canvas = spareCanvas();
	canvas.width = Math.round(width * finer);
	canvas.height = Math.round(height * finer);
	const ctx = canvas.getContext("2d");
	lists.forEach((list, i) => {
		const from = Math.round((i * canvas.width) / count);
		const to = Math.round(((i + 1) * canvas.width) / count) - (i < count - 1 ? GAP * finer : 0);
		const size = { width: clamp(to - from, 1, canvas.width), height: canvas.height };
		ctx?.drawImage(drawPart(list, parts[i], size).canvas, from, 0);
	});
	return canvas;
};

export const makeTrack = async (work: ITrackWork): Promise<ITrack> => {
	try {
		const drawn = drawTrack(work);
		return { image: drawn && (await createImageBitmap(drawn)) };
	} catch {
		// A value the pattern can't be made at: the track is plain, and the page needn't try.
		return { image: null };
	}
};
