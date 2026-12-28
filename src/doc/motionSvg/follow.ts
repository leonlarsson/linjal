import { parseColor } from "#/lib/color";
import {
	applyMatrix,
	distance,
	IDENTITY,
	invert,
	multiply,
	round,
	scaleOf,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import {
	type IDisplayList,
	type IDrawGroup,
	type IDrawItem,
	type IDrawLayer,
} from "../display/drawList";
import { type TPath, withMarksDrawnOut, withRowsDrawnOut } from "../geometry/path";
import type { TResolvedPaint } from "../look/paint";
import { pictureNumber } from "../pixels/draw";
import { type TBlend } from "../schema/look";

import { withPlainGradients } from "./gradients";
import { tallnessOf } from "./pathWords";
import { cornersOf, FEWEST_STRIPES, isOneCell, STRAIGHT, WholeMove } from "./wholeMove";

/**
 * Follows everything a display list draws from one moment to the next, so that what's the same
 * thing in each of them is known to be: a shape's fill is one path that moves, not a new one for
 * every frame. What comes out is a list of tracks in the order they're drawn, each with its
 * numbers at every moment, ready for the fewest keyframes to be found that say the same.
 */

/** Rows wider than this are a path's, and there can be hundreds of megabytes of those. */
const MOST_PRECISE = 8;

export type TNumbers = Float32Array | Float64Array;

/**
 * Numbers a moment. The last are kept once, for as long as they stay the same. A long row is kept
 * in single precision, which is a ten thousandth of a pixel.
 */
export class Rows {
	readonly size: number;
	/** How many moments it says anything of. */
	count = 0;
	/** How many rows are kept: the last of them is every moment's after it. */
	stored = 0;
	private kept: TNumbers;

	constructor(size: number) {
		this.size = size;
		this.kept = this.room(size);
	}

	/** One more row: the numbers given, or as many of them as it takes from `start` on. */
	push(row: ArrayLike<number>, start = 0) {
		const { size } = this;

		if (this.stored > 0) {
			const last = (this.stored - 1) * size;
			let i = 0;
			const isLong = size > MOST_PRECISE;

			while (
				i < size &&
				(isLong ? Math.fround(row[start + i]) : row[start + i]) === this.kept[last + i]
			) {
				i++;
			}

			if (i === size) {
				this.count++;

				return;
			}

			this.makeRoom(this.count + 1);

			for (; this.stored < this.count; this.stored++) {
				this.kept.copyWithin(this.stored * size, last, last + size);
			}
		}

		const own = this.stored * size;

		for (let i = 0; i < size; i++) {
			this.kept[own + i] = row[start + i];
		}

		this.stored++;
		this.count++;
	}

	/** The last row for as many moments as that: nothing has been said of them. */
	holdTo(count: number) {
		this.count = Math.max(this.count, count);
	}

	row(at: number) {
		const start = Math.min(at, this.stored - 1) * this.size;

		return this.kept.subarray(start, start + this.size);
	}

	get isStill() {
		return this.stored < 2;
	}

	/** The rows that are kept, end to end. */
	get data() {
		return this.kept;
	}

	private room(count: number): TNumbers {
		return this.size > MOST_PRECISE ? new Float32Array(count) : new Float64Array(count);
	}

	private makeRoom(rows: number) {
		if (rows * this.size > this.kept.length) {
			const next = this.room(Math.ceil(rows * 1.5) * this.size);
			next.set(this.kept.subarray(0, this.stored * this.size));
			this.kept = next;
		}
	}
}

/** Whether two rows hold the same numbers. */
export const isSameRow = (one: ArrayLike<number>, other: ArrayLike<number>) => {
	for (let i = 0; i < one.length; i++) {
		if (one[i] !== other[i]) {
			return false;
		}
	}

	return one.length === other.length;
};

/** Rows worked out from others, one for each that's kept. */
export const eachRow = (
	rows: Rows,
	size: number,
	worked: (row: TNumbers, at: number) => ArrayLike<number>,
) => {
	const made = new Rows(size);

	for (let at = 0; at < rows.stored; at++) {
		made.push(worked(rows.row(at), at));
	}

	made.holdTo(rows.count);

	return made;
};

/**
 * What a path is made of, its numbers apart: its letters in order, "O" a circle, "D" marks alike.
 * Two moments of the same make can be drawn as one path whose points move.
 */
export interface IShot {
	make: string;
	row: TNumbers;
}

const SIZES: Record<string, number> = { M: 2, L: 2, C: 6, Z: 0, O: 3 };

const shotOf = (given: TPath): IShot => {
	const [mark] = given;
	// Characters and boxes are written out piece by piece: their makes don't say how they look.
	const isMake =
		mark?.[0] === "D" &&
		!mark[1].startsWith("char ") &&
		!(mark[1] === "square" && mark[4] !== undefined);

	if (given.length === 1 && mark[0] === "D" && isMake) {
		const row = new Float64Array(mark[3].length + 1);
		row[0] = mark[2];
		row.set(mark[3], 1);
		// A pill's make says how many times as tall as wide it is.
		const tall = mark[4] === undefined ? "" : String(round(mark[4] / mark[2], 4));

		return { make: `D${mark[1]}${tall}`, row };
	}

	// Marks among other pieces, or of several sizes, a piece at a time; level lines likewise.
	const path = withRowsDrawnOut(withMarksDrawnOut(given));
	const [first] = path;

	if (path.length > 0 && path.every((segment) => segment[0] === "O" && segment[3] === first[3])) {
		// Circles of one size are marks alike, whoever drew them.
		const row = new Float64Array(path.length * 2 + 1);
		row[0] = (first[3] as number) * 2;
		path.forEach((segment, i) => {
			row[i * 2 + 1] = segment[1] as number;
			row[i * 2 + 2] = segment[2] as number;
		});

		return { make: "Dcircle", row };
	}

	let size = 0;
	let make = "";

	for (const segment of path) {
		make += segment[0];
		size += SIZES[segment[0]] ?? 0;
	}

	const row = new Float64Array(size);
	let at = 0;

	for (const segment of path) {
		for (let i = 1; i < segment.length; i++) {
			row[at++] = segment[i] as number;
		}
	}

	return { make, row };
};

/** A stretch of moments a path keeps its make over, from the moment `from`. */
export interface IPathRun {
	from: number;
	make: string;
	rows: Rows;
}

/** A path at every moment since its first. Things drawn by the same path all along share one. */
export class PathTrack {
	readonly from: number;
	readonly runs: IPathRun[] = [];
	private last: IShot | null = null;
	private lastAt = -1;

	constructor(from: number) {
		this.from = from;
	}

	/** Whether it can take this moment: nothing else has given it another path for it. */
	private takes(shot: IShot, at: number) {
		return this.lastAt < at || this.last === shot || (this.last && isSameShot(this.last, shot));
	}

	/** Its path at a moment. Gives back the track that has it: another, where its sharers part. */
	put(shot: IShot, at: number): PathTrack {
		if (!this.takes(shot, at)) {
			return this.upTo(at).put(shot, at);
		}

		if (this.lastAt === at) {
			return this;
		}

		this.add(shot.make, shot.row, 0, shot.row.length, at);
		this.last = shot;

		return this;
	}

	/** One more moment, its numbers `size` of a longer row's from `start` on. */
	add(make: string, row: ArrayLike<number>, start: number, size: number, at: number) {
		const run = this.runs[this.runs.length - 1];
		// Moments it wasn't drawn at.
		run?.rows.holdTo(at - run.from);

		if (run && run.make === make && run.rows.size === size) {
			run.rows.push(row, start);
		} else {
			const rows = new Rows(size);
			rows.push(row, start);
			this.runs.push({ from: at, make, rows });
		}

		this.lastAt = at;
	}

	putPath(path: TPath, at: number) {
		this.put(shotOf(path), at);
	}

	private upTo(at: number) {
		const other = new PathTrack(this.from);

		for (const run of this.runs) {
			if (run.from < at) {
				const rows = new Rows(run.rows.size);

				for (let i = 0; i < Math.min(run.rows.count, at - run.from); i++) {
					rows.push(run.rows.row(i));
				}

				other.runs.push({ ...run, rows });
			}
		}

		return other;
	}

	/** Up to the last moment, for good. */
	end(moments: number) {
		const run = this.runs[this.runs.length - 1];
		run?.rows.holdTo(moments - run.from);
	}

	get now() {
		return this.last;
	}
}

const isSameShot = (one: IShot, other: IShot) => {
	if (one === other) {
		return true;
	}

	if (one.make !== other.make || one.row.length !== other.row.length) {
		return false;
	}

	for (let i = 0; i < one.row.length; i++) {
		if (one.row[i] !== other.row[i]) {
			return false;
		}
	}

	return true;
};

/** Which moments something is drawn at. */
export class Presence {
	private readonly turns: number[] = [];
	private lastAt = -1;

	/** It's drawn at this moment. */
	mark(at: number) {
		if (this.lastAt !== at - 1 || this.turns.length === 0) {
			if (this.turns.length > 0) {
				this.turns.push(this.lastAt + 1);
			}

			this.turns.push(at);
		}

		this.lastAt = at;
	}

	get last() {
		return this.lastAt;
	}

	/** The moments it comes and goes at, in turn, the first a coming. */
	turnsIn(moments: number) {
		return this.lastAt < moments - 1 ? [...this.turns, this.lastAt + 1] : this.turns;
	}

	/** Whether it's drawn at a moment. */
	asked(moments: number) {
		const turns = this.turnsIn(moments);
		const shown = new Uint8Array(moments);

		for (let i = 0; i < turns.length; i += 2) {
			shown.fill(1, turns[i], turns[i + 1] ?? moments);
		}

		return shown;
	}
}

/** Something drawn: an item of a shape, moment by moment. */
export interface ISlot {
	from: number;
	look: string;
	/** As it was first drawn, for what never changes: how its line ends, which rule fills it. */
	item: IDrawItem;
	shown: Presence;
	path: PathTrack;
	clip: PathTrack | null;
	matrix: Rows;
	fill: Rows | null;
	stroke: Rows | null;
	/** The stroke's width, its dash and gap, and how far along they start. */
	line: Rows | null;
}

/** A shape, or whatever else is drawn as one: faded, blended and glowing together. */
export interface IGroupTrack {
	from: number;
	key: string;
	shown: Presence;
	blend: TBlend;
	hasGlowColor: boolean;
	opacity: Rows;
	/** The glow's color, its radius and its strength. */
	glow: Rows | null;
	clips: PathTrack[];
	layerIds: string[];
	slots: ISlot[];
	/** What takes nearly all of its things along at once, as a turn of a tiling does. */
	whole: WholeMove;
	/** Where what goes with them is on the page, moment by moment: all of its things' `matrix`. */
	frame: Rows | null;
}

/** One of the times a picture is put down: where, and what each of its colors becomes. */
export interface IPrintTrack {
	matrix: Rows;
	/** For red, green and blue. */
	curves: Rows[];
}

/** A group that fades, blends, blurs, is cut off or is printed as one thing. */
export interface ILayerTrack {
	from: number;
	blend: TBlend;
	/** By moment; 1 where nothing said otherwise. */
	opacity: number[];
	blur: Rows;
	clips: PathTrack[];
	prints: IPrintTrack[];
}

/** A paint's numbers: a color's four, a gradient's places and then its stops, five each, or where specks lie. */
export const paintRow = (paint: TResolvedPaint): number[] => {
	const colorRow = (color: string) => {
		const { r, g, b, a } = parseColor(color);

		return [r, g, b, a];
	};

	switch (paint.kind) {
		case "solid":
			return colorRow(paint.color);
		case "grain":
		case "pixels":
			return [];
		case "specks":
			return [paint.x, paint.y];
		default: {
			const stops = [...paint.stops]
				.sort((a, b) => a.offset - b.offset)
				.flatMap(({ offset, color }) => [offset, ...colorRow(color)]);

			return paint.kind === "linear"
				? [paint.x1, paint.y1, paint.x2, paint.y2, ...stops]
				: paint.kind === "radial"
					? [paint.cx, paint.cy, paint.r, ...stops]
					: [paint.cx, paint.cy, paint.angle, paint.far, ...stops];
		}
	}
};

const paintLook = (paint: TResolvedPaint) =>
	paint.kind === "solid"
		? "s"
		: paint.kind === "grain"
			? JSON.stringify(paint)
			: paint.kind === "pixels"
				? JSON.stringify({ ...paint, picture: pictureNumber(paint.picture) })
				: paint.kind === "specks"
					? JSON.stringify({ ...paint, x: 0, y: 0 })
					: `${paint.kind}${paint.stops.length}`;

/** Whether an item has a hairline of its own color round it, which hides the gap to its neighbor. */
export const hasSeam = ({ fill, stroke }: IDrawItem) =>
	!!fill?.hasSeam && !stroke && fill.paint.kind === "solid" && parseColor(fill.paint.color).a === 1;

/** What of an item can't change along a track: two that differ here are two things. */
/** Whether it's rows of pixels: level lines, each right under the one before. */
export const hasRows = ({ path }: IDrawItem) => path[0]?.[0] === "R";

const lookOf = (item: IDrawItem) => {
	const { fill, stroke, clip } = item;
	const filled = fill
		? `${paintLook(fill.paint)}${fill.isNonzero ? "n" : ""}${hasSeam(item) ? "h" : ""}`
		: "";
	const lined = stroke
		? `${paintLook(stroke.paint)}${stroke.cap}${stroke.join}${stroke.dash ? "d" : ""}`
		: "";

	return `${filled}|${lined}${clip ? "|c" : ""}${hasRows(item) ? "|rows" : ""}`;
};

/**
 * Marks of several sizes in one path as a path to each size, which says of a mark no more than
 * where it is. Not where they'd show through each other.
 */
const sizeBySize = (item: IDrawItem): IDrawItem[] => {
	const { path, fill, stroke } = item;
	const isApart =
		path.length > 1 &&
		!stroke &&
		fill?.paint.kind === "solid" &&
		parseColor(fill.paint.color).a === 1 &&
		path.every(([letter]) => letter === "D");

	return isApart ? path.map((marks) => ({ ...item, path: [marks] })) : [item];
};

const lineRow = ({ width, dash, dashOffset }: NonNullable<IDrawItem["stroke"]>) => [
	width,
	dash?.[0] ?? 0,
	dash?.[1] ?? 0,
	dash ? dashOffset : 0,
];

/** The middle of the box round a path, and half its width and height. */
export const boxOfShot = ({ make, row }: IShot) => {
	let minX = Number.POSITIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;
	const include = (x: number, y: number, reach: number) => {
		minX = Math.min(minX, x - reach);
		minY = Math.min(minY, y - reach);
		maxX = Math.max(maxX, x + reach);
		maxY = Math.max(maxY, y + reach);
	};

	if (make.startsWith("D")) {
		const reach =
			(row[0] / (make === "Dsquare" ? Math.SQRT2 : 2)) * Math.max(tallnessOf(make) ?? 1, 1);

		for (let i = 1; i < row.length; i += 2) {
			include(row[i], row[i + 1], reach);
		}
	} else if (make.includes("O")) {
		let at = 0;

		for (const letter of make) {
			if (letter === "O") {
				include(row[at], row[at + 1], row[at + 2]);
			} else {
				for (let i = 0; i < SIZES[letter]; i += 2) {
					include(row[at + i], row[at + i + 1], 0);
				}
			}

			at += SIZES[letter];
		}
	} else {
		for (let i = 0; i < row.length; i += 2) {
			include(row[i], row[i + 1], 0);
		}
	}

	return { minX, minY, maxX, maxY };
};

const middleOf = (shot: IShot, [a, b, c, d, e, f]: TMatrix): TVec => {
	const { minX, minY, maxX, maxY } = boxOfShot(shot);

	if (minX > maxX) {
		return [0, 0];
	}

	const [x, y] = [(minX + maxX) / 2, (minY + maxY) / 2];

	return [a * x + c * y + e, b * x + d * y + f];
};

/** A path's points where they are on the page; none of what isn't lines and curves alone. */
const pointsOnPage = (shot: IShot | null, matrix: ArrayLike<number>) => {
	const [a, b, c, d, e, f] = Array.from(matrix);
	const points = new Float64Array(shot && !/[DO]/.test(shot.make) ? shot.row.length : 0);

	for (let i = 0; shot && i < points.length; i += 2) {
		const [x, y] = [shot.row[i], shot.row[i + 1]];
		points[i] = a * x + c * y + e;
		points[i + 1] = b * x + d * y + f;
	}

	return points;
};

/** Whether a group's things can be kept in one frame: plain ones, all in one place so far. */
const canGoTogether = ({ from, slots }: IGroupTrack, items: IDrawItem[]) => {
	const isPlain = (paint?: TResolvedPaint) => !paint || paint.kind === "solid";
	const [first] = slots;

	return (
		!!first &&
		items.length >= FEWEST_STRIPES &&
		items.every(
			({ fill, stroke, clip, path }) =>
				!clip &&
				isPlain(fill?.paint) &&
				isPlain(stroke?.paint) &&
				path.every(([letter]) => letter !== "D" && letter !== "O"),
		) &&
		slots.every(
			(slot) =>
				slot.from === from &&
				!slot.clip &&
				!!slot.path.now &&
				!/[DO]/.test(slot.path.now.make) &&
				slot.matrix.isStill &&
				isSameRow(slot.matrix.row(0), first.matrix.row(0)),
		)
	);
};

/** What's needed of things to tell which is which. */
interface ITold {
	/** What it is and what it's made of. */
	make: string;
	/** How many numbers its path has. */
	size: number;
	/** What it is alone. */
	look: string;
	place: () => TVec;
	/** The one color it's filled with, as a row holds it, if it is. */
	color?: ArrayLike<number> | null;
	/** Drawn at the moment before. */
	isFresh?: boolean;
	/** Which of the things known it says it is, or -1. */
	known?: number;
}

/** A place worked out when it's first asked for, since most never are. */
const once = (work: () => TVec) => {
	let place: TVec | null = null;

	return () => {
		place ??= work();

		return place;
	};
};

/** No color goes farther than this in a moment, of 255, or it's another thing that has it. */
const MOST_COLOR = 100;

/** Whether two things are of quite another color, as a stripe and the one beside it. */
const isOtherColor = ({ color: one }: ITold, { color: other }: ITold) =>
	!!one && !!other && [0, 1, 2].some((i) => Math.abs(one[i] - other[i]) > MOST_COLOR);

/** The longest run of `values` that only grows, as their places; those under 0 are left out. */
const longestRise = (values: number[]) => {
	const ends: number[] = [];
	const before = new Array<number>(values.length).fill(-1);
	values.forEach((value, i) => {
		if (value < 0) {
			return;
		}

		let low = 0;
		let high = ends.length;

		while (low < high) {
			const middle = (low + high) >> 1;

			if (values[ends[middle]] < value) {
				low = middle + 1;
			} else {
				high = middle;
			}
		}

		before[i] = low > 0 ? ends[low - 1] : -1;
		ends[low] = i;
	});
	const kept = new Set<number>();

	for (let at = ends[ends.length - 1] ?? -1; at >= 0; at = before[at]) {
		kept.add(at);
	}

	return kept;
};

/** How many things of one make are looked through for the nearest, either side of the last one found. */
const LOOKED_THROUGH = 40;

/** More ways than this of taking things in turn aren't weighed up: each takes the next there is. */
const MOST_TURNS = 2500;

/** A path of more than this share of another's numbers may as well be that one, a moment later. */
const ABOUT_AS_MUCH = 0.25;

/**
 * Which of the things that are left is which of those there were, in the order they're drawn:
 * those of a kind whose paths say about as much. A few stitches that come along aren't the
 * thousands there were before, though they're now drawn first.
 */
const likestInTurn = (known: ITold[], free: number[], now: ITold[], from: number, to: number) => {
	const pairs: [now: number, known: number][] = [];
	const count = to - from;

	if (free.length * count > MOST_TURNS) {
		let next = 0;

		for (let i = from; i < to; i++) {
			let at = next;

			while (
				at < free.length &&
				(known[free[at]].look !== now[i].look || isOtherColor(known[free[at]], now[i]))
			) {
				at++;
			}

			if (at < free.length) {
				pairs.push([i, free[at]]);
				next = at + 1;
			}
		}

		return pairs;
	}

	const wide = free.length + 1;
	const best = new Float64Array((count + 1) * wide);
	const likeness = (i: number, j: number) => {
		const [one, other] = [now[from + i - 1], known[free[j - 1]]];
		const alike = (Math.min(one.size, other.size) + 1) / (Math.max(one.size, other.size) + 1);

		if (one.look !== other.look || isOtherColor(one, other)) {
			return -1;
		}

		return alike > ABOUT_AS_MUCH ? 1 : 0.01 + alike;
	};

	for (let i = 1; i <= count; i++) {
		for (let j = 1; j < wide; j++) {
			best[i * wide + j] = Math.max(
				best[(i - 1) * wide + j],
				best[i * wide + j - 1],
				best[(i - 1) * wide + j - 1] + likeness(i, j),
			);
		}
	}

	for (let i = count, j = free.length; i > 0 && j > 0; ) {
		const own = best[i * wide + j];

		if (own === best[(i - 1) * wide + j]) {
			i--;
		} else if (own === best[i * wide + j - 1]) {
			j--;
		} else {
			pairs.push([from + i - 1, free[j - 1]]);
			i--;
			j--;
		}
	}

	return pairs;
};

/** Which is which where nothing has come or gone, as nearly always, and each is where it was. */
const stillThere = (known: ITold[], now: ITold[], reach: number): number[] | null => {
	const fresh = known.flatMap((one, i) => (one.isFresh ? [i] : []));

	return fresh.length === now.length &&
		now.every(
			(one, i) =>
				one.make === known[fresh[i]].make &&
				(one.known === undefined || one.known < 0 || one.known === fresh[i]) &&
				!isOtherColor(one, known[fresh[i]]) &&
				(now.length === 1 || distance(one.place(), known[fresh[i]].place()) <= reach),
		)
		? fresh
		: null;
};

/**
 * Which of the things known (in the order they're drawn) each thing drawn now is, or -1 for a new
 * one. What says who it is is believed; else it's the nearest of the same make within `reach`,
 * and what lies between two that are known is taken in turn. Never in another order: what's drawn
 * over what doesn't change.
 */
export const pairedUp = (known: ITold[], now: ITold[], reach: number): number[] => {
	const all = stillThere(known, now, reach);

	if (all) {
		return all;
	}

	const pairs = now.map((one) => one.known ?? -1);
	const taken = new Set(pairs);
	const byMake = new Map<string, number[]>();
	known.forEach((one, i) => {
		const alike = byMake.get(one.make);

		if (alike) {
			alike.push(i);
		} else {
			byMake.set(one.make, [i]);
		}
	});
	const lately = new Map<string, number>();
	now.forEach((one, i) => {
		const alike = byMake.get(one.make);

		if (pairs[i] >= 0 || !alike) {
			return;
		}

		const middle = lately.get(one.make) ?? 0;
		let best = -1;
		let least = reach;

		for (
			let at = Math.max(middle - LOOKED_THROUGH, 0);
			at < Math.min(middle + LOOKED_THROUGH, alike.length);
			at++
		) {
			if (taken.has(alike[at])) {
				continue;
			}

			const away = distance(one.place(), known[alike[at]].place());

			// What stays about where it is may flash.
			if (away > reach / 50 && isOtherColor(one, known[alike[at]])) {
				continue;
			}

			// One that's still here before one that went away earlier.
			if (away + (known[alike[at]].isFresh ? 0 : reach / 4) < least) {
				least = away;
				best = at;
			}
		}

		if (best >= 0) {
			pairs[i] = alike[best];
			taken.add(alike[best]);
			lately.set(one.make, best + 1);
		}
	});
	const inOrder = longestRise(pairs);
	const sure = pairs.map((pair, i) => (inOrder.has(i) ? pair : -1));
	// What's left, between two that are sure: taken in turn, where it's the same kind of thing.
	const used = new Set(sure);
	let from = 0;

	while (from < now.length) {
		if (sure[from] >= 0) {
			from++;
			continue;
		}

		let to = from;

		while (to < now.length && sure[to] < 0) {
			to++;
		}

		const free: number[] = [];
		const end = to < now.length ? sure[to] : known.length;

		for (let at = from > 0 ? sure[from - 1] + 1 : 0; at < end; at++) {
			if (known[at].isFresh && !used.has(at)) {
				free.push(at);
			}
		}

		for (const [i, at] of likestInTurn(known, free, now, from, to)) {
			sure[i] = at;
			used.add(at);
		}

		from = to;
	}

	return sure;
};

/** Puts what's new in its place among what's known, after whatever it's drawn over. */
const mergedInOrder = <TKnown>(known: TKnown[], drawn: { at: number; made: TKnown }[]) => {
	if (drawn.every(({ at }) => at >= 0)) {
		return known;
	}

	const merged: TKnown[] = [];
	let next = 0;

	for (const { at, made } of drawn) {
		if (at >= 0) {
			while (next <= at) {
				merged.push(known[next++]);
			}
		} else {
			merged.push(made);
		}
	}

	merged.push(...known.slice(next));

	return merged;
};

/** What the display list calls a rider's trail, after the rider. */
const TRAIL_ENDING = ":trail";

/** Everything drawn, followed through every moment it's given. */
export class Follower {
	/** When each moment is, from 0 to 1. */
	readonly times: number[] = [];
	/** Which of the moments are frames, for what can only be drawn a frame at a time. */
	readonly isFrame: boolean[] = [];
	groups: IGroupTrack[] = [];
	readonly layers = new Map<string, ILayerTrack>();
	width = 0;
	height = 0;
	private shots = new Map<TPath, IShot>();
	/** Where new tracks of paths begin, by the path, so that what's drawn alike shares one. */
	private newTracks = new Map<IShot, PathTrack>();

	/** What's drawn at the next moment. */
	add(list: IDisplayList, time: number, isFrame: boolean) {
		const at = this.times.length;
		this.times.push(time);
		this.isFrame.push(isFrame);
		this.width = list.width;
		this.height = list.height;
		this.shots = new Map();
		this.newTracks = new Map();
		const drawn: IDrawGroup[] =
			list.backdrop.length > 0
				? [
						{ shapeId: ":ground", opacity: 1, blend: "normal", glow: null, items: list.backdrop },
						...list.groups,
					]
				: list.groups;
		this.follow(
			drawn
				.filter((group) => group.items.length > 0)
				.map((group) => ({ ...group, items: group.items.map(withPlainGradients) })),
			at,
		);
	}

	private get reach() {
		return Math.max(this.width, this.height) / 40;
	}

	private shot(path: TPath) {
		let shot = this.shots.get(path);

		if (!shot) {
			shot = shotOf(path);
			this.shots.set(path, shot);
		}

		return shot;
	}

	private newTrack(path: TPath, at: number) {
		const shot = this.shot(path);
		let track = this.newTracks.get(shot);

		if (!track) {
			track = new PathTrack(at).put(shot, at);
			this.newTracks.set(shot, track);
		}

		return track;
	}

	private follow(drawn: IDrawGroup[], at: number) {
		const places = new Map(this.groups.map((group, i) => [group.key, i]));
		const times = new Map<string, number>();
		const keys = drawn.map((group) => {
			const kind = `${group.shapeId}|${kindOfGroup(group)}`;
			const nth = times.get(kind) ?? 0;
			times.set(kind, nth + 1);

			return `${kind}|${nth}`;
		});
		// Without an id that's known, by what it's made of and where it is.
		const isAllKnown = keys.every((key) => places.has(key));
		const pairs = isAllKnown
			? keys.map((key) => places.get(key) as number)
			: pairedUp(
					this.groups.map((group) => this.toldOfTrack(group, at)),
					drawn.map((group, i) => this.toldOfGroup(group, places.get(keys[i]) ?? -1)),
					this.reach,
				);
		const inOrder = longestRise(pairs);
		const made = drawn.map((group, i) => {
			const known = inOrder.has(i) ? pairs[i] : -1;
			const track = known >= 0 ? this.groups[known] : this.newGroup(group, keys[i], at);

			if (known >= 0) {
				// The id it goes by now, to be found by next.
				track.key = keys[i];
			}

			this.put(track, group, at);

			return { at: known, made: track };
		});
		this.groups = mergedInOrder(this.groups, made);
	}

	private toldOfTrack(group: IGroupTrack, at: number): ITold {
		const [first] = group.slots;

		return {
			make: `${group.key.split("|").slice(1, -1).join("|")}|${group.slots.length}|${first?.look}|${first?.path.now?.make}`,
			look: `${group.key.split("|").slice(1, -1).join("|")}|${first?.look}`,
			size: first?.path.now?.row.length ?? 0,
			place: once(() => (first ? placeOfSlot(first) : [0, 0])),
			isFresh: group.shown.last === at - 1,
		};
	}

	private toldOfGroup(group: IDrawGroup, known: number): ITold {
		const [first] = group.items;
		const kind = kindOfGroup(group);
		const look = lookOf(first);

		return {
			make: `${kind}|${group.items.length}|${look}|${this.shot(first.path).make}`,
			look: `${kind}|${look}`,
			size: this.shot(first.path).row.length,
			place: once(() => middleOf(this.shot(first.path), first.matrix)),
			known,
		};
	}

	private newGroup(group: IDrawGroup, key: string, at: number): IGroupTrack {
		return {
			from: at,
			key,
			shown: new Presence(),
			blend: group.blend,
			hasGlowColor: !!group.glow?.color,
			opacity: new Rows(1),
			glow: group.glow ? new Rows(6) : null,
			clips: (group.clips ?? []).map((clip) => this.newTrack(clip, at)),
			layerIds: [],
			slots: [],
			whole: new WholeMove(),
			frame: null,
		};
	}

	private put(track: IGroupTrack, group: IDrawGroup, at: number) {
		const put = (rows: Rows, row: number[]) => {
			rows.holdTo(at - track.from);
			rows.push(row);
		};
		track.shown.mark(at);
		put(track.opacity, [group.opacity]);

		if (track.glow && group.glow) {
			const { r, g, b, a } = parseColor(group.glow.color ?? "#000000");
			put(track.glow, [r, g, b, a, group.glow.radius, group.glow.strength]);
		}

		track.clips = track.clips.map((clip, i) =>
			group.clips?.[i] ? clip.put(this.shot(group.clips[i]), at) : clip,
		);
		const layers = group.layers ?? [];

		if (layers.some((layer) => !track.layerIds.includes(layer.id))) {
			// A group may start to fade later than another around it: their order is the same.
			const ids = layers.map((layer) => layer.id);
			track.layerIds = [
				...ids.flatMap((id, i) => {
					const next = track.layerIds.indexOf(id);
					const last = i > 0 ? track.layerIds.indexOf(ids[i - 1]) : -1;

					return next < 0 ? [id] : [...track.layerIds.slice(last + 1, next), id];
				}),
				...track.layerIds.slice(Math.max(...ids.map((id) => track.layerIds.indexOf(id)), -1) + 1),
			];
		}

		for (const layer of layers) {
			this.putLayer(layer, at);
		}

		this.putItems(track, group.items.flatMap(sizeBySize), at, group.shapeId.endsWith(TRAIL_ENDING));
	}

	/** What a group drawn as one is like at a moment, said by the first shape in it. */
	private putLayer(layer: IDrawLayer, at: number) {
		let kept = this.layers.get(layer.id);

		if (!kept) {
			kept = {
				from: at,
				blend: layer.blend,
				opacity: [],
				blur: new Rows(1),
				clips: (layer.clips ?? []).map((clip) => this.newTrack(clip, at)),
				prints: (layer.prints ?? []).map(({ curves }) => ({
					matrix: new Rows(6),
					curves: curves.map((values) => new Rows(values.length)),
				})),
			};
			this.layers.set(layer.id, kept);
		}

		if (kept.opacity[at] !== undefined) {
			return;
		}

		const { from, blur, clips, prints } = kept;
		const put = (rows: Rows, row: number[]) => {
			rows.holdTo(at - from);
			rows.push(row);
		};
		kept.opacity[at] = layer.opacity;
		put(blur, [layer.blur ?? 0]);
		kept.clips = clips.map((clip, i) =>
			layer.clips?.[i] ? clip.put(this.shot(layer.clips[i]), at) : clip,
		);
		prints.forEach(({ matrix, curves }, i) => {
			const now = layer.prints?.[i];

			if (now) {
				put(matrix, now.matrix);
				curves.forEach((rows, channel) => {
					put(rows, now.curves[channel]);
				});
			}
		});
	}

	private putItems(track: IGroupTrack, items: IDrawItem[], at: number, isTrail: boolean) {
		const looks = items.map(lookOf);

		if (isTrail) {
			// A band of a trail is told by how far behind its rider it is, the last being at it. It
			// goes farther in a moment than the next is away, so where it is says nothing.
			const before = track.slots.length - items.length;
			const bands = items.map((item, i) => {
				const known = track.slots[before + i] as ISlot | undefined;
				const isIts = known?.look === looks[i];
				const slot = isIts ? known : this.newSlot(item, looks[i], at);
				this.putItem(slot, item, at);

				return { at: isIts ? before + i : -1, made: slot };
			});
			track.slots = mergedInOrder(track.slots, bands);

			return;
		}

		const known = track.slots.map(
			(slot): ITold => ({
				make: `${slot.look}|${slot.path.now?.make}`,
				look: slot.look,
				size: slot.path.now?.row.length ?? 0,
				place: once(() => placeOfSlot(slot)),
				isFresh: slot.shown.last === at - 1,
				color: colorOfSlot(slot),
			}),
		);
		const now = items.map(
			(item, i): ITold => ({
				make: `${looks[i]}|${this.shot(item.path).make}`,
				look: looks[i],
				size: this.shot(item.path).row.length,
				place: once(() => middleOf(this.shot(item.path), item.matrix)),
				color: colorOfItem(item),
			}),
		);
		// A shape that turns fast goes farther in a moment than its copies are apart: what's
		// drawn by the same path as before, one for one, is the same thing wherever it went.
		const fresh = track.slots.filter((slot) => slot.shown.last === at - 1);
		const isSame =
			fresh.length === items.length &&
			fresh.every((slot, i) => {
				const last = slot.path.now;
				const shot = this.shot(items[i].path);

				return slot.look === looks[i] && last !== null && (last === shot || isSameShot(last, shot));
			});

		if (!isSame && this.putTogether(track, items, looks, at)) {
			return;
		}

		const pairs = isSame
			? track.slots.flatMap((slot, i) => (slot.shown.last === at - 1 ? [i] : []))
			: pairedUp(known, now, this.reach);
		const made = items.map((item, i) => {
			const slot = pairs[i] >= 0 ? track.slots[pairs[i]] : this.newSlot(item, looks[i], at);
			this.putItem(slot, item, at);

			return { at: pairs[i], made: slot };
		});
		track.slots = mergedInOrder(track.slots, made);
	}

	/**
	 * Puts the things of a group that go together, as the cells of a tiling that turns: in a frame
	 * that goes with them, where most of them stay as they are. Says whether they do.
	 */
	private putTogether(track: IGroupTrack, items: IDrawItem[], looks: string[], at: number) {
		if (!track.frame && !canGoTogether(track, items)) {
			return false;
		}

		const spotOf = (make: string, shot: IShot, matrix: ArrayLike<number>) => ({
			make,
			points: () => pointsOnPage(shot, matrix),
		});
		const fresh = track.slots.flatMap((slot, i) => (slot.shown.last === at - 1 ? [i] : []));
		const were = fresh.map((i) => {
			const { look, path, matrix } = track.slots[i];
			const shot = path.now as IShot;

			return spotOf(`${look}|${shot.make}`, shot, matrix.row(matrix.count - 1));
		});
		const are = items.map((item, i) => {
			const shot = this.shot(item.path);

			return spotOf(`${looks[i]}|${shot.make}`, shot, item.matrix);
		});
		const together = track.whole.find(were, are, [this.width / 2, this.height / 2]);

		if (!track.frame && (!together || this.isStill(together.move))) {
			return false;
		}

		const frame = track.frame ?? track.slots[0].matrix;

		if (!track.frame) {
			track.frame = frame;

			for (const slot of track.slots) {
				slot.matrix = frame;
			}
		}

		frame.holdTo(at - track.from);
		const before = Array.from(frame.row(frame.count - 1)) as TMatrix;
		const now = together ? multiply(together.move, before) : before;
		frame.push(now);
		const inside = invert(now);
		const shots = items.map(
			({ path, matrix }): IShot => ({
				make: this.shot(path).make,
				row: pointsOnPage(this.shot(path), multiply(inside, matrix)),
			}),
		);
		const pairs = this.pairedInside(track, fresh, items, shots, at, together?.pairs ?? null);
		const grown = scaleOf(now);
		const made = items.map((item, i) => {
			const shot = shots[i];
			let slot = track.slots[pairs[i]] as ISlot | undefined;

			if (!slot) {
				slot = {
					...this.newSlot(item, looks[i], track.from),
					path: new PathTrack(track.from).put(shot, track.from),
					matrix: frame,
				};
				this.putLooks(slot, item, track.from, scaleOf(item.matrix) / grown);
			}

			const last = slot.path.now as IShot;
			slot.path = slot.path.put(this.isNoise(last, shot) ? last : shot, at);
			slot.shown.mark(at);
			this.putLooks(slot, item, at, scaleOf(item.matrix) / grown);

			return { at: pairs[i], made: slot };
		});
		track.slots = mergedInOrder(track.slots, made);

		return true;
	}

	/** Which is which, of things in a frame that goes with them: -1 for a new one. */
	private pairedInside(
		track: IGroupTrack,
		fresh: number[],
		items: IDrawItem[],
		shots: IShot[],
		at: number,
		known: number[] | null,
	) {
		const told = (look: string, shot: IShot): ITold => ({
			make: `${look}|${shot.make}`,
			look,
			size: shot.row.length,
			place: once(() => middleOf(shot, IDENTITY)),
		});
		const were = track.slots.map((slot) => ({
			...told(slot.look, slot.path.now as IShot),
			color: colorOfSlot(slot),
			isFresh: slot.shown.last === at - 1,
		}));
		const are = shots.map((shot, i) => ({
			...told(lookOf(items[i]), shot),
			color: colorOfItem(items[i]),
		}));

		if (!known) {
			return pairedUp(were, are, this.reach);
		}

		const pairs = known.map((nth) => (nth < 0 ? -1 : fresh[nth]));
		// Those that aren't the same any more, as a cell that's cut by the edge: the nearest, where
		// it can be told that they're pieces of one.
		// Only stripes, of which none is known, show other parts of themselves far apart.
		const farthest = known.some((nth) => nth >= 0) ? this.reach : Number.POSITIVE_INFINITY;
		const mayBeOne = (was: number, i: number, away: number) => {
			const [before, now] = [track.slots[was].path.now as IShot, shots[i]];

			return STRAIGHT.test(before.make) && STRAIGHT.test(now.make)
				? away < farthest && isOneCell(cornersOf(now.row), cornersOf(before.row))
				: away < this.reach;
		};
		const used = new Set(pairs);
		const left = fresh.filter((i) => !used.has(i));
		const near = are.flatMap((one, i) =>
			pairs[i] >= 0
				? []
				: left.flatMap((was) => {
						const away = distance(one.place(), were[was].place());
						const isAlike = one.look === were[was].look && !isOtherColor(one, were[was]);

						return isAlike && mayBeOne(was, i, away) ? [{ i, was, away }] : [];
					}),
		);

		for (const { i, was } of near.sort((one, other) => one.away - other.away)) {
			if (pairs[i] < 0 && !used.has(was)) {
				pairs[i] = was;
				used.add(was);
			}
		}

		const inOrder = longestRise(pairs);

		return pairs.map((pair, i) => (inOrder.has(i) ? pair : -1));
	}

	/** Whether a move takes nothing on the page anywhere. */
	private isStill(move: TMatrix) {
		const { width, height } = this;

		return [
			[0, 0],
			[width, 0],
			[0, height],
		].every(([x, y]) => distance(applyMatrix(move, [x, y]), [x, y]) < this.reach / 1000);
	}

	/** Whether two paths are one, but for what reckoning in and out of a frame does to numbers. */
	private isNoise(one: IShot, other: IShot) {
		return (
			one.make === other.make &&
			one.row.every((value, i) => Math.abs(value - other.row[i]) < this.reach / 20_000)
		);
	}

	private newSlot(item: IDrawItem, look: string, at: number): ISlot {
		return {
			from: at,
			look,
			item,
			shown: new Presence(),
			path: this.newTrack(item.path, at),
			clip: item.clip ? this.newTrack(item.clip, at) : null,
			matrix: new Rows(6),
			fill: item.fill ? new Rows(paintRow(item.fill.paint).length) : null,
			stroke: item.stroke ? new Rows(paintRow(item.stroke.paint).length) : null,
			line: item.stroke ? new Rows(4) : null,
		};
	}

	private putItem(slot: ISlot, item: IDrawItem, at: number) {
		slot.shown.mark(at);
		slot.path = slot.path.put(this.shot(item.path), at);

		if (slot.clip && item.clip) {
			slot.clip = slot.clip.put(this.shot(item.clip), at);
		}

		slot.matrix.holdTo(at - slot.from);
		slot.matrix.push(item.matrix);
		this.putLooks(slot, item, at);
	}

	/** What a slot is painted with, its lines so many times as wide as they say. */
	private putLooks(slot: ISlot, item: IDrawItem, at: number, wider = 1) {
		const put = (rows: Rows | null, row: number[]) => {
			rows?.holdTo(at - slot.from);
			rows?.push(row);
		};

		if (item.fill) {
			put(slot.fill, paintRow(item.fill.paint));
		}

		if (item.stroke) {
			put(slot.stroke, paintRow(item.stroke.paint));
			put(
				slot.line,
				lineRow(item.stroke).map((value) => value * wider),
			);
		}
	}

	/** Nothing more comes: everything is held to the last moment. */
	end() {
		const moments = this.times.length;
		const hold = (rows: Rows | null, from: number) => {
			rows?.holdTo(moments - from);
		};

		for (const { from, blur, clips, prints } of this.layers.values()) {
			for (const rows of [blur, ...prints.flatMap(({ matrix, curves }) => [matrix, ...curves])]) {
				hold(rows, from);
			}

			for (const clip of clips) {
				clip.end(moments);
			}
		}

		for (const group of this.groups) {
			hold(group.opacity, group.from);
			hold(group.glow, group.from);

			for (const clip of group.clips) {
				clip.end(moments);
			}

			for (const slot of group.slots) {
				slot.path.end(moments);
				slot.clip?.end(moments);

				for (const rows of [slot.matrix, slot.fill, slot.stroke, slot.line]) {
					hold(rows, slot.from);
				}
			}
		}
	}
}

/** The color of an area of one color. Lines aren't told by theirs: nothing lies edge to edge there. */
const colorOfItem = ({ fill }: IDrawItem) =>
	fill?.paint.kind === "solid" ? paintRow(fill.paint) : null;

const colorOfSlot = ({ item, fill }: ISlot) =>
	fill && item.fill?.paint.kind === "solid" ? fill.row(fill.count - 1) : null;

const placeOfSlot = (slot: ISlot): TVec => {
	const shot = slot.path.now;

	return shot
		? middleOf(shot, slot.matrix.row(slot.matrix.count - 1) as unknown as TMatrix)
		: [0, 0];
};

/** Whether a group drawn as one does more than fade, so what's in it can't do without it. */
const doesMore = ({ blend, blur, clips, prints }: IDrawLayer) =>
	blend !== "normal" || !!blur || !!clips || !!prints;

const kindOfGroup = (group: IDrawGroup) =>
	`${group.blend}|${group.glow ? (group.glow.color ? "color" : "own") : ""}|${group.clips?.length ?? 0}|${(group.layers ?? []).filter(doesMore).map((layer) => layer.id)}`;
