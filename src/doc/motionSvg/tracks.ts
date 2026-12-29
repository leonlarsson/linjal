import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { NUMBERS_TAKEN } from "#/doc/motionSvg/numbersTaken";
import type { TMarbledPaint } from "#/doc/schema/marbled";
import { parseColor } from "#/lib/color";
import { round } from "#/lib/math";

import { type IDrawItem } from "../display/drawList";
import { type TPath, withMarksDrawnOut, withRowsDrawnOut } from "../geometry/path";
import { pictureNumber } from "../pixels/picture/draw";
import { type TBlend } from "../schema/look";

import { tallnessOf } from "./pathWords";
import { WholeMove } from "./wholeMove";

/** Rows wider than this are a path's, and there can be hundreds of megabytes of those. */
const MOST_PRECISE = 8;

export type TNumbers = Float32Array | Float64Array;

/**
 * Numbers a moment.
 * The last are kept once, for as long as they stay the same.
 * A long row is kept in single precision, which is a ten thousandth of a pixel.
 */
export class Rows {
	readonly size: number;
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

export const shotOf = (given: TPath): IShot => {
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
		const tall = mark[4] === undefined ? "" : String(round(mark[4] / mark[2], 4));

		return { make: `D${mark[1]}${tall}`, row };
	}

	const path = withRowsDrawnOut(withMarksDrawnOut(given));
	const [first] = path;

	if (path.length > 0 && path.every((segment) => segment[0] === "O" && segment[3] === first[3])) {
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
		size += NUMBERS_TAKEN[segment[0]] ?? 0;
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

	end(moments: number) {
		const run = this.runs[this.runs.length - 1];
		run?.rows.holdTo(moments - run.from);
	}

	get now() {
		return this.last;
	}
}

export const isSameShot = (one: IShot, other: IShot) => {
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
		case "marbled":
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

const sheetNumbers = new WeakMap<TMarbledPaint, number>();
let sheetCount = 0;

/** A number for each marbled sheet, whose steps say too much to be compared. */
const sheetNumber = (paint: TMarbledPaint) => {
	const known = sheetNumbers.get(paint) ?? ++sheetCount;
	sheetNumbers.set(paint, known);

	return known;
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
					: paint.kind === "marbled"
						? `ink${sheetNumber(paint)}`
						: `${paint.kind}${paint.stops.length}`;

/** Whether an item has a hairline of its own color round it, which hides the gap to its neighbor. */
export const hasSeam = ({ fill, stroke }: IDrawItem) =>
	!!fill?.hasSeam && !stroke && fill.paint.kind === "solid" && parseColor(fill.paint.color).a === 1;

/** What of an item can't change along a track: two that differ here are two things. */
/** Whether it's rows of pixels: level lines, each right under the one before. */
export const hasRows = ({ path }: IDrawItem) => path[0]?.[0] === "R";

export const lookOf = (item: IDrawItem) => {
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
 * Marks of several sizes in one path as a path to each size.
 * Not where they'd show through each other.
 */
export const sizeBySize = (item: IDrawItem): IDrawItem[] => {
	const { path, fill, stroke } = item;
	const isApart =
		path.length > 1 &&
		!stroke &&
		fill?.paint.kind === "solid" &&
		parseColor(fill.paint.color).a === 1 &&
		path.every(([letter]) => letter === "D");

	return isApart ? path.map((marks) => ({ ...item, path: [marks] })) : [item];
};

export const lineRow = ({ width, dash, dashOffset }: NonNullable<IDrawItem["stroke"]>) => [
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
				for (let i = 0; i < NUMBERS_TAKEN[letter]; i += 2) {
					include(row[at + i], row[at + i + 1], 0);
				}
			}

			at += NUMBERS_TAKEN[letter];
		}
	} else {
		for (let i = 0; i < row.length; i += 2) {
			include(row[i], row[i + 1], 0);
		}
	}

	return { minX, minY, maxX, maxY };
};
