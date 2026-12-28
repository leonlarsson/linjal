import { parseColor } from "#/lib/color";
import {
	applyMatrix,
	clamp,
	invert,
	multiply,
	scaleOf,
	TAU,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import { type IDrawGroup, type IDrawItem, type IDrawLayer } from "../display/drawList";
import { type IPen, type TPath, walkPath } from "../geometry/path";
import type { TResolvedPaint } from "../look/paint";
import { withFlatPixels } from "../pixels/flat";
import { type TBlend } from "../schema/look";
import { type TGradientStop } from "../schema/paint";

/**
 * What a drawn picture looks like from far away: its draw groups laid into a coarse grid of
 * colors, for a finish that draws the picture again out of something else (`doc/finishes/finishScreen.ts`).
 * It's worked out here and not by a canvas, so it comes out the same in a browser, in a worker, on
 * a server and in a test. It's no way to show a picture: a glow's reach and an edge are only about
 * right, and grain is left out.
 */

export interface IPictureGrid {
	/** How many places it has across and down. */
	width: number;
	height: number;
	/** From the page to its places. */
	matrix: TMatrix;
	/** What shows where nothing is drawn. */
	ground: string;
}

/** Colors in a grid, red, green, blue and how much there is of it, each times that; and the part in use. */
interface ISheet {
	data: Float32Array;
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
}

/** Where a clip lets anything show: how much of each place, in the part of the grid it's in. */
interface IMask {
	shares: Float32Array;
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
}

const shareIn = ({ shares, minX, minY, maxX, maxY }: IMask, x: number, y: number) =>
	x < minX || y < minY || x >= maxX || y >= maxY
		? 0
		: shares[(y - minY) * (maxX - minX) + x - minX];

/** How many clips are held on to: a picture may have a different one for each of its parts. */
const MOST_MASKS = 24;

/** A row's crossings are held as whole numbers: how fine, and one bit for which way the edge runs. */
const CROSSING = 256;
/** How many times each row is looked at, where an edge covers a part of a place. */
const LOOKS = 3;
/** Marks smaller than this, in places, are put down by how much of a place they cover. */
const SMALL_MARK = 2;
const NOTHING = 1 / 512;

const blended = (blend: TBlend, under: number, over: number) => {
	switch (blend) {
		case "multiply":
			return under * over;
		case "screen":
			return under + over - under * over;
		case "overlay":
			return under < 0.5 ? 2 * under * over : 1 - 2 * (1 - under) * (1 - over);
		default:
			return over;
	}
};

/** The colors of a gradient's stops at 256 places along it, four numbers each. */
const rampOf = (stops: TGradientStop[]) => {
	const sorted = [...stops]
		.sort((a, b) => a.offset - b.offset)
		.map(({ offset, color }) => ({ offset, ...parseColor(color) }));
	const ramp = new Float32Array(256 * 4);
	let next = 0;

	for (let i = 0; i < 256; i++) {
		const at = i / 255;

		while (next < sorted.length - 1 && sorted[next].offset < at) {
			next++;
		}

		const [from, to] = [sorted[Math.max(next - 1, 0)], sorted[next]];
		const t =
			to.offset > from.offset ? clamp((at - from.offset) / (to.offset - from.offset), 0, 1) : 1;
		ramp[i * 4] = (from.r + (to.r - from.r) * t) / 255;
		ramp[i * 4 + 1] = (from.g + (to.g - from.g) * t) / 255;
		ramp[i * 4 + 2] = (from.b + (to.b - from.b) * t) / 255;
		ramp[i * 4 + 3] = from.a + (to.a - from.a) * t;
	}

	return ramp;
};

/** Writes the color a paint has at a place into `ink`; null for what's too fine to be seen from afar. */
const inkOf = (
	paint: TResolvedPaint,
	toGrid: TMatrix,
	ink: Float32Array,
): ((x: number, y: number) => void) | null => {
	const isGrain = paint.kind === "grain";

	if (paint.kind === "solid" || isGrain) {
		const color = isGrain ? paint.backgroundColor : paint.color;

		if (!color) {
			return null;
		}

		const { r, g, b, a } = parseColor(color);
		ink.set([r / 255, g / 255, b / 255, a]);

		return () => undefined;
	}

	if (paint.kind === "specks" || paint.kind === "pixels") {
		// A pixel picture is plain lines by now (`withFlatPixels()`).
		return null;
	}

	const ramp = rampOf(paint.stops);
	const [a, b, c, d, e, f] = invert(toGrid);
	/** The ramp's color so far along it. */
	const take = (along: number) => {
		const at = clamp(Math.round(along * 255), 0, 255) * 4;
		ink[0] = ramp[at];
		ink[1] = ramp[at + 1];
		ink[2] = ramp[at + 2];
		ink[3] = ramp[at + 3];
	};

	// Asked for every place of every gradient, so each kind is worked out by itself, without a list.
	if (paint.kind === "linear") {
		const { x1, y1 } = paint;
		const dx = paint.x2 - x1;
		const dy = paint.y2 - y1;
		const long = dx * dx + dy * dy || 1;

		return (px, py) => {
			const x = a * (px + 0.5) + c * (py + 0.5) + e;
			const y = b * (px + 0.5) + d * (py + 0.5) + f;
			take(((x - x1) * dx + (y - y1) * dy) / long);
		};
	}

	const { cx, cy } = paint;

	if (paint.kind === "radial") {
		const reach = paint.r || 1;

		return (px, py) => {
			const dx = a * (px + 0.5) + c * (py + 0.5) + e - cx;
			const dy = b * (px + 0.5) + d * (py + 0.5) + f - cy;
			take(Math.sqrt(dx * dx + dy * dy) / reach);
		};
	}

	const { angle } = paint;

	return (px, py) => {
		const dx = a * (px + 0.5) + c * (py + 0.5) + e - cx;
		const dy = b * (px + 0.5) + d * (py + 0.5) + f - cy;
		const turn = (Math.atan2(dy, dx) - angle) / TAU;
		take(turn - Math.floor(turn));
	};
};

/** Puts numbers in order. An array's own sort asks a function about every two, which is slow. */
const sortUpward = (numbers: number[]) => {
	if (numbers.length > 24) {
		const sorted = Float64Array.from(numbers).sort();

		for (let i = 0; i < sorted.length; i++) {
			numbers[i] = sorted[i];
		}

		return;
	}

	for (let i = 1; i < numbers.length; i++) {
		const one = numbers[i];
		let at = i;

		while (at > 0 && numbers[at - 1] > one) {
			numbers[at] = numbers[at - 1];
			at--;
		}

		numbers[at] = one;
	}
};

/** Lines as runs of points, curves in straight pieces, on the grid. */
const runsOf = (path: TPath, toGrid: TMatrix): { points: TVec[]; isClosed: boolean }[] => {
	const runs: { points: TVec[]; isClosed: boolean }[] = [];
	let last: TVec = [0, 0];
	const at = (x: number, y: number) => applyMatrix(toGrid, [x, y]);
	const add = (spot: TVec) => {
		runs.at(-1)?.points.push(spot);
		last = spot;
	};
	const pen: IPen = {
		move: (x, y) => {
			last = at(x, y);
			runs.push({ points: [last], isClosed: false });
		},
		line: (x, y) => add(at(x, y)),
		curve: (x1, y1, x2, y2, x, y) => {
			const [p, a, b, q] = [last, at(x1, y1), at(x2, y2), at(x, y)];
			const far =
				Math.abs(a[0] - p[0]) +
				Math.abs(a[1] - p[1]) +
				Math.abs(q[0] - b[0]) +
				Math.abs(q[1] - b[1]);
			const count = clamp(Math.ceil(Math.sqrt(far)), 1, 12);

			for (let i = 1; i <= count; i++) {
				const t = i / count;
				const u = 1 - t;
				const [k0, k1, k2, k3] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
				add([
					k0 * p[0] + k1 * a[0] + k2 * b[0] + k3 * q[0],
					k0 * p[1] + k1 * a[1] + k2 * b[1] + k3 * q[1],
				]);
			}
		},
		close: () => {
			const run = runs.at(-1);

			if (run) {
				run.isClosed = true;
				// What goes on from here starts where it did.
				last = run.points[0];
				runs.push({ points: [last], isClosed: false });
			}
		},
		circle: (x, y, r) => {
			const count = clamp(Math.ceil(r * scaleOf(toGrid) * 2), 8, 40);
			runs.push({
				points: Array.from({ length: count }, (_, i) =>
					at(x + r * Math.cos((i / count) * TAU), y + r * Math.sin((i / count) * TAU)),
				),
				isClosed: true,
			});
		},
		rect: (x, y, width, height) =>
			runs.push({
				points: [at(x, y), at(x + width, y), at(x + width, y + height), at(x, y + height)],
				isClosed: true,
			}),
		pill: (x, y, width, height) => {
			// Its ends cut off at a slant: from afar nobody sees them round.
			const [w, h] = [width / 2, height / 2];
			const cut = Math.min(w, h) * 0.6;
			runs.push({
				points: [
					at(x - w + cut, y - h),
					at(x + w - cut, y - h),
					at(x + w, y - h + cut),
					at(x + w, y + h - cut),
					at(x + w - cut, y + h),
					at(x - w + cut, y + h),
					at(x - w, y + h - cut),
					at(x - w, y - h + cut),
				],
				isClosed: true,
			});
		},
		row: (from, to, y) => runs.push({ points: [at(from, y), at(to, y)], isClosed: false }),
	};
	walkPath(path, pen);

	return runs;
};

/** The colors of a picture, four numbers for each place: red, green and blue from 0 to 1, and 1. */
export const lightOfPicture = (
	drawn: IDrawGroup[],
	{ width, height, matrix, ground }: IPictureGrid,
): Float32Array => {
	const groups = withFlatPixels(drawn);
	const count = width * height;
	const spare: ISheet[] = [];
	const newSheet = (): ISheet =>
		spare.pop() ?? {
			data: new Float32Array(count * 4),
			minX: width,
			minY: height,
			maxX: 0,
			maxY: 0,
		};
	/** Wipes a sheet where it was used, for the next. */
	const giveBack = (sheet: ISheet) => {
		for (let y = sheet.minY; y < sheet.maxY; y++) {
			sheet.data.fill(0, (y * width + sheet.minX) * 4, (y * width + sheet.maxX) * 4);
		}

		Object.assign(sheet, { minX: width, minY: height, maxX: 0, maxY: 0 });
		spare.push(sheet);
	};
	const use = (sheet: ISheet, minX: number, minY: number, maxX: number, maxY: number) => {
		sheet.minX = Math.min(sheet.minX, minX);
		sheet.minY = Math.min(sheet.minY, minY);
		sheet.maxX = Math.max(sheet.maxX, maxX);
		sheet.maxY = Math.max(sheet.maxY, maxY);
	};

	// How much of each place the outline in hand covers, and the part of the grid it's in.
	const cover = new Float32Array(count);
	const met = { minX: width, minY: height, maxX: 0, maxY: 0 };
	const rows: number[][] = Array.from({ length: height * LOOKS }, () => []);

	const addEdge = (from: TVec, to: TVec, looks: number) => {
		const isDown = to[1] > from[1];
		const [top, foot] = isDown ? [from, to] : [to, from];
		const first = Math.max(Math.ceil(top[1] * looks - 0.5), 0);
		const last = Math.min(Math.ceil(foot[1] * looks - 0.5), height * looks);

		if (last <= first) {
			return;
		}

		const slope = (foot[0] - top[0]) / (foot[1] - top[1]);

		for (let row = first; row < last; row++) {
			const x = top[0] + ((row + 0.5) / looks - top[1]) * slope;
			rows[row].push(Math.round((clamp(x, -1, width + 1) + 1) * CROSSING) * 2 + (isDown ? 1 : 0));
		}

		met.minY = Math.min(met.minY, Math.floor(first / looks));
		met.maxY = Math.max(met.maxY, Math.ceil(last / looks));
	};

	/** Covers a stretch of a row: the places whose middle is in it, or as much of each as is in it. */
	const coverStretch = (y: number, from: number, to: number, share: number) => {
		const [a, b] = [Math.max(from, 0), Math.min(to, width)];

		if (b <= a) {
			return;
		}

		const isWhole = share === 1;
		const first = isWhole ? Math.ceil(a - 0.5) : Math.floor(a);
		const last = isWhole ? Math.ceil(b - 0.5) : Math.min(Math.ceil(b), width);

		for (let x = first; x < last; x++) {
			cover[y * width + x] += isWhole ? 1 : (Math.min(b, x + 1) - Math.max(a, x)) * share;
		}

		met.minX = Math.min(met.minX, first);
		met.maxX = Math.max(met.maxX, last);
	};

	/** What the edges added enclose, by the nonzero rule or the even-odd one. */
	const coverEnclosed = (looks: number, isNonzero: boolean) => {
		for (let row = met.minY * looks; row < Math.min(met.maxY, height) * looks; row++) {
			const crossings = rows[row];
			sortUpward(crossings);
			let depth = 0;

			for (let i = 0; i + 1 < crossings.length; i++) {
				depth += isNonzero ? (crossings[i] % 2 === 1 ? 1 : -1) : i % 2 === 0 ? 1 : -1;

				if (depth !== 0) {
					const [from, to] = [Math.floor(crossings[i] / 2), Math.floor(crossings[i + 1] / 2)];
					coverStretch(Math.floor(row / looks), from / CROSSING - 1, to / CROSSING - 1, 1 / looks);
				}
			}

			crossings.length = 0;
		}
	};

	/** A box upright on the grid, by how much of each place it covers. */
	const coverBox = (x0: number, y0: number, x1: number, y1: number) => {
		const [minX, minY] = [Math.max(Math.floor(x0), 0), Math.max(Math.floor(y0), 0)];
		const [maxX, maxY] = [Math.min(Math.ceil(x1), width), Math.min(Math.ceil(y1), height)];

		if (maxX <= minX || maxY <= minY) {
			return;
		}

		for (let y = minY; y < maxY; y++) {
			const high = Math.min(y1, y + 1) - Math.max(y0, y);

			for (let x = minX; x < maxX; x++) {
				cover[y * width + x] += (Math.min(x1, x + 1) - Math.max(x0, x)) * high;
			}
		}

		met.minX = Math.min(met.minX, minX);
		met.minY = Math.min(met.minY, minY);
		met.maxX = Math.max(met.maxX, maxX);
		met.maxY = Math.max(met.maxY, maxY);
	};

	/** Whether a path is nothing but marks too small for their outlines to be worth walking; covers them if so. */
	const coverSmallMarks = (path: TPath, toGrid: TMatrix) => {
		const by = scaleOf(toGrid);

		if (
			!path.every(
				(segment) => segment[0] === "D" && Math.max(segment[2], segment[4] ?? 0) * by < SMALL_MARK,
			)
		) {
			return false;
		}

		for (const segment of path) {
			if (segment[0] !== "D") {
				continue;
			}

			const [, outline, size, spots, tall = size] = segment;
			// As much of a box as the mark is of the box round it.
			const full =
				outline === "square"
					? 1
					: outline === "diamond"
						? 0.5
						: outline === "cross" || outline.startsWith("char ")
							? 0.5
							: outline === "pill"
								? 0.9
								: Math.PI / 4;
			const [w, h] = [(size * by * Math.sqrt(full)) / 2, (tall * by * Math.sqrt(full)) / 2];

			for (let i = 0; i < spots.length; i += 2) {
				const [x, y] = applyMatrix(toGrid, [spots[i], spots[i + 1]]);
				coverBox(x - w, y - h, x + w, y + h);
			}
		}

		return true;
	};

	const coverFill = (path: TPath, toGrid: TMatrix, isNonzero: boolean, isHard: boolean) => {
		if (path.length === 0 || coverSmallMarks(path, toGrid)) {
			return;
		}

		// Cells that lie side by side each take whole places, or what's under would show between them.
		const looks = isHard ? 1 : LOOKS;

		for (const { points } of runsOf(path, toGrid)) {
			for (let i = 0; points.length > 1 && i < points.length; i++) {
				addEdge(points[i], points[(i + 1) % points.length], looks);
			}
		}

		coverEnclosed(looks, isNonzero);
	};

	/** Covers a line, each piece of it a box; gives how strongly it's seen, as a hair is less than a place wide. */
	const coverStroke = (
		path: TPath,
		toGrid: TMatrix,
		{ width: wide, cap, dash, dashOffset }: NonNullable<IDrawItem["stroke"]>,
	) => {
		const by = scaleOf(toGrid);
		const own = wide * by;
		const half = Math.max(own, 1) / 2;
		const [on, off] = dash ? [dash[0] * by, dash[1] * by] : [0, 0];
		const past = cap === "butt" ? 0 : cap === "square" ? own / 2 : own * 0.44;
		const isDashed = on + off > 1.5;
		// The eye makes more of a hairline than its width.
		let seen = Math.min(own, 1) ** 0.6;

		if (dash && !isDashed && on + off > 0) {
			seen *= Math.min((on + past * 2) / (on + off), 1);
		}

		const piece = (a: TVec, b: TVec, from: number, to: number) => {
			const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
			const [ux, uy] = [(b[0] - a[0]) / far, (b[1] - a[1]) / far];
			const [nx, ny] = [-uy * half, ux * half];
			const [ax, ay] = [a[0] + ux * from, a[1] + uy * from];
			const [bx, by1] = [a[0] + ux * to, a[1] + uy * to];
			const corners: TVec[] = [
				[ax + nx, ay + ny],
				[bx + nx, by1 + ny],
				[bx - nx, by1 - ny],
				[ax - nx, ay - ny],
			];
			corners.forEach((corner, i) => {
				addEdge(corner, corners[(i + 1) % 4], LOOKS);
			});
		};

		for (const { points, isClosed } of runsOf(path, toGrid)) {
			const all = isClosed ? [...points, points[0]] : points;
			// Where the dash in hand is, from the start of the line.
			let gone = isDashed ? dashOffset * by : 0;

			for (let i = 0; i + 1 < all.length; i++) {
				const [a, b] = [all[i], all[i + 1]];
				const far = Math.hypot(b[0] - a[0], b[1] - a[1]);

				if (isDashed) {
					for (let k = Math.floor(gone / (on + off)); k * (on + off) < gone + far; k++) {
						const [from, to] = [k * (on + off) - gone, k * (on + off) + on - gone];

						if (to >= 0) {
							piece(a, b, Math.max(from, 0) - past, Math.min(to, far) + past);
						}
					}
				} else if (far > 0) {
					// A little past a bend, so there's no notch on its outer side.
					const bend = Math.min(half * 0.6, far);
					const isEnd = !isClosed && i + 2 === all.length;
					const isStart = !isClosed && i === 0;
					piece(a, b, isStart ? -past : -bend, far + (isEnd ? past : bend));
				}

				gone += far;
			}
		}

		coverEnclosed(LOOKS, true);

		return seen;
	};

	const masks = new Map<TPath, IMask>();
	const wipeCover = () => {
		for (let y = met.minY; y < Math.min(met.maxY, height); y++) {
			cover.fill(0, y * width + met.minX, y * width + met.maxX);
		}

		Object.assign(met, { minX: width, minY: height, maxX: 0, maxY: 0 });
	};
	/** Where a path on the page, or in a shape's own space, lets anything show. */
	const maskOf = (path: TPath, toGrid: TMatrix) => {
		const kept = masks.get(path);

		if (kept) {
			return kept;
		}

		coverFill(path, toGrid, false, false);
		const [minX, minY] = [met.minX, met.minY];
		const [maxX, maxY] = [Math.max(met.maxX, minX), Math.max(Math.min(met.maxY, height), minY)];
		const wide = maxX - minX;
		const shares = new Float32Array(wide * (maxY - minY));

		for (let y = minY; y < maxY; y++) {
			for (let x = minX; x < maxX; x++) {
				shares[(y - minY) * wide + x - minX] = Math.min(cover[y * width + x], 1);
			}
		}

		wipeCover();
		const mask = { shares, minX, minY, maxX, maxY };

		if (masks.size >= MOST_MASKS) {
			masks.delete(masks.keys().next().value as TPath);
		}

		masks.set(path, mask);

		return mask;
	};

	const ink = new Float32Array(4);
	/** Puts the color in `ink` down on a place. */
	const put = (data: Float32Array, at: number, share: number, blend: TBlend) => {
		const alpha = ink[3] * share;

		if (alpha < NOTHING) {
			return;
		}

		const under = data[at + 3];

		if (blend === "normal") {
			const left = 1 - alpha;
			data[at] = ink[0] * alpha + data[at] * left;
			data[at + 1] = ink[1] * alpha + data[at + 1] * left;
			data[at + 2] = ink[2] * alpha + data[at + 2] * left;
			data[at + 3] = under + alpha * (1 - under);

			return;
		}

		for (let i = 0; i < 3; i++) {
			const [below, over] = [data[at + i], ink[i]];
			data[at + i] =
				blend === "add"
					? Math.min(over * alpha + below, 1)
					: over * alpha * (1 - under) +
						below * (1 - alpha) +
						alpha * under * blended(blend, under > 0 ? below / under : 0, over);
		}

		data[at + 3] = blend === "add" ? Math.min(under + alpha, 1) : under + alpha * (1 - under);
	};

	/** Puts what's covered down in a paint, and wipes the cover. */
	const putCovered = (
		sheet: ISheet,
		paint: TResolvedPaint,
		toGrid: TMatrix,
		opacity: number,
		blend: TBlend,
		clips: IMask[],
	) => {
		const colorAt = inkOf(paint, toGrid, ink);

		if (colorAt && met.maxX > met.minX && met.maxY > met.minY) {
			for (let y = met.minY; y < met.maxY; y++) {
				for (let x = met.minX; x < met.maxX; x++) {
					const i = y * width + x;

					if (cover[i] === 0) {
						continue;
					}

					let share = Math.min(cover[i], 1) * opacity;

					for (const clip of clips) {
						share *= shareIn(clip, x, y);
					}

					if (share > 0) {
						colorAt(x, y);
						put(sheet.data, i * 4, share, blend);
					}
				}
			}

			use(sheet, met.minX, met.minY, met.maxX, met.maxY);
		}

		wipeCover();
	};

	const drawItem = (
		sheet: ISheet,
		item: IDrawItem,
		opacity: number,
		blend: TBlend,
		clips: IMask[],
	) => {
		const toGrid = multiply(matrix, item.matrix);
		const within = item.clip ? [...clips, maskOf(item.clip, toGrid)] : clips;
		const { fill, stroke } = item;

		if (fill) {
			coverFill(item.path, toGrid, !!fill.isNonzero, fill.hasSeam);
			putCovered(sheet, fill.paint, toGrid, opacity, blend, within);
		}

		if (stroke) {
			const seen = coverStroke(item.path, toGrid, stroke);
			putCovered(sheet, stroke.paint, toGrid, opacity * seen, blend, within);
		}
	};

	/** Blurs a sheet as far as `reach` places, in three goes of a plain average each way. */
	const blur = (sheet: ISheet, reach: number) => {
		const half = Math.round(reach * 0.45);

		if (half < 1 || sheet.maxX <= sheet.minX) {
			return;
		}

		use(
			sheet,
			Math.max(sheet.minX - half * 3, 0),
			Math.max(sheet.minY - half * 3, 0),
			Math.min(sheet.maxX + half * 3, width),
			Math.min(sheet.maxY + half * 3, height),
		);
		const { data, minX, minY, maxX, maxY } = sheet;
		const line = new Float32Array(Math.max(width, height));
		const along = (start: number, step: number, length: number) => {
			for (let go = 0; go < 3; go++) {
				let sum = 0;

				for (let i = 0; i < length; i++) {
					line[i] = data[start + i * step];
				}

				for (let i = 0; i < Math.min(half, length); i++) {
					sum += line[i];
				}

				for (let i = 0; i < length; i++) {
					sum += (i + half < length ? line[i + half] : 0) - (i > half ? line[i - half - 1] : 0);
					data[start + i * step] = sum / (half * 2 + 1);
				}
			}
		};

		for (let channel = 0; channel < 4; channel++) {
			for (let y = minY; y < maxY; y++) {
				along((y * width + minX) * 4 + channel, 4, maxX - minX);
			}

			for (let x = minX; x < maxX; x++) {
				along((minY * width + x) * 4 + channel, width * 4, maxY - minY);
			}
		}
	};

	/** Puts a sheet down on another, as one thing. */
	const putSheet = (
		sheet: ISheet,
		over: ISheet,
		opacity: number,
		blend: TBlend,
		clips: IMask[],
		color: string | null = null,
	) => {
		const own = color ? parseColor(color) : null;

		for (let y = over.minY; y < over.maxY; y++) {
			for (let x = over.minX; x < over.maxX; x++) {
				const i = y * width + x;
				const alpha = over.data[i * 4 + 3];

				if (alpha < NOTHING) {
					continue;
				}

				let share = opacity;

				for (const clip of clips) {
					share *= shareIn(clip, x, y);
				}

				if (own) {
					ink.set([own.r / 255, own.g / 255, own.b / 255]);
				} else {
					for (let k = 0; k < 3; k++) {
						ink[k] = Math.min(over.data[i * 4 + k] / alpha, 1);
					}
				}

				ink[3] = alpha;
				put(sheet.data, i * 4, share, blend);
			}
		}

		use(sheet, over.minX, over.minY, over.maxX, over.maxY);
	};

	/** A sheet put down once for each print, a little out of place, its colors brought out by it. */
	const putPrints = (sheet: ISheet, over: ISheet, layer: IDrawLayer, clips: IMask[]) => {
		const back = invert(matrix);

		for (const { matrix: moved, curves } of layer.prints ?? []) {
			const [a, b, c, d, e, f] = invert(multiply(multiply(matrix, moved), back));

			for (let y = 0; y < height; y++) {
				for (let x = 0; x < width; x++) {
					const [px, py] = [x + 0.5, y + 0.5];
					const [fromX, fromY] = [Math.floor(a * px + c * py + e), Math.floor(b * px + d * py + f)];

					if (fromX < 0 || fromY < 0 || fromX >= width || fromY >= height) {
						continue;
					}

					const from = (fromY * width + fromX) * 4;
					const alpha = over.data[from + 3];

					if (alpha < NOTHING) {
						continue;
					}

					const i = y * width + x;
					let share = layer.opacity;

					for (const clip of clips) {
						share *= shareIn(clip, x, y);
					}

					for (let k = 0; k < 3; k++) {
						const curve = curves[k];
						const at = Math.min(over.data[from + k] / alpha, 1) * (curve.length - 1);
						const low = Math.floor(at);
						ink[k] = curve[low] + ((curve[low + 1] ?? curve[low]) - curve[low]) * (at - low);
					}

					ink[3] = alpha;
					put(sheet.data, i * 4, share, layer.blend);
				}
			}
		}

		use(sheet, 0, 0, width, height);
	};

	const drawGroup = (sheet: ISheet, group: IDrawGroup) => {
		const { items, opacity, blend, glow } = group;
		const clips = (group.clips ?? []).map((clip) => maskOf(clip, matrix));

		if (!glow && (items.length === 1 || (opacity === 1 && blend === "normal"))) {
			for (const item of items) {
				drawItem(sheet, item, opacity, blend, clips);
			}

			return;
		}

		const own = newSheet();

		for (const item of items) {
			drawItem(own, item, 1, "normal", []);
		}

		if (glow) {
			const shine = newSheet();
			putSheet(shine, own, 1, "normal", []);
			blur(shine, glow.radius * scaleOf(matrix));

			for (let left = glow.strength; left > 0; left--) {
				putSheet(sheet, shine, Math.min(left, 1) * opacity, blend, clips, glow.color);
			}

			giveBack(shine);
		}

		putSheet(sheet, own, opacity, blend, clips);
		giveBack(own);
	};

	/** Draws groups in order, those in one layer together first. */
	const draw = (sheet: ISheet, all: IDrawGroup[], depth: number) => {
		for (let i = 0; i < all.length; i++) {
			const layer = all[i].layers?.[depth];

			if (!layer) {
				drawGroup(sheet, all[i]);
				continue;
			}

			let end = i + 1;

			while (end < all.length && all[end].layers?.[depth]?.id === layer.id) {
				end++;
			}

			const own = newSheet();
			draw(own, all.slice(i, end), depth + 1);
			blur(own, (layer.blur ?? 0) * scaleOf(matrix));
			const clips = (layer.clips ?? []).map((clip) => maskOf(clip, matrix));

			if (layer.prints) {
				putPrints(sheet, own, layer, clips);
			} else {
				putSheet(sheet, own, layer.opacity, layer.blend, clips);
			}

			giveBack(own);
			i = end - 1;
		}
	};

	const made = newSheet();
	const { r, g, b } = parseColor(ground);

	for (let i = 0; i < count; i++) {
		made.data.set([r / 255, g / 255, b / 255, 1], i * 4);
	}

	draw(made, groups, 0);

	return made.data;
};
