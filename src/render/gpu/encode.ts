import {
	type IDisplayList,
	type IDrawGroup,
	type IDrawItem,
	type IDrawLayer,
	MITER_LIMIT,
} from "#/doc/displayList";
import type { TResolvedPaint } from "#/doc/paint";
import type { TMarkOutline, TPath } from "#/doc/path";
import type { TBlend } from "#/doc/schema";
import { parseColor } from "#/lib/color";
import { IDENTITY, invert, isIdentity, multiply, scaleOf, type TMatrix } from "#/lib/math";

import { strokeOutline } from "./strokes";

/**
 * A display list as the graphics card draws it (`play.ts`): one run of numbers, and the steps that
 * say what of it to draw how. Everything is in the document's px, so the same steps draw it at any
 * place in the view. It touches no canvas, so a worker can make it.
 *
 * It's for pictures that play. What stands still, and everything exported, is drawn by
 * `drawCanvas.ts`; a list with something in it that only the canvas can draw gives null here.
 */

/** `minX`, `minY`, `maxX`, `maxY`. */
export type TBox = [number, number, number, number];

/** The colors of a gradient the card is told one by one, at most: one with more is a row of `ramps`. */
export const MOST_STOPS = 8;
/** How many places along it such a gradient is worked out at. */
export const RAMP_SIZE = 512;
/** How many gradients a frame has room for: every card can hold a picture as tall as that. */
const MOST_RAMPS = 2048;

export type TGpuPaint =
	| { kind: "solid"; color: TColor }
	| {
			kind: "linear" | "radial" | "conic";
			/** Its line; its middle and radius; or its middle and where it starts, in radians. */
			at: [number, number, number, number];
			/** From the document's px to the space it's laid out in. */
			inverse: TMatrix;
			offsets: number[];
			colors: TColor[];
			/** Which row of the frame's `ramps` it is, where it has too many colors to say. */
			ramp: number | null;
			isOpaque: boolean;
	  }
	| { kind: "grain"; paint: Extract<TResolvedPaint, { kind: "grain" }>; inverse: TMatrix };

/** Red, green, blue and how much of it there is, each from 0 to 1. */
export type TColor = [number, number, number, number];

/** A run of `count` places from the `from`th number. */
interface IRun {
	from: number;
	count: number;
	box: TBox;
}

export interface IClipRun extends IRun {
	/** The same for the same outline, so one that's already cut out isn't again. */
	id: number;
}

interface IPainted {
	paint: TGpuPaint;
	opacity: number;
	blend: TBlend;
}

export type TStep =
	/** What's drawn next shows inside all of these alone. */
	| { does: "clip"; clips: IClipRun[] }
	/** An outline to fill: its loops as one strip of triangles each (see `addLoop()`). */
	| ({ does: "fill"; isNonzero: boolean } & IRun & IPainted)
	/** Triangles, which may lie over each other, painted as one. */
	| ({ does: "mesh" } & IRun & IPainted)
	/** Fine lines: places in a row, each with what's drawn on the way to it (`TOUCH`). */
	/** With `isOne` where they lie over each other they're as one: a line drawn twice is no bolder. */
	| ({ does: "lines"; width: number; isOne?: boolean } & IRun & IPainted)
	/** Level lines: two ends across and how far down, `width` thick. */
	| ({ does: "rows"; width: number } & IRun & IPainted)
	/** Marks alike, each by its middle. */
	| ({ does: "marks"; mark: IMark } & IRun & IPainted)
	/** What's drawn until it's closed is drawn by itself first. `isSoft`: marks alone, smooth by themselves. */
	| { does: "open"; isSoft: boolean }
	| {
			does: "close";
			opacity: number;
			blend: TBlend;
			glow: { color: TColor | null; radius: number; strength: number } | null;
			/** Blurred itself, by this radius. */
			blur: number;
			box: TBox;
			/** What it's put down inside of. */
			clips: IClipRun[];
	  };

export interface IMark {
	outline: TMarkOutline;
	size: number;
	height: number;
	/** How it's turned and stretched. */
	turn: [number, number, number, number];
}

export interface IGpuFrame {
	width: number;
	height: number;
	numbers: Float32Array;
	steps: TStep[];
	/** The gradients of many colors, a row of `RAMP_SIZE` places each: red, green, blue and how much. */
	ramps: Uint8Array;
}

/** How far a curve's straight pieces may lie from it, in the canvas's pixels. */
const TOLERANCE = 0.12;

/** Lines finer than this, in the canvas's pixels, are worked out for each pixel (`lines`). */
const FINE_LINE = 3;

/**
 * What's said of each place of fine lines, added up: a line runs to it from the place before it, or
 * only comes from there (a loop's first place, whose line is drawn at its end), or it's rounded
 * off, being where a line begins or ends.
 */
export const TOUCH = { line: 1, comesFrom: 2, isRound: 4 };

/**
 * In how many straight pieces each curve of a frame was drawn. Handed on to the next frame, its
 * curves are cut the same, so the two have as many places and those between them can be worked out
 * (`glide.ts`).
 */
export interface IBends {
	pieces: number[];
	at: number;
	isKnown: boolean;
}

export const newBends = (): IBends => ({ pieces: [], at: 0, isKnown: false });

/** The ones of the frame that's being encoded, if it's one of a row. */
let bendsNow: IBends | null = null;

/** How many pieces to cut a curve in: as the frame before did, else `count` and some to spare. */
const piecesFor = (count: number) => {
	if (!bendsNow) {
		return count;
	}
	const at = bendsNow.at++;
	if (!bendsNow.isKnown) {
		bendsNow.pieces[at] = count > 1 ? Math.ceil(count * 1.2) : 1;
	}
	return bendsNow.pieces[at] ?? count;
};

/** Thrown inside `encodeFrame()` alone, by what only the canvas can draw. */
class NotForTheCard extends Error {}

/** The rows of `ramps` made so far, by the stops they're of. */
const ramps = { rows: new Map<object, number>(), all: new Uint8Array(RAMP_SIZE * 4 * 16) };

/** The row that holds a gradient, worked out from one stop to the next: a frame can have hundreds. */
const rampOf = (key: object, offsets: number[], stops: TColor[]): number => {
	const known = ramps.rows.get(key);
	if (known !== undefined) {
		return known;
	}
	const row = ramps.rows.size;
	if (row >= MOST_RAMPS) {
		throw new NotForTheCard("gradients");
	}
	ramps.rows.set(key, row);
	const start = row * RAMP_SIZE * 4;
	if (start + RAMP_SIZE * 4 > ramps.all.length) {
		const larger = new Uint8Array(ramps.all.length * 2);
		larger.set(ramps.all);
		ramps.all = larger;
	}
	const { all } = ramps;
	const last = offsets.length - 1;
	let i = 0;
	for (let next = 0; next <= last + 1; next++) {
		const one = stops[Math.max(next - 1, 0)];
		const other = stops[Math.min(next, last)];
		const from = offsets[Math.max(next - 1, 0)];
		const to = next > last ? 1 : offsets[next];
		const gap = to - from;
		const [r, g, b, a] = one;
		const [dr, dg, db, da] = [other[0] - r, other[1] - g, other[2] - b, other[3] - a];
		const until = next > last ? RAMP_SIZE : Math.ceil(to * (RAMP_SIZE - 1));
		for (; i < until; i++) {
			const share = gap > 0 ? Math.max((i / (RAMP_SIZE - 1) - from) / gap, 0) : 0;
			const alpha = (a + da * share) * 255;
			const at = start + i * 4;
			all[at] = (r + dr * share) * alpha + 0.5;
			all[at + 1] = (g + dg * share) * alpha + 0.5;
			all[at + 2] = (b + db * share) * alpha + 0.5;
			all[at + 3] = alpha + 0.5;
		}
	}
	return row;
};

/** A run of numbers that grows as it's written. */
class Numbers {
	at = 0;
	all = new Float32Array(1 << 16);

	room(count: number) {
		if (this.at + count > this.all.length) {
			const larger = new Float32Array(Math.max(this.all.length * 2, this.at + count));
			larger.set(this.all.subarray(0, this.at));
			this.all = larger;
		}
	}
}

/** Used again for each frame, since each is a few hundred thousand numbers. */
const numbers = new Numbers();
let loop = new Float32Array(1 << 14);

const EMPTY_BOX = (): TBox => [
	Number.POSITIVE_INFINITY,
	Number.POSITIVE_INFINITY,
	Number.NEGATIVE_INFINITY,
	Number.NEGATIVE_INFINITY,
];

const grow = (box: TBox, by: TBox, margin = 0) => {
	box[0] = Math.min(box[0], by[0] - margin);
	box[1] = Math.min(box[1], by[1] - margin);
	box[2] = Math.max(box[2], by[2] + margin);
	box[3] = Math.max(box[3], by[3] + margin);
};

const colors = new Map<string, TColor>();

const colorOf = (text: string): TColor => {
	let color = colors.get(text);
	if (!color) {
		if (colors.size > 4096) {
			colors.clear();
		}
		const { r, g, b, a } = parseColor(text);
		color = [r / 255, g / 255, b / 255, a];
		colors.set(text, color);
	}
	return color;
};

const paintOf = (paint: TResolvedPaint, matrix: TMatrix): TGpuPaint => {
	if (paint.kind === "solid") {
		return { kind: "solid", color: colorOf(paint.color) };
	}
	const inverse = isIdentity(matrix) ? IDENTITY : invert(matrix);
	if (paint.kind === "grain") {
		return { kind: "grain", paint, inverse };
	}
	if (paint.kind === "specks" || paint.kind === "pixels") {
		throw new NotForTheCard(paint.kind);
	}
	const offsets = paint.stops.map(({ offset }) => Math.min(Math.max(offset, 0), 1));
	const stops = paint.stops.map(({ color }) => colorOf(color));
	const isLong = stops.length > MOST_STOPS;
	return {
		kind: paint.kind,
		at:
			paint.kind === "linear"
				? [paint.x1, paint.y1, paint.x2, paint.y2]
				: [paint.cx, paint.cy, paint.kind === "radial" ? paint.r : paint.angle, 0],
		inverse,
		offsets: isLong ? [] : offsets,
		colors: isLong ? [] : stops,
		ramp: isLong ? rampOf(paint.stops, offsets, stops) : null,
		isOpaque: stops.every(([, , , a]) => a >= 1),
	};
};

/**
 * Writes the `count` places in `loop` as a strip of triangles that zigzags from one side of the
 * loop to the other. A place inside the loop is in one more of them than not, whatever its shape,
 * so counting them tells what's inside without finding triangles that fit. Its ends are written
 * twice, which joins it to the loop before without anything showing between.
 */
const addLoop = (count: number) => {
	if (count < 3) {
		return;
	}
	numbers.room((count + 3) * 2);
	const { all } = numbers;
	let { at } = numbers;
	all[at++] = loop[0];
	all[at++] = loop[1];
	let low = 0;
	let high = count - 1;
	let last = 0;
	for (let i = 0; i < count; i++) {
		last = i % 2 === 0 ? low++ : high--;
		all[at++] = loop[last * 2];
		all[at++] = loop[last * 2 + 1];
	}
	all[at++] = loop[last * 2];
	all[at++] = loop[last * 2 + 1];
	if (count % 2 === 1) {
		// An even number of places in all, so the next loop's triangles turn the way they should.
		all[at++] = loop[last * 2];
		all[at++] = loop[last * 2 + 1];
	}
	numbers.at = at;
};

type TOnLoop = (count: number, isClosed: boolean) => void;

/** Walks a path's loops as straight lines, each left in `loop` for `onLoop`, in the document's px. */
const walkLoops = (path: TPath, matrix: TMatrix, scale: number, box: TBox, onLoop: TOnLoop) => {
	const [a, b, c, d, e, f] = matrix;
	let count = 0;
	let [x, y] = [0, 0];
	const place = (px: number, py: number) => {
		if (count * 2 + 2 > loop.length) {
			const larger = new Float32Array(loop.length * 2);
			larger.set(loop);
			loop = larger;
		}
		loop[count * 2] = px;
		loop[count * 2 + 1] = py;
		count += 1;
		box[0] = px < box[0] ? px : box[0];
		box[1] = py < box[1] ? py : box[1];
		box[2] = px > box[2] ? px : box[2];
		box[3] = py > box[3] ? py : box[3];
		x = px;
		y = py;
	};
	const end = (isClosed: boolean) => {
		if (count > 1) {
			onLoop(count, isClosed);
		}
		count = 0;
	};
	for (const segment of path) {
		switch (segment[0]) {
			case "M":
				end(false);
				place(a * segment[1] + c * segment[2] + e, b * segment[1] + d * segment[2] + f);
				break;
			case "L":
				place(a * segment[1] + c * segment[2] + e, b * segment[1] + d * segment[2] + f);
				break;
			case "C": {
				const x1 = a * segment[1] + c * segment[2] + e;
				const y1 = b * segment[1] + d * segment[2] + f;
				const x2 = a * segment[3] + c * segment[4] + e;
				const y2 = b * segment[3] + d * segment[4] + f;
				const x3 = a * segment[5] + c * segment[6] + e;
				const y3 = b * segment[5] + d * segment[6] + f;
				const [x0, y0] = [x, y];
				const bend = Math.max(
					Math.abs(x0 - 2 * x1 + x2) + Math.abs(y0 - 2 * y1 + y2),
					Math.abs(x1 - 2 * x2 + x3) + Math.abs(y1 - 2 * y2 + y3),
				);
				const pieces = piecesFor(
					Math.min(Math.ceil(Math.sqrt((0.75 * bend * scale) / TOLERANCE)), 64) || 1,
				);
				for (let i = 1; i < pieces; i++) {
					const t = i / pieces;
					const s = 1 - t;
					const [w0, w1, w2, w3] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
					place(w0 * x0 + w1 * x1 + w2 * x2 + w3 * x3, w0 * y0 + w1 * y1 + w2 * y2 + w3 * y3);
				}
				place(x3, y3);
				break;
			}
			case "Z": {
				const [startX, startY] = [loop[0], loop[1]];
				const had = count;
				end(true);
				if (had > 0) {
					// What follows without a move starts where the loop did.
					x = startX;
					y = startY;
				}
				break;
			}
			case "O": {
				end(false);
				const [, cx, cy, r] = segment;
				const pieces = piecesFor(
					Math.max(
						Math.ceil(Math.PI / Math.acos(1 - Math.min(TOLERANCE / (r * scale + 1e-6), 0.9))),
						8,
					),
				);
				for (let i = 0; i < pieces; i++) {
					const angle = (i / pieces) * Math.PI * 2;
					const [px, py] = [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
					place(a * px + c * py + e, b * px + d * py + f);
				}
				end(true);
				break;
			}
			default:
				throw new NotForTheCard("loop piece");
		}
	}
	end(false);
};

/** Puts the numbers of `length` at once, as a run's own start has to be a whole number of places in. */
const startRun = (width: number) => {
	numbers.at = Math.ceil(numbers.at / width) * width;
	return numbers.at;
};

const outlineRun = (path: TPath, matrix: TMatrix, scale: number): IRun => {
	const from = startRun(2);
	const box = EMPTY_BOX();
	walkLoops(path, matrix, scale, box, addLoop);
	return { from: from / 2, count: (numbers.at - from) / 2, box };
};

/** Marks' middles in the document's px. */
const marksRun = (spots: Float64Array, [a, b, c, d, e, f]: TMatrix, reach: number): IRun => {
	const from = startRun(2);
	numbers.room(spots.length);
	const { all } = numbers;
	const box = EMPTY_BOX();
	for (let i = 0; i < spots.length; i += 2) {
		const x = a * spots[i] + c * spots[i + 1] + e;
		const y = b * spots[i] + d * spots[i + 1] + f;
		all[from + i] = x;
		all[from + i + 1] = y;
		box[0] = Math.min(box[0], x);
		box[1] = Math.min(box[1], y);
		box[2] = Math.max(box[2], x);
		box[3] = Math.max(box[3], y);
	}
	numbers.at = from + spots.length;
	const reached = EMPTY_BOX();
	grow(reached, box, reach);
	return { from: from / 2, count: spots.length / 2, box: reached };
};

/** Writes the `count` places in `loop` as a fine line's. */
const addLine = (count: number, isClosed: boolean, hasRoundEnds: boolean) => {
	numbers.room((count + 3) * 3);
	const into = numbers.all;
	const put = (i: number, touch: number) => {
		into[numbers.at++] = loop[i * 2];
		into[numbers.at++] = loop[i * 2 + 1];
		into[numbers.at++] = touch;
	};
	if (isClosed) {
		// Each piece is told of the ones on either side: a loop's first is after its last.
		put(count - 1, 0);
		put(0, TOUCH.comesFrom);
		for (let i = 1; i < count; i++) {
			put(i, TOUCH.line);
		}
		put(0, TOUCH.line);
		put(1, TOUCH.comesFrom);
		return;
	}
	const end = hasRoundEnds ? TOUCH.isRound : 0;
	for (let i = 0; i < count; i++) {
		put(i, (i > 0 ? TOUCH.line : 0) + (i === 0 || i === count - 1 ? end : 0));
	}
};

/** Past this much of a turn (its cosine) two pieces make a corner, where one of a curve bends less. */
const CORNER = 0.9;

/** Whether the line of `count` places in `loop` turns sharply anywhere. */
const hasCorner = (count: number, isClosed: boolean) => {
	const at = (i: number) => (i % count) * 2;
	for (let i = 1; i < (isClosed ? count + 1 : count - 1); i++) {
		const [before, here, after] = [at(i - 1), at(i), at(i + 1)];
		const ax = loop[here] - loop[before];
		const ay = loop[here + 1] - loop[before + 1];
		const bx = loop[after] - loop[here];
		const by = loop[after + 1] - loop[here + 1];
		const along = ax * bx + ay * by;
		const far = (ax * ax + ay * ay) * (bx * bx + by * by);
		if (far > 0 && (along < 0 || along * along < CORNER * CORNER * far)) {
			return true;
		}
	}
	return false;
};

/** Whether the line in `loop` bends one way only and goes round once at most, so it can't cross itself. */
const goesRoundOnce = (count: number, isClosed: boolean) => {
	const at = (i: number) => (i % count) * 2;
	let way = 0;
	let turns = 0;
	let wasRight: boolean | null = null;
	for (let i = 1; i < (isClosed ? count + 1 : count); i++) {
		const [before, here, after] = [at(i - 1), at(i), at(i + 1)];
		const ax = loop[here] - loop[before];
		const ay = loop[here + 1] - loop[before + 1];
		if (ax !== 0) {
			turns += wasRight !== null && wasRight !== ax > 0 ? 1 : 0;
			wasRight = ax > 0;
		}
		if (isClosed || i < count - 1) {
			const turn = ax * (loop[after + 1] - loop[here + 1]) - ay * (loop[after] - loop[here]);
			if (turn * way < 0) {
				return false;
			}
			way = Math.abs(turn) > 1e-9 ? Math.sign(turn) : way;
		}
	}
	return turns <= (isClosed ? 2 : 1);
};

/** Writes the dashes of the `count` places in `loop`, each a fine line of its own. */
const addDashes = (
	count: number,
	isClosed: boolean,
	{ dash: [on, off], offset, hasRoundEnds }: IDashes & { hasRoundEnds: boolean },
) => {
	const end = hasRoundEnds ? TOUCH.isRound : 0;
	const put = (x: number, y: number, touch: number) => {
		numbers.room(3);
		numbers.all[numbers.at++] = x;
		numbers.all[numbers.at++] = y;
		numbers.all[numbers.at++] = touch;
	};
	const whole = on + off;
	const along = ((offset % whole) + whole) % whole;
	let isOn = along < on;
	let left = isOn ? on - along : whole - along;
	let [x, y] = [loop[0], loop[1]];
	if (isOn) {
		put(x, y, end);
	}
	for (let i = 1; i < (isClosed ? count + 1 : count); i++) {
		const next = (i % count) * 2;
		const [toX, toY] = [loop[next], loop[next + 1]];
		let far = Math.hypot(toX - x, toY - y);
		while (far > left) {
			const share = left / far;
			x += (toX - x) * share;
			y += (toY - y) * share;
			far -= left;
			put(x, y, (isOn ? TOUCH.line : 0) + end);
			isOn = !isOn;
			left = isOn ? on : off;
		}
		left -= far;
		[x, y] = [toX, toY];
		if (isOn) {
			put(x, y, TOUCH.line);
		}
	}
	if (isOn) {
		numbers.all[numbers.at - 1] += end;
	}
};

interface IDashes {
	dash: [number, number];
	offset: number;
}

interface ILineLook {
	hasRoundEnds: boolean;
	/** Corners come out rounded, or there's nothing to see of them. */
	hasCorners: boolean;
	/** What lies over itself would show, so nothing may. */
	isSeenThrough: boolean;
	dashes: IDashes | null;
}

/** Lines worked out per pixel, or null for ones that can't be: `ILineLook` says what matters. */
const linesRun = (
	path: TPath,
	matrix: TMatrix,
	scale: number,
	{ hasRoundEnds, hasCorners, isSeenThrough, dashes }: ILineLook,
): (IRun & { box: TBox }) | null => {
	const start = startRun(3);
	// A place that's nothing before the first and after the last, to be read as theirs.
	numbers.at += 3;
	const from = numbers.at;
	const box = EMPTY_BOX();
	let isFit = true;
	let lines = 0;
	walkLoops(path, matrix, scale, box, (count, closes) => {
		const isClosed = closes && count > 2;
		lines += 1;
		isFit &&=
			(hasCorners || !hasCorner(count, isClosed)) &&
			(!isSeenThrough || (lines === 1 && goesRoundOnce(count, isClosed)));
		if (!isFit) {
			return;
		}
		if (dashes) {
			addDashes(count, isClosed, { ...dashes, hasRoundEnds });
		} else {
			addLine(count, isClosed, hasRoundEnds);
		}
	});
	if (!isFit) {
		numbers.at = start;
		return null;
	}
	const count = (numbers.at - from) / 3;
	numbers.room(3);
	numbers.all.fill(0, start, from);
	numbers.all.fill(0, numbers.at, numbers.at + 3);
	numbers.at += 3;
	return { from: from / 3, count: Math.max(count - 1, 0), box };
};

const rowsRun = (
	rows: Float32Array,
	[a, , , d, e, f]: TMatrix,
	width: number,
	past: number,
): IRun => {
	const from = startRun(3);
	numbers.room(rows.length);
	const { all } = numbers;
	const box = EMPTY_BOX();
	for (let i = 0; i < rows.length; i += 3) {
		const one = a * Math.min(rows[i], rows[i + 1]) + e;
		const other = a * Math.max(rows[i], rows[i + 1]) + e;
		const y = d * rows[i + 2] + f;
		all[from + i] = Math.min(one, other) - past;
		all[from + i + 1] = Math.max(one, other) + past;
		all[from + i + 2] = y;
		grow(box, [all[from + i], y, all[from + i + 1], y], width / 2);
	}
	numbers.at = from + rows.length;
	return { from: from / 3, count: rows.length / 3, box };
};

/** How many outlines the card cuts out at once. */
const MOST_CLIPS = 4;

const fitting = (clips: IClipRun[]) => {
	if (clips.length > MOST_CLIPS) {
		throw new NotForTheCard("clips");
	}
	return clips;
};

/** Encodes a list to draw at `scale` canvas pixels to one of the document's; null if the card can't. */
export const encodeFrame = (
	list: IDisplayList,
	scale: number,
	bends: IBends | null = null,
): IGpuFrame | null => {
	bendsNow = bends;
	if (bends) {
		bends.at = 0;
	}
	numbers.at = 0;
	ramps.rows.clear();
	const steps: TStep[] = [];
	const clipRuns = new Map<TPath, Map<string, IClipRun>>();
	let clipsNow = "";

	const clipRunOf = (path: TPath, matrix: TMatrix) => {
		const key = isIdentity(matrix) ? "" : matrix.join();
		const known = clipRuns.get(path) ?? new Map<string, IClipRun>();
		clipRuns.set(path, known);
		let run = known.get(key);
		if (!run) {
			run = { ...outlineRun(path, matrix, scale), id: clipRuns.size * 1000 + known.size };
			known.set(key, run);
		}
		return run;
	};
	const clipTo = (clips: IClipRun[]) => {
		const key = clips.map(({ id }) => id).join();
		if (key !== clipsNow) {
			clipsNow = key;
			steps.push({ does: "clip", clips: fitting(clips) });
		}
	};
	const open = (isSoft: boolean) => {
		// Nothing is cut out of what's drawn on by itself.
		clipsNow = "";
		steps.push({ does: "open", isSoft });
	};
	const close = (step: Omit<Extract<TStep, { does: "close" }>, "does">) => {
		clipsNow = step.clips.map(({ id }) => id).join();
		steps.push({ does: "close", ...step, clips: fitting(step.clips) });
	};

	/** Draws an item's own steps and gives how far they reach. */
	const addItem = (
		{ path, matrix, fill, stroke, clip }: IDrawItem,
		{ opacity, blend }: { opacity: number; blend: TBlend },
		clips: IClipRun[],
	): TBox => {
		const box = EMPTY_BOX();
		clipTo(clip ? [...clips, clipRunOf(clip, matrix)] : clips);
		const [first] = path;
		if (!first) {
			return box;
		}
		const own = scaleOf(matrix);
		const isOne = path.length === 1;
		if (first[0] === "D") {
			const [, outline, size, spots, height = size] = first;
			if (!isOne || !fill || stroke) {
				throw new NotForTheCard("marks");
			}
			const reach = Math.max(size, height) * own;
			const run = marksRun(spots, matrix, reach);
			const [a, b, c, d] = matrix;
			steps.push({
				does: "marks",
				mark: { outline, size, height, turn: [a, b, c, d] },
				...run,
				paint: paintOf(fill.paint, matrix),
				opacity,
				blend,
			});
			grow(box, run.box);
			return box;
		}
		if (first[0] === "R") {
			const isLevel = Math.abs(matrix[1]) < 1e-9 && Math.abs(matrix[2]) < 1e-9;
			if (!isOne || fill || !stroke || !isLevel || stroke.dash || stroke.cap === "round") {
				throw new NotForTheCard("rows");
			}
			const width = stroke.width * Math.abs(matrix[3]);
			const past = stroke.cap === "square" ? (stroke.width / 2) * Math.abs(matrix[0]) : 0;
			const run = rowsRun(first[1], matrix, width, past);
			steps.push({
				does: "rows",
				width,
				...run,
				paint: paintOf(stroke.paint, matrix),
				opacity,
				blend,
			});
			grow(box, run.box);
			return box;
		}
		if (fill) {
			const run = outlineRun(path, matrix, scale);
			if (run.count > 0) {
				steps.push({
					does: "fill",
					isNonzero: !!fill.isNonzero,
					...run,
					paint: paintOf(fill.paint, matrix),
					opacity,
					blend,
				});
				grow(box, run.box);
			}
		}
		if (stroke && stroke.width > 0) {
			const isEven = Math.abs(Math.hypot(matrix[0], matrix[1]) - own) < own * 0.01;
			if (!isEven) {
				throw new NotForTheCard("stretched line");
			}
			const isWhole = opacity >= 1 && blend === "normal";
			const paint = paintOf(stroke.paint, matrix);
			// Where it's seen through, what lies over itself would show twice.
			const isSolid =
				paint.kind === "solid" ? paint.color[3] >= 1 : paint.kind !== "grain" && paint.isOpaque;
			const isFine = stroke.width * own * scale < FINE_LINE;
			if (stroke.cap !== "square") {
				const look = {
					hasRoundEnds: stroke.cap !== "butt",
					hasCorners: isFine || stroke.join === "round",
					dashes:
						stroke.dash && stroke.dash[0] + stroke.dash[1] > 0.01
							? {
									dash: [stroke.dash[0] * own, stroke.dash[1] * own] as [number, number],
									offset: stroke.dashOffset * own,
								}
							: null,
				};
				const width = stroke.width * own;
				const isSeenThrough = !isWhole || !isSolid;
				const run = linesRun(path, matrix, scale, { ...look, isSeenThrough });
				if (run) {
					if (run.count > 0) {
						steps.push({ does: "lines", width, ...run, paint, opacity, blend });
						grow(box, run.box, width);
					}
					return box;
				}
				// Lines over each other in one see-through color: drawn whole by themselves, then faded.
				const alpha = paint.kind === "solid" ? paint.color[3] : isSolid ? 1 : 0;
				const whole =
					alpha > 0 && blend !== "overlay"
						? linesRun(path, matrix, scale, { ...look, isSeenThrough: false })
						: null;
				if (whole && whole.count > 0) {
					const within = clip ? [...clips, clipRunOf(clip, matrix)] : clips;
					grow(box, whole.box, width);
					open(true);
					steps.push({
						does: "lines",
						width,
						isOne: true,
						...whole,
						paint:
							paint.kind === "solid"
								? { ...paint, color: [paint.color[0], paint.color[1], paint.color[2], 1] }
								: paint,
						opacity: 1,
						blend: "normal",
					});
					close({
						opacity: opacity * alpha,
						blend,
						glow: null,
						blur: 0,
						box: [...box],
						clips: within,
					});
					return box;
				}
			}
			// A line finer than a pixel is a pixel wide and as much fainter.
			const width = Math.max(stroke.width * own, 1 / scale);
			const from = startRun(2);
			const reached = EMPTY_BOX();
			walkLoops(path, matrix, scale, reached, (count, isClosed) => {
				strokeOutline(
					{
						places: loop,
						count,
						isClosed,
						half: width / 2,
						cap: stroke.cap,
						join: stroke.join,
						miterLimit: MITER_LIMIT,
						dash: stroke.dash && [stroke.dash[0] * own, stroke.dash[1] * own],
						dashOffset: stroke.dashOffset * own,
						scale,
					},
					numbers,
				);
			});
			const count = (numbers.at - from) / 2;
			if (count > 0) {
				const margin = (width / 2) * (stroke.join === "miter" ? 3 : 1.5);
				const whole = EMPTY_BOX();
				grow(whole, reached, margin);
				steps.push({
					does: "mesh",
					from: from / 2,
					count,
					box: whole,
					paint,
					opacity: opacity * Math.min((stroke.width * own) / width, 1),
					blend,
				});
				grow(box, whole);
			}
		}
		return box;
	};

	const PLAIN = { opacity: 1, blend: "normal" } as const;

	const addGroup = (group: IDrawGroup, around: IClipRun[]): TBox => {
		const clips = [...around, ...(group.clips ?? []).map((path) => clipRunOf(path, IDENTITY))];
		const { items, glow, opacity, blend } = group;
		const box = EMPTY_BOX();
		const isAlone = items.length === 1 && !(items[0].fill && items[0].stroke);
		if (!glow && blend !== "overlay" && (isAlone || (opacity >= 1 && blend === "normal"))) {
			for (const item of items) {
				grow(box, addItem(item, { opacity, blend }, clips));
			}
			return box;
		}
		open(items.every(({ path: [first], clip }) => first?.[0] === "D" && !clip));
		for (const item of items) {
			grow(box, addItem(item, PLAIN, []));
		}
		close({
			opacity,
			blend,
			glow: glow && { ...glow, color: glow.color ? colorOf(glow.color) : null },
			blur: 0,
			box: [...box],
			clips,
		});
		const reached = EMPTY_BOX();
		grow(reached, box, glow ? glow.radius * 2 : 0);
		return reached;
	};

	const addRun = (groups: IDrawGroup[], depth: number, around: IClipRun[]): TBox => {
		const box = EMPTY_BOX();
		for (let at = 0; at < groups.length; ) {
			const layer: IDrawLayer | undefined = groups[at].layers?.[depth];
			if (!layer) {
				grow(box, addGroup(groups[at], around));
				at += 1;
				continue;
			}
			let end = at + 1;
			while (end < groups.length && groups[end].layers?.[depth]?.id === layer.id) {
				end += 1;
			}
			const together = groups.slice(at, end);
			at = end;
			if (layer.opacity <= 0) {
				continue;
			}
			if (layer.prints) {
				throw new NotForTheCard("prints");
			}
			open(false);
			const own = addRun(together, depth + 1, []);
			close({
				opacity: layer.opacity,
				blend: layer.blend,
				glow: null,
				blur: layer.blur ?? 0,
				box: own,
				clips: [...around, ...(layer.clips ?? []).map((path) => clipRunOf(path, IDENTITY))],
			});
			grow(box, own, (layer.blur ?? 0) * 2);
		}
		return box;
	};

	try {
		for (const item of list.backdrop) {
			addItem(item, PLAIN, []);
		}
		addRun(list.groups, 0, []);
	} catch (error) {
		if (error instanceof NotForTheCard) {
			return null;
		}
		throw error;
	}
	if (bends) {
		bends.isKnown = true;
	}
	return {
		width: list.width,
		height: list.height,
		numbers: numbers.all.slice(0, numbers.at),
		steps,
		ramps: ramps.all.slice(0, ramps.rows.size * RAMP_SIZE * 4),
	};
};

/** The view a frame is drawn by, as the card's own corner to corner. */
export const viewOf = (view: TMatrix, width: number, height: number): TMatrix =>
	multiply([2 / width, 0, 0, -2 / height, -1, 1], view);
