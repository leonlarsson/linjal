import { buildDisplayList } from "#/doc/display/buildDisplayList";
import type { IDisplayList } from "#/doc/display/drawList";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import {
	areAllFilled,
	changedShareOf,
	edgesIn,
	type IPicturePart,
	type IPixels,
	isLaidAlike,
	isTold,
	looksLikeMore,
	readPicture,
	WHOLE_PICTURE,
} from "#/doc/patterns/pictureParts";
import { withOwnScaled } from "#/doc/patterns/settings/ownSettings";
import { isAngleOfColors } from "#/doc/patterns/settings/whyGreyed";
import { docOfPicture, type IPatternPicture } from "#/editor/patterns/patternLink";

import { spareCanvas } from "../canvas/context";
import { drawDisplayList } from "../canvas/drawCanvas";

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

/** How wide most of a picture's lines are, in its own px: the middle one of them all. */
const lineWidthOf = ({ groups }: IDisplayList) => {
	const widths = groups
		.flatMap(({ items }) => items)
		.flatMap(({ stroke, matrix }) =>
			stroke ? [stroke.width * Math.hypot(matrix[0], matrix[1])] : [],
		)
		.sort((one, other) => one - other);

	return widths.length === 0 ? null : widths[Math.floor(widths.length / 2)];
};

/** The same picture with its lines drawn this many times as wide, their dashes as much longer. */
const withLines = (list: IDisplayList, times: number): IDisplayList => ({
	...list,
	groups: list.groups.map((group) => ({
		...group,
		items: group.items.map((item) =>
			item.stroke
				? {
						...item,
						stroke: {
							...item.stroke,
							width: item.stroke.width * times,
							dash: item.stroke.dash && [item.stroke.dash[0] * times, item.stroke.dash[1] * times],
							dashOffset: item.stroke.dashOffset * times,
						},
					}
				: item,
		),
	})),
});

/** A line drawn thinner than this, in the screen's px, is fainter than its color. */
const LEAST_LINE = 1.1;
/** How many times as much of its lines has to be seen for them to be drawn heavier than they are. */
const WORTH_IT = 2;
/** How many times as much is worth drawing them heavier still. */
const CLEARLY_MORE = 1.2;
/** The most of a picture that lines drawn heavier than they are may cover. */
const MOST_COVERED = 0.7;

/**
 * Pictures side by side, or one, as they show the most where a part of them is drawn this small:
 * as they are, or where their lines would be too thin to see, with all of them heavier. They're
 * as many times heavier in each, so lines that are wider in one still are; and no heavier than
 * leaves most of every one as it was: lines so close that they run into one would hide it.
 */
const madeToBeSeen = (lists: IDisplayList[], parts: IPicturePart[], size: ISize) => {
	const middle = Math.floor(lists.length / 2);
	const width = lineWidthOf(lists[middle]);
	const drawnWidth = ((width ?? 0) * size.width) / (parts[middle].width * lists[middle].width);

	if (width === null || drawnWidth >= LEAST_LINE || drawnWidth === 0) {
		return lists;
	}

	const drawnOf = (all: IDisplayList[]) => all.map((list, i) => pixelsOf(list, parts[i], size));
	const seenIn = (drawn: IPixels[]) => drawn.reduce((sum, one) => sum + edgesIn(one), 0);
	const times = LEAST_LINE / drawnWidth;
	const asTheyAre = drawnOf(lists);
	const least = seenIn(asTheyAre) * WORTH_IT;
	let best = { lists, seen: least / WORTH_IT };

	for (const heavier of [Math.sqrt(times), times]) {
		const made = lists.map((list) => withLines(list, heavier));
		const drawn = drawnOf(made);
		const seen = seenIn(drawn);
		const isLeft = drawn.every((one, i) => changedShareOf(asTheyAre[i], one) <= MOST_COVERED);

		if (isLeft && seen >= least && seen >= best.seen * CLEARLY_MORE) {
			best = { lists: made, seen };
		}
	}

	return best.lists;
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
	const onScreen = { width: work.width / PIECE_FINER, height: work.height / PIECE_FINER };
	const [seen] = madeToBeSeen([list], [part], onScreen);
	const image = await createImageBitmap(drawPart(seen, part, work).canvas);

	return { image, part };
};

/** How many cells high a slice of a tiling is, where they're as large in all of them. */
const TRACK_CELLS = 3.2;

/**
 * The same amount of the pattern at each value, all as large, so what's more or larger looks it.
 * It's the very same place in all of them, but where cells or marks are more or larger along the
 * track: each then shows what's usual in it, or a place that happens to be bare would tell a lie.
 */
const partsAlong = (
	lists: IDisplayList[],
	slice: ISize,
	isOnePlace: boolean,
	closers = CLOSER,
): IPicturePart[] => {
	const middle = Math.floor(lists.length / 2);
	const reads = (isOnePlace ? [lists[middle]] : lists).map(readWhole);
	const most = mostOf(lists[0], slice);
	let best = { score: -1, parts: reads.map(() => WHOLE_PICTURE) };

	for (const closer of closers) {
		const window = { width: most.width / closer, height: most.height / closer };
		// The slices keep near one place, or how far down a picture each is would look like the
		// setting's own doing: bands from top to bottom would change color along it.
		const near = isOnePlace ? undefined : reads[middle].partLike(window, false).at;
		const tried = reads.map((read) => {
			const kept = read.keptWhenSmaller((window.width * READ_WIDTH) / slice.width);
			const { part, score } = read.partLike(window, isOnePlace, near);

			return { part, score: Math.min(kept / LEAST_KEPT, 1) * score };
		});
		const scores = tried.map((one) => one.score);
		// Told by the worst of them as much as by them all.
		const score = Math.min(...scores) + scores.reduce((sum, one) => sum + one, 0) / scores.length;

		if (score > best.score * 1.03) {
			best = { score, parts: tried.map((one) => one.part) };
		}
	}

	return isOnePlace ? lists.map(() => best.parts[0]) : best.parts;
};

/** How far two slices run into each other, in the screen's px: there's no edge between them to see. */
const MELT = 14;

/**
 * A tiling whose colors run across the picture has them run down its track instead: all of them are
 * in each slice then, and from end to end nothing changes but the setting.
 */
const withColorsDown = (picture: IPatternPicture): IPatternPicture => {
	const { settings } = picture;

	return settings.coloring === "gradient" && isAngleOfColors(settings)
		? { ...picture, settings: { ...settings, gradientShape: "linear", angle: 90 } }
		: picture;
};

const isAlikeButColors = (pictures: IPatternPicture[]) => {
	const [first, ...rest] = pictures.map(({ settings }) =>
		JSON.stringify({ ...settings, colors: [], lineColor: null }),
	);

	return rest.every((one) => one === first);
};

/** A picture so small that only where its large things lie is left of it. */
const tinyOf = (list: IDisplayList) => pixelsOf(list, WHOLE_PICTURE, { width: 24, height: 14 });

const drawTrack = ({ pictures, width, height, finer }: ITrackWork) => {
	const count = pictures.length;
	const apart = width / count;
	const slice = { width: apart + MELT, height };
	const middle = Math.floor(count / 2);
	const sizes = pictures.map(({ settings }) => settings.size);
	const [least, largest] = [Math.min(...sizes), Math.max(...sizes)];
	const isOneSize = least === largest;
	const isOneCount = pictures.every(
		({ settings }) => settings.count === pictures[0].settings.count,
	);
	// Each slice of a tiling is a small sheet of its own, all as high, for the largest.
	const high = largest * (isOneSize ? TRACK_CELLS : 1.1);
	const areSheets = pictures.every(isSheet);
	const isOneLayout = isAlikeButColors(pictures);
	const wide = isOneLayout ? width : slice.width;
	const lists = pictures.map((picture) =>
		listOf(
			areSheets
				? sheetOf(withColorsDown(picture), (high * wide) / height, high)
				: madeSmaller(picture),
		),
	);
	const isOnePlace = isOneSize && isOneCount;
	/** What the slices claim, if it's one thing: that it gets larger, or that there's more of it. */
	const claim = areSheets || isOneSize === isOneCount ? null : isOneSize ? "count" : "size";
	const canvas = spareCanvas();
	canvas.width = Math.round(width * finer);
	canvas.height = Math.round(height * finer);
	const ctx = canvas.getContext("2d");
	/** Draws the slices side by side, each into the one before, and says whether they show what they claim. */
	const drawSlices = (parts: IPicturePart[]) => {
		const slices = madeToBeSeen(lists, parts, slice).map((list, i) => {
			const size = { width: slice.width * finer, height: canvas.height };
			const drawn = drawPart(list, parts[i], size);
			const { width: across, height: down } = drawn.canvas;
			const { data } = drawn.ctx.getImageData(0, 0, across, down);

			if (i > 0) {
				const fade = drawn.ctx.createLinearGradient(0, 0, MELT * finer, 0);
				fade.addColorStop(0, "transparent");
				fade.addColorStop(1, "black");
				drawn.ctx.setTransform(1, 0, 0, 1, 0, 0);
				drawn.ctx.globalCompositeOperation = "destination-in";
				drawn.ctx.fillStyle = fade;
				drawn.ctx.fillRect(0, 0, across, down);
			}

			ctx?.drawImage(drawn.canvas, Math.round((i * apart - MELT / 2) * finer), 0);

			return { data, width: across, height: down };
		});

		return claim === null || looksLikeMore(slices, claim);
	};
	const seenAt = (place: IPicturePart) =>
		madeToBeSeen(
			lists,
			lists.map(() => place),
			slice,
		).map((list) => pixelsOf(list, place, slice));
	/**
	 * Where the values leave everything in its place, it's one piece of the pattern from end to end,
	 * each slice the next part of it, as long as there's something to see in all of them.
	 */
	const unbrokenParts = () => {
		if (!isOneLayout) {
			const tiny = areSheets ? [] : lists.map(tinyOf);

			if (areSheets || tiny.some((one, i) => i > 0 && !isLaidAlike(tiny[i - 1], one))) {
				return null;
			}
		}

		const whole = areSheets ? WHOLE_PICTURE : partsAlong(lists, { width, height }, true)[middle];
		const parts = lists.map((_, i) => ({
			...whole,
			x: whole.x + (whole.width * (i * apart - MELT / 2)) / width,
			width: (whole.width * slice.width) / width,
		}));
		const isFair =
			areSheets ||
			(areAllFilled(parts.map((part) => pixelsOf(lists[count - 1], part, slice))) &&
				(claim === null || looksLikeMore(seenAt(parts[middle]), claim)));

		return isFair ? parts : null;
	};
	const unbroken = unbrokenParts();
	const parts =
		unbroken ?? (areSheets ? lists.map(() => WHOLE_PICTURE) : partsAlong(lists, slice, isOnePlace));

	if (!isTold(seenAt(parts[middle]))) {
		return null;
	}

	if (unbroken) {
		drawSlices(unbroken);

		return canvas;
	}

	// As much of the picture as fits says it where a closer look doesn't; if neither does, nothing.
	const isShown = drawSlices(parts) || drawSlices(partsAlong(lists, slice, false, [1]));

	return isShown ? canvas : null;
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
