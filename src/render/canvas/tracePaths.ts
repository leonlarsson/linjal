import { PILL_HANDLES, type TMarkOutline, type TPath } from "#/doc/geometry/path";
import { characterPath } from "#/doc/text/characters";
import { TAU } from "#/lib/math";

import { type TContext } from "./context";

/**
 * Paths of at least this many pieces are traced once into a `Path2D` and kept with the path, so a
 * frame that draws the same display list again (a pan, a zoom) hands the canvas one object
 * instead of every point anew: a tapered pattern's outlines are a hundred thousand points.
 */
const KEPT_PATH_PIECES = 256;

/** Rounded marks no wider than this on the canvas are drawn with straight sides, in half the time. */
const SMALL_MARK = 3.5;

const keptPaths = new WeakMap<TPath, Path2D>();

const keptSmallPaths = new WeakMap<TPath, Path2D>();

/** Marks alike ("D") onto a path or the canvas, each its own outline. */
const traceMarks = (
	onto: Path2D | TContext,
	outline: TMarkOutline,
	size: number,
	spots: Float64Array,
	height = size,
	isSmall = false,
) => {
	const r = size / 2;

	if (outline === "pill" && isSmall) {
		// Eight straight sides, which nobody can tell from its curves at this size.
		const [across, up, h] = [r * 0.42, height * 0.36, height / 2];

		for (let i = 0; i < spots.length; i += 2) {
			const [x, y] = [spots[i], spots[i + 1]];
			onto.moveTo(x - across, y - h);
			onto.lineTo(x + across, y - h);
			onto.lineTo(x + r, y - up);
			onto.lineTo(x + r, y + up);
			onto.lineTo(x + across, y + h);
			onto.lineTo(x - across, y + h);
			onto.lineTo(x - r, y + up);
			onto.lineTo(x - r, y - up);
		}

		return;
	}

	if (outline === "pill") {
		const h = height / 2;
		const [across, up] = [r * PILL_HANDLES.across, h * PILL_HANDLES.up];

		for (let i = 0; i < spots.length; i += 2) {
			const [x, y] = [spots[i], spots[i + 1]];
			onto.moveTo(x, y - h);
			onto.bezierCurveTo(x + across, y - h, x + r, y - up, x + r, y);
			onto.bezierCurveTo(x + r, y + up, x + across, y + h, x, y + h);
			onto.bezierCurveTo(x - across, y + h, x - r, y + up, x - r, y);
			onto.bezierCurveTo(x - r, y - up, x - across, y - h, x, y - h);
		}

		return;
	}

	if (outline.startsWith("char ")) {
		const one = characterPath(outline);

		for (let i = 0; i < spots.length; i += 2) {
			const [x, y] = [spots[i], spots[i + 1]];

			for (const piece of one) {
				// Never closed: a fill does that, and closing thousands in one path is slow.
				if (piece[0] === "M") {
					onto.moveTo(x + piece[1] * size, y + piece[2] * size);
				} else if (piece[0] === "L") {
					onto.lineTo(x + piece[1] * size, y + piece[2] * size);
				} else if (piece[0] === "C") {
					onto.bezierCurveTo(
						x + piece[1] * size,
						y + piece[2] * size,
						x + piece[3] * size,
						y + piece[4] * size,
						x + piece[5] * size,
						y + piece[6] * size,
					);
				} else if (piece[0] === "O") {
					const [cx, cy, radius] = [x + piece[1] * size, y + piece[2] * size, piece[3] * size];
					onto.moveTo(cx + radius, cy);
					onto.arc(cx, cy, radius, 0, TAU);
				}
			}
		}

		return;
	}

	for (let i = 0; i < spots.length; i += 2) {
		const [x, y] = [spots[i], spots[i + 1]];

		if (outline === "square") {
			onto.rect(x - r, y - height / 2, size, height);
		} else if (outline === "circle") {
			onto.moveTo(x + r, y);
			onto.arc(x, y, r, 0, TAU);
		} else if (outline === "diamond") {
			onto.moveTo(x, y - r);
			onto.lineTo(x + r, y);
			onto.lineTo(x, y + r);
			onto.lineTo(x - r, y);
			onto.closePath();
		} else {
			onto.moveTo(x - r, y);
			onto.lineTo(x + r, y);
			onto.moveTo(x, y - r);
			onto.lineTo(x, y + r);
		}
	}
};

/** Level lines ("R") onto a path or the canvas. */
const traceRows = (onto: Path2D | TContext, rows: Float32Array) => {
	for (let i = 0; i < rows.length; i += 3) {
		onto.moveTo(rows[i], rows[i + 2]);
		onto.lineTo(rows[i + 1], rows[i + 2]);
	}
};

/**
 * Closing a loop has the browser measure all there is of the path so far, so a path of thousands
 * of loops takes far longer than its points do. It's traced a few loops at a time instead.
 */
const LOOPS_AT_ONCE = 32;

const tracePath2D = (path: TPath, isSmall = false) => {
	const whole = new Path2D();
	let piece = whole;
	let loops = 0;

	for (const segment of path) {
		switch (segment[0]) {
			case "M":
				if (loops >= LOOPS_AT_ONCE) {
					if (piece !== whole) {
						whole.addPath(piece);
					}

					piece = new Path2D();
					loops = 0;
				}

				piece.moveTo(segment[1], segment[2]);
				break;
			case "L":
				piece.lineTo(segment[1], segment[2]);
				break;
			case "C":
				piece.bezierCurveTo(segment[1], segment[2], segment[3], segment[4], segment[5], segment[6]);
				break;
			case "Z":
				piece.closePath();
				loops += 1;
				break;
			case "O":
				piece.moveTo(segment[1] + segment[3], segment[2]);
				piece.arc(segment[1], segment[2], segment[3], 0, TAU);
				break;
			case "D":
				traceMarks(piece, segment[1], segment[2], segment[3], segment[4], isSmall);
				break;
			case "R":
				traceRows(piece, segment[1]);
				break;
		}
	}

	if (piece !== whole) {
		whole.addPath(piece);
	}

	return whole;
};

/** The path as a kept `Path2D` when it's large and the canvas has them, else null (trace it). */
export const keptPathOf = (path: TPath, scale = 1): Path2D | null => {
	const [first] = path;
	const isSmall =
		first?.[0] === "D" && first[1] === "pill" && first[2] * scale < SMALL_MARK && path.length === 1;
	const paths = isSmall ? keptSmallPaths : keptPaths;
	const pieces =
		first?.[0] === "D" ? first[3].length : first?.[0] === "R" ? first[1].length : path.length;

	if (pieces < KEPT_PATH_PIECES || typeof Path2D === "undefined") {
		return null;
	}

	let shape = paths.get(path);

	if (!shape) {
		shape = tracePath2D(path, isSmall);
		paths.set(path, shape);
	}

	return shape;
};

/**
 * Level rows drawn turned are slanted lines, and a browser takes several times as long over
 * thousands of those in one path as over a few hundred at a time.
 */
const ROWS_AT_ONCE = 256;

const rowParts = new WeakMap<TPath, Path2D[]>();

/**
 * An outline of many level rows in parts, for where it's turned; null for any other. Each begins
 * with the row the one before it ended on, so that nothing shows between the two.
 */
export const rowPartsOf = (path: TPath): Path2D[] | null => {
	const [first] = path;

	if (path.length !== 1 || first[0] !== "R" || typeof Path2D === "undefined") {
		return null;
	}

	const rows = first[1];
	const size = ROWS_AT_ONCE * 3;

	if (rows.length < size * 2) {
		return null;
	}

	const known = rowParts.get(path);

	if (known) {
		return known;
	}

	const parts: Path2D[] = [];

	for (let from = 0; from < rows.length; ) {
		const to = Math.min(from + size, rows.length);
		const part = new Path2D();
		traceRows(part, rows.subarray(from, to));
		parts.push(part);
		let next = to;

		while (to < rows.length && next > from && rows[next - 1] === rows[to - 1]) {
			next -= 3;
		}

		// A row longer than a part goes on where that ended.
		from = next > from ? next : to;
	}

	rowParts.set(path, parts);

	return parts;
};

export const trace = (ctx: TContext, path: TPath) => {
	ctx.beginPath();

	for (const segment of path) {
		switch (segment[0]) {
			case "M":
				ctx.moveTo(segment[1], segment[2]);
				break;
			case "L":
				ctx.lineTo(segment[1], segment[2]);
				break;
			case "C":
				ctx.bezierCurveTo(segment[1], segment[2], segment[3], segment[4], segment[5], segment[6]);
				break;
			case "Z":
				ctx.closePath();
				break;
			case "O":
				ctx.moveTo(segment[1] + segment[3], segment[2]);
				ctx.arc(segment[1], segment[2], segment[3], 0, TAU);
				break;
			case "D":
				traceMarks(ctx, segment[1], segment[2], segment[3], segment[4]);
				break;
			case "R":
				traceRows(ctx, segment[1]);
				break;
		}
	}
};

/** Nothing drawn next shows outside the path. */
export const clipTo = (ctx: TContext, path: TPath) => {
	const kept = keptPathOf(path);

	if (kept) {
		ctx.clip(kept, "evenodd");
	} else {
		trace(ctx, path);
		ctx.clip("evenodd");
	}
};
