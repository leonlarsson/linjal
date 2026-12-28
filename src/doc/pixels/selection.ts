import type { IDrawnPixels } from "./draw";
import { type IPaint, type IPixelBox, newPaint } from "./paint";
import type { TOwnColor } from "./schema";

/**
 * Part of a picture, taken by its pixels: which ones (a mask), and what's painted on them (a piece),
 * which can be moved, turned and put down in any picture.
 */

export interface IMask {
	width: number;
	height: number;
	/** 1 for each pixel that's in it. */
	at: Uint8Array;
	/** The box round those; what's outside it isn't looked at. */
	box: IPixelBox;
}

type TSpot = readonly [x: number, y: number];

/** A mask from what each pixel says; null when none is in it. */
const maskOf = (
	width: number,
	height: number,
	at: Uint8Array,
	{ left, top, right, bottom }: IPixelBox = { left: 0, top: 0, right: width, bottom: height },
): IMask | null => {
	const box = { left: width, top: height, right: 0, bottom: 0 };

	for (let y = Math.max(top, 0); y < Math.min(bottom, height); y++) {
		for (let x = Math.max(left, 0); x < Math.min(right, width); x++) {
			if (at[y * width + x]) {
				box.left = Math.min(box.left, x);
				box.right = Math.max(box.right, x + 1);
				box.top = Math.min(box.top, y);
				box.bottom = y + 1;
			}
		}
	}

	return box.right > box.left ? { width, height, at, box } : null;
};

export const isInMask = ({ width, box, at }: IMask, x: number, y: number) =>
	x >= box.left && x < box.right && y >= box.top && y < box.bottom && at[y * width + x] === 1;

/** The pixels something's painted on, of those in another mask when there is one. */
export const maskOfPainted = ({ width, height, of }: IPaint, within: IMask | null) => {
	const at = new Uint8Array(width * height);

	for (let i = 0; i < at.length; i++) {
		at[i] = of[i] >= 0 && (!within || within.at[i] === 1) ? 1 : 0;
	}

	return maskOf(width, height, at, within?.box);
};

/** Every pixel from one to another, both with it: a box, or the ellipse in it. */
export const maskBetween = (
	width: number,
	height: number,
	[ax, ay]: TSpot,
	[bx, by]: TSpot,
	isRound = false,
) => {
	const at = new Uint8Array(width * height);
	const box = {
		left: Math.min(ax, bx),
		top: Math.min(ay, by),
		right: Math.max(ax, bx) + 1,
		bottom: Math.max(ay, by) + 1,
	};
	const [halfWide, halfTall] = [(box.right - box.left) / 2, (box.bottom - box.top) / 2];

	for (let y = Math.max(box.top, 0); y < Math.min(box.bottom, height); y++) {
		for (let x = Math.max(box.left, 0); x < Math.min(box.right, width); x++) {
			const across = (x + 0.5 - box.left - halfWide) / halfWide;
			const down = (y + 0.5 - box.top - halfTall) / halfTall;
			at[y * width + x] = !isRound || across * across + down * down <= 1 ? 1 : 0;
		}
	}

	return maskOf(width, height, at, box);
};

/** Every pixel whose middle a line drawn round it holds, and those the line is on. */
export const maskInside = (width: number, height: number, line: readonly TSpot[]) => {
	const at = new Uint8Array(width * height);
	const put = (x: number, y: number) => {
		if (x >= 0 && y >= 0 && x < width && y < height) {
			at[y * width + x] = 1;
		}
	};

	for (let y = 0; y < height; y++) {
		const crossings: number[] = [];
		line.forEach(([ax, ay], i) => {
			const [bx, by] = line[(i + 1) % line.length];

			if (ay <= y !== by <= y) {
				crossings.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
			}
		});
		crossings.sort((a, b) => a - b);

		for (let i = 0; i + 1 < crossings.length; i += 2) {
			for (let x = Math.ceil(crossings[i]); x <= crossings[i + 1]; x++) {
				put(x, y);
			}
		}
	}

	line.forEach(([ax, ay], i) => {
		const [bx, by] = line[Math.min(i + 1, line.length - 1)];
		const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1);

		for (let k = 0; k <= steps; k++) {
			put(Math.round(ax + ((bx - ax) * k) / steps), Math.round(ay + ((by - ay) * k) / steps));
		}
	});

	return maskOf(width, height, at);
};

/** Every pixel that looks like the one pressed: those joined to it, or all there are. */
export const maskOfColor = (
	{ width, height, at: seen }: IDrawnPixels,
	[x, y]: TSpot,
	isAnywhere = false,
) => {
	if (x < 0 || y < 0 || x >= width || y >= height) {
		return null;
	}

	const at = new Uint8Array(width * height);
	const value = seen[y * width + x];

	if (isAnywhere) {
		for (let i = 0; i < at.length; i++) {
			at[i] = seen[i] === value ? 1 : 0;
		}

		return maskOf(width, height, at);
	}

	const waiting = [y * width + x];
	at[waiting[0]] = 1;
	const visit = (i: number) => {
		if (!at[i] && seen[i] === value) {
			at[i] = 1;
			waiting.push(i);
		}
	};

	for (let i = waiting.pop(); i !== undefined; i = waiting.pop()) {
		const across = i % width;

		if (across > 0) {
			visit(i - 1);
		}

		if (across < width - 1) {
			visit(i + 1);
		}

		if (i >= width) {
			visit(i - width);
		}

		if (i + width < at.length) {
			visit(i + width);
		}
	}

	return maskOf(width, height, at);
};

export type TMaskJoin = "alone" | "added" | "taken";

/** A mask with another added to it, or taken from it. */
export const joinedMasks = (one: IMask | null, other: IMask | null, how: TMaskJoin) => {
	if (how === "alone" || !one || !other) {
		return how === "taken" ? one : how === "alone" ? other : (one ?? other);
	}

	const at = one.at.slice();

	for (let y = other.box.top; y < other.box.bottom; y++) {
		for (let x = other.box.left; x < other.box.right; x++) {
			const i = y * one.width + x;

			if (other.at[i]) {
				at[i] = how === "added" ? 1 : 0;
			}
		}
	}

	return maskOf(one.width, one.height, at);
};

export const wholeMask = (width: number, height: number) =>
	maskBetween(width, height, [0, 0], [width - 1, height - 1]);

export const invertedMask = ({ width, height, at }: IMask) =>
	maskOf(
		width,
		height,
		at.map((is) => 1 - is),
	);

/** The sides round a mask, those in a row as one. */
export const sidesOfMask = (mask: IMask) => {
	const sides: [ax: number, ay: number, bx: number, by: number][] = [];
	const { left, top, right, bottom } = mask.box;
	/** Along each line between two rows (or columns): where one side is in it and the other isn't. */
	const along = (
		from: number,
		to: number,
		isSide: (k: number) => boolean,
		add: (start: number, end: number) => void,
	) => {
		let start: number | null = null;

		for (let k = from; k <= to; k++) {
			const is = k < to && isSide(k);

			if (is && start === null) {
				start = k;
			} else if (!is && start !== null) {
				add(start, k);
				start = null;
			}
		}
	};

	for (let y = top; y <= bottom; y++) {
		along(
			left,
			right,
			(x) => isInMask(mask, x, y) !== isInMask(mask, x, y - 1),
			(a, b) => sides.push([a, y, b, y]),
		);
	}

	for (let x = left; x <= right; x++) {
		along(
			top,
			bottom,
			(y) => isInMask(mask, x, y) !== isInMask(mask, x - 1, y),
			(a, b) => sides.push([x, a, x, b]),
		);
	}

	return sides;
};

/** What's painted on part of a picture, on its own. */
export interface IPiece {
	paint: IPaint;
	/** 1 for each of its pixels that was taken, painted or not. */
	taken: Uint8Array;
	/** What its paint's numbers are of, and the colors of one's own among them. */
	colorIds: readonly string[];
	colors: readonly TOwnColor[];
}

const CHANNELS = ["of", "shade", "nx", "ny", "isFixed"] as const;

const copyPixel = (to: IPaint, i: number, from: IPaint, j: number) => {
	for (const channel of CHANNELS) {
		to[channel][i] = from[channel][j];
	}
};

/** Takes what a mask holds, leaving the paint as it is. */
export const pieceOf = (
	paint: IPaint,
	{ box, at }: IMask,
	colorIds: readonly string[],
	colors: readonly TOwnColor[],
): IPiece => {
	const [width, height] = [box.right - box.left, box.bottom - box.top];
	const piece = newPaint(width, height);
	const taken = new Uint8Array(width * height);

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const i = (y + box.top) * paint.width + x + box.left;

			if (at[i]) {
				taken[y * width + x] = 1;
				copyPixel(piece, y * width + x, paint, i);
			}
		}
	}

	return { paint: piece, taken, colorIds, colors };
};

export const isEmptyPiece = ({ paint }: IPiece) => paint.of.every((of) => of < 0);

/** Wipes what a mask holds. */
export const wipe = (paint: IPaint, { box, at }: IMask) => {
	for (let y = box.top; y < box.bottom; y++) {
		for (let x = box.left; x < box.right; x++) {
			if (at[y * paint.width + x]) {
				paint.of[y * paint.width + x] = -1;
			}
		}
	}
};

const boxOfPiece = ({ paint: { width, height } }: IPiece, [left, top]: TSpot): IPixelBox => ({
	left,
	top,
	right: left + width,
	bottom: top + height,
});

/** Puts a piece down over what's there; through its empty pixels that still shows. Gives its box. */
export const putPiece = (
	paint: IPaint,
	piece: IPiece,
	[left, top]: TSpot,
	colorIds: readonly string[],
) => {
	const { width, height, of } = piece.paint;
	const places =
		piece.colorIds === colorIds ? null : piece.colorIds.map((id) => colorIds.indexOf(id));

	for (let y = Math.max(0, -top); y < Math.min(height, paint.height - top); y++) {
		for (let x = Math.max(0, -left); x < Math.min(width, paint.width - left); x++) {
			const j = y * width + x;

			if (of[j] >= 0) {
				const i = (y + top) * paint.width + x + left;
				copyPixel(paint, i, piece.paint, j);
				paint.of[i] = places ? Math.max(places[of[j]], 0) : of[j];
			}
		}
	}

	return boxOfPiece(piece, [left, top]);
};

/** The mask of a piece where it lies; null when it's all outside the picture. */
export const maskOfPiece = (width: number, height: number, piece: IPiece, [left, top]: TSpot) => {
	const at = new Uint8Array(width * height);
	const across = piece.paint.width;
	piece.taken.forEach((is, j) => {
		const x = (j % across) + left;
		const y = Math.floor(j / across) + top;

		if (is && x >= 0 && y >= 0 && x < width && y < height) {
			at[y * width + x] = 1;
		}
	});

	return maskOf(width, height, at, boxOfPiece(piece, [left, top]));
};

export type TPieceTurn = "flipped" | "upended" | "turned";

/** A piece flipped left to right, flipped top to bottom, or turned a quarter clockwise, its light with it. */
export const turnedPiece = (piece: IPiece, how: TPieceTurn): IPiece => {
	const { width, height } = piece.paint;
	const [across, down] = how === "turned" ? [height, width] : [width, height];
	const paint = newPaint(across, down);
	const taken = new Uint8Array(across * down);

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const j = y * width + x;
			const [u, v] =
				how === "flipped"
					? [width - 1 - x, y]
					: how === "upended"
						? [x, height - 1 - y]
						: [height - 1 - y, x];
			const i = v * across + u;
			copyPixel(paint, i, piece.paint, j);
			taken[i] = piece.taken[j];
			// Which way it faces turns too, so it's still lit from where the light is.
			const [nx, ny] = [piece.paint.nx[j], piece.paint.ny[j]];
			paint.nx[i] = how === "flipped" ? -nx : how === "turned" ? -ny : nx;
			paint.ny[i] = how === "upended" ? -ny : how === "turned" ? nx : ny;
		}
	}

	return { ...piece, paint, taken };
};
