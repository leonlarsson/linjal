import { type IDisplayList, type IDrawItem } from "#/doc/display/drawList";
import { flattenCurve, nearestOnSegment, type TCurve } from "#/doc/geometry/bezier";
import { type TPath, transformPath } from "#/doc/geometry/path";
import { colorAtOffset } from "#/doc/look/gradientStops";
import type { TResolvedPaint } from "#/doc/look/paint";
import { parseColor } from "#/lib/color";
import { applyMatrix, type IBounds, invert, type TVec } from "#/lib/math";

import { type IWrap, stepped, wayIntoTile } from "./wrap";

/**
 * For tests alone: whether copies of a picture laid side by side join. It's worked out from the
 * display list, not from pixels: what color shows at a place is asked of every shape there, so
 * two edges can be held to one another to a thousandth of a px.
 */

/** A straight piece of a line, and how far along its line it lies. */
interface IPiece {
	from: TVec;
	to: TVec;
	start: number;
	long: number;
}

/** One thing drawn, made ready to be asked whether it covers a place. */
interface ICover {
	bounds: IBounds;
	covers: (at: TVec) => boolean;
	colorAt: (at: TVec) => [number, number, number, number];
}

/** How wide the line is that hides the gap between two surfaces (`hasSeam`). */
const SEAM = 0.4;

interface ILine {
	spots: TVec[];
	/** How far along the line each place is: the curve's own length, not that of its pieces. */
	starts: number[];
	isClosed: boolean;
}

const lengthOf = (spots: TVec[]) =>
	spots.reduce(
		(sum, [x, y], i) => sum + (i === 0 ? 0 : Math.hypot(x - spots[i - 1][0], y - spots[i - 1][1])),
		0,
	);

const linesOf = (path: TPath): ILine[] => {
	const lines: ILine[] = [];
	const add = (line: ILine | undefined, spots: TVec[], length = lengthOf(spots)) => {
		const cut = lengthOf(spots) || 1;

		for (let i = 1; i < spots.length; i++) {
			line?.starts.push(
				(line.starts.at(-1) ?? 0) + (lengthOf([spots[i - 1], spots[i]]) / cut) * length,
			);
			line?.spots.push(spots[i]);
		}
	};

	for (const segment of transformPath(path, [1, 0, 0, 1, 0, 0])) {
		const line = lines.at(-1);

		switch (segment[0]) {
			case "M":
				lines.push({ spots: [[segment[1], segment[2]]], starts: [0], isClosed: false });
				break;
			case "L":
				add(line, [line?.spots.at(-1) as TVec, [segment[1], segment[2]]]);
				break;
			case "C": {
				const from = line?.spots.at(-1) as TVec;
				const [, x1, y1, x2, y2, x, y] = segment;
				const curve: TCurve = [from, [x1, y1], [x2, y2], [x, y]];
				const pieces = flattenCurve(curve, 40);
				// Cut twice as fine it's a quarter as far off, which says how long it really is.
				const finer = lengthOf(flattenCurve(curve, 80));
				add(line, pieces, (finer * 4 - lengthOf(pieces)) / 3);
				break;
			}
			case "Z":
				if (line) {
					line.isClosed = true;
					add(line, [line.spots.at(-1) as TVec, line.spots[0]]);
				}

				break;
			case "O": {
				const [, x, y, reach] = segment;
				const ring = Array.from({ length: 97 }, (_, i): TVec => {
					const angle = (Math.PI * 2 * i) / 96;

					return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach];
				});
				lines.push({ spots: [ring[0]], starts: [0], isClosed: true });
				add(lines.at(-1), ring, Math.PI * 2 * reach);
				break;
			}
		}
	}

	return lines;
};

const boundsAround = (lines: { spots: TVec[] }[], pad: number): IBounds => {
	const bounds = {
		minX: Number.POSITIVE_INFINITY,
		minY: Number.POSITIVE_INFINITY,
		maxX: Number.NEGATIVE_INFINITY,
		maxY: Number.NEGATIVE_INFINITY,
	};

	for (const { spots } of lines) {
		for (const [x, y] of spots) {
			bounds.minX = Math.min(bounds.minX, x - pad);
			bounds.minY = Math.min(bounds.minY, y - pad);
			bounds.maxX = Math.max(bounds.maxX, x + pad);
			bounds.maxY = Math.max(bounds.maxY, y + pad);
		}
	}

	return bounds;
};

/** How large a square of the page things are looked up by. */
const SQUARE = 6;

/** Things by the squares of the page they reach, so a place asks only those near it. */
const byPlace = <T>(things: T[], boundsOfOne: (one: T) => IBounds) => {
	const squares = new Map<number, T[]>();
	const keyOf = (column: number, row: number) => column * 2 ** 20 + row;

	for (const one of things) {
		const { minX, minY, maxX, maxY } = boundsOfOne(one);

		for (let column = Math.floor(minX / SQUARE); column <= Math.floor(maxX / SQUARE); column++) {
			for (let row = Math.floor(minY / SQUARE); row <= Math.floor(maxY / SQUARE); row++) {
				const key = keyOf(column, row);
				const known = squares.get(key);

				if (known) {
					known.push(one);
				} else {
					squares.set(key, [one]);
				}
			}
		}
	}

	const none: T[] = [];

	return ([x, y]: TVec) =>
		squares.get(keyOf(Math.floor(x / SQUARE), Math.floor(y / SQUARE))) ?? none;
};

/** Whether a path's area holds a place, by the even-odd rule or the nonzero one. */
const holderOf = (lines: { spots: TVec[] }[], isNonzero: boolean) => {
	const sides = lines.flatMap(({ spots }) =>
		spots.map((from, i): [TVec, TVec] => [from, spots[(i + 1) % spots.length]]),
	);
	// By rows alone: a side counts for every place to its left.
	const sidesNear = byPlace(sides, ([a, b]) => ({
		minX: 0,
		maxX: 0,
		minY: Math.min(a[1], b[1]),
		maxY: Math.max(a[1], b[1]),
	}));

	return ([x, y]: TVec) => {
		let winding = 0;
		let crossings = 0;

		for (const [[ax, ay], [bx, by]] of sidesNear([0, y])) {
			if (ay > y === by > y || x >= ((bx - ax) * (y - ay)) / (by - ay) + ax) {
				continue;
			}

			crossings++;
			winding += by > ay ? 1 : -1;
		}

		return isNonzero ? winding !== 0 : crossings % 2 === 1;
	};
};

const mod = (value: number, by: number) => ((value % by) + by) % by;

/** Whether a stroke covers a place: nearer than half its width to where a dash of it lies. */
const strokeHolderOf = (
	lines: ILine[],
	stroke: Pick<NonNullable<IDrawItem["stroke"]>, "width" | "cap" | "dash" | "dashOffset">,
) => {
	const pieces: IPiece[] = [];

	for (const { spots, starts } of lines) {
		for (let i = 1; i < spots.length; i++) {
			const [from, to] = [spots[i - 1], spots[i]];
			const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
			pieces.push({ from, to, start: starts[i - 1], long });
		}
	}

	const half = stroke.width / 2;
	const { dash, dashOffset, cap } = stroke;
	const period = dash ? dash[0] + dash[1] : 0;
	// A long slanting piece by short stretches of it, or it would be near everything in its box.
	const stretches = pieces.flatMap((piece) => {
		const { from, to, long } = piece;
		const count = Math.ceil(long / (SQUARE * 3)) || 1;

		return Array.from({ length: count }, (_, i) => {
			const [a, b] = [i / count, (i + 1) / count].map(
				(share): TVec => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share],
			);

			return { piece, bounds: boundsAround([{ spots: [a, b] }], half * 1.5) };
		});
	});
	const near = byPlace(stretches, ({ bounds }) => bounds);
	const piecesNear = (at: TVec) => new Set(near(at).map(({ piece }) => piece));

	return (at: TVec) =>
		[...piecesNear(at)].some(({ from, to, start, long }) => {
			const near = nearestOnSegment(from, to, at);
			const off = Math.hypot(near.point[0] - at[0], near.point[1] - at[1]);

			// A square end reaches a corner's way further than half the width.
			if (off > half * 1.5) {
				return false;
			}

			if (!dash || long === 0) {
				return off <= half;
			}

			const along: TVec = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
			const share = (at[0] - from[0]) * along[0] + (at[1] - from[1]) * along[1];
			const aside = Math.abs((at[0] - from[0]) * along[1] - (at[1] - from[1]) * along[0]);
			const reach = cap === "butt" ? 0 : half;
			// Every dash that can reach here, the part of it on this piece.
			const first = Math.floor((start + Math.max(share - reach, 0) + dashOffset) / period) - 1;

			for (let turn = first; turn <= first + 3; turn++) {
				const begins = turn * period - dashOffset - start;
				const [a, b] = [Math.max(begins, 0), Math.min(begins + dash[0], long)];

				if (b < a) {
					continue;
				}

				const past = Math.max(a - share, share - b, 0);
				const isIn =
					cap === "round"
						? Math.hypot(past, aside) <= half
						: past <= (cap === "square" ? half : 1e-9) && aside <= half;

				if (isIn) {
					return true;
				}
			}

			return false;
		});
};

const channelsOf = (color: string): [number, number, number, number] => {
	const { r, g, b, a } = parseColor(color);

	return [r, g, b, a];
};

const colorsOf = (paint: TResolvedPaint): ((at: TVec) => [number, number, number, number]) => {
	switch (paint.kind) {
		case "solid": {
			const color = channelsOf(paint.color);

			return () => color;
		}
		case "linear": {
			const { x1, y1, x2, y2, stops } = paint;
			const [dx, dy] = [x2 - x1, y2 - y1];

			return ([x, y]) => {
				const share = ((x - x1) * dx + (y - y1) * dy) / Math.max(dx * dx + dy * dy, 1e-12);

				return channelsOf(colorAtOffset(stops, Math.min(Math.max(share, 0), 1)));
			};
		}
		case "radial": {
			const { cx, cy, r, stops } = paint;

			return ([x, y]) =>
				channelsOf(colorAtOffset(stops, Math.min(Math.hypot(x - cx, y - cy) / r, 1)));
		}
		default:
			throw new Error(`A repeating pattern has a paint this can't ask: ${paint.kind}`);
	}
};

/** Everything a picture draws, the lowest first, ready to be asked. The clip at the tile's own edge is left out. */
const coversOf = (list: IDisplayList) => {
	const covers: { covers: ICover[]; opacity: number; clips: ((at: TVec) => boolean)[] }[] = [];

	for (const group of list.groups) {
		if (group.glow || group.layers?.length || group.blend !== "normal") {
			throw new Error("A repeating pattern has a glow or a blend, which this can't ask");
		}

		const own: ICover[] = [];

		for (const { path, matrix, fill, stroke, clip } of group.items) {
			if (clip) {
				throw new Error("A repeating pattern is drawn in pieces, which this can't ask");
			}

			const back = invert(matrix);
			const lines = linesOf(transformPath(path, matrix));
			const placed = (colorAt: ICover["colorAt"]) => (at: TVec) => colorAt(applyMatrix(back, at));

			if (fill) {
				const colorAt = placed(colorsOf(fill.paint));
				own.push({
					bounds: boundsAround(lines, 0),
					covers: holderOf(lines, !!fill.isNonzero),
					colorAt,
				});

				if (fill.hasSeam) {
					own.push({
						bounds: boundsAround(lines, SEAM),
						covers: strokeHolderOf(lines, { width: SEAM, cap: "butt", dash: null, dashOffset: 0 }),
						colorAt,
					});
				}
			}

			if (stroke) {
				own.push({
					bounds: boundsAround(lines, stroke.width),
					covers: strokeHolderOf(lines, stroke),
					colorAt: placed(colorsOf(stroke.paint)),
				});
			}
		}

		covers.push({
			covers: own,
			opacity: group.opacity,
			// The first is the tile's own edge.
			clips: (group.clips ?? []).slice(1).map((clip) => holderOf(linesOf(clip), false)),
		});
	}

	return covers;
};

export type TColorAt = (at: TVec) => number[];

/** What color a picture shows at a place, going on past the edge it's cut off at. */
export const colorsAcross = (list: IDisplayList): TColorAt => {
	// The top one first: once nothing under it can show, that's the answer.
	const groups = coversOf(list)
		.reverse()
		.map((group) => ({ ...group, covers: group.covers.reverse() }));

	return (at) => {
		const [x, y] = at;
		const shown = [0, 0, 0];
		let left = 1;

		for (const { covers, opacity, clips } of groups) {
			for (const { bounds, covers: isHere, colorAt } of covers) {
				if (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY) {
					continue;
				}

				if (!isHere(at) || !clips.every((clip) => clip(at))) {
					continue;
				}

				const color = colorAt(at);
				const share = color[3] * opacity;

				for (let i = 0; i < 3; i++) {
					shown[i] += color[i] * share * left;
				}

				left *= 1 - share;

				if (left < 1e-3) {
					return [...shown, 255];
				}
			}
		}

		// How much of it is covered at all is compared as well: a gap is a fault.
		return [...shown, (1 - left) * 255];
	};
};

const isAlike = (a: number[], b: number[], within: number) =>
	a.every((channel, i) => Math.abs(channel - b[i]) <= within);

const said = ([x, y]: TVec) => `${x.toFixed(3)}, ${y.toFixed(3)}`;

/** How near to each other what crosses one edge and what comes in at the other must be, in px. */
const APART = 1e-3;

/** How far off an edge it's looked at, to either side: right on it, a cell's own side can lie. */
const ASIDE = [0.0137, -0.0137];

/**
 * Where a tile's copies wouldn't join, in words, or null when they do: along each edge the color
 * at every place is that of the same place one step on, and where the color changes, it changes
 * at the same place to within a thousandth of a px.
 */
export const seamFault = (colorAt: TColorAt, wrap: IWrap, spots = 160): string | null => {
	const { tile } = wrap;
	const edges: { from: TVec; along: TVec; aside: TVec; by: TVec }[] = [
		{
			from: [tile.minX, tile.minY],
			along: [0, tile.maxY - tile.minY],
			aside: [1, 0],
			by: stepped(wrap, 1, 0),
		},
		{
			from: [tile.minX, tile.minY],
			along: [tile.maxX - tile.minX, 0],
			aside: [0, 1],
			by: stepped(wrap, 0, 1),
		},
	];

	for (const { from, along, aside, by } of edges) {
		const long = Math.hypot(...along);

		for (const off of ASIDE) {
			const spotAt = (share: number): TVec => [
				from[0] + along[0] * share + aside[0] * off,
				from[1] + along[1] * share + aside[1] * off,
			];
			// The step lands past the far edge's end for half of a half-drop: that half is the
			// neighbour's, one straight step back.
			const across = (at: TVec): TVec => {
				const to: TVec = [at[0] + by[0], at[1] + by[1]];

				if (aside[0] === 1 && to[1] > tile.maxY) {
					return [to[0], to[1] - (tile.maxY - tile.minY)];
				}

				if (aside[1] === 1 && to[0] > tile.maxX) {
					return [to[0] - (tile.maxX - tile.minX), to[1]];
				}

				return to;
			};
			const [here, there] = [
				(share: number) => colorAt(spotAt(share)),
				(share: number) => colorAt(across(spotAt(share))),
			];
			const faultAt = (share: number) => {
				const [a, b] = [here(share), there(share)];

				return isAlike(a, b, 2.5)
					? null
					: `at ${said(spotAt(share))} it's ${a.map(Math.round)}, and at ${said(across(spotAt(share)))}, ${b.map(Math.round)}`;
			};
			// Not even steps, which would keep missing or hitting an even pattern's own.
			const shares = Array.from({ length: spots }, (_, i) => mod((i + 1) * 0.6180339887, 1)).sort(
				(a, b) => a - b,
			);

			for (const [i, share] of shares.entries()) {
				const fault = faultAt(share);

				if (fault) {
					return fault;
				}

				const next = shares[i + 1];
				let [low, high] = [share, next ?? share];
				const first = here(low);

				if (isAlike(first, here(high), 6)) {
					continue;
				}

				// The color changes between these two: find where, and ask a hair to either side.
				while ((high - low) * long > 1e-5) {
					const middle = (low + high) / 2;

					if (isAlike(here(middle), first, 3)) {
						low = middle;
					} else {
						high = middle;
					}
				}

				const atChange = faultAt(low - APART / long) ?? faultAt(high + APART / long);

				if (atChange) {
					return atChange;
				}
			}
		}
	}

	return null;
};

/**
 * Where one drawing of the sheet differs from another made for another part of it, in words, or
 * null when they show the same: asked at places strewn over `box`, the first drawing at the same
 * place in its own tile.
 */
export const sheetFault = (
	tileColorAt: TColorAt,
	otherColorAt: TColorAt,
	wrap: IWrap,
	box: IBounds,
	spots = 400,
): string | null => {
	for (let i = 1; i <= spots; i++) {
		const at: TVec = [
			box.minX + mod(i * 0.7548776662, 1) * (box.maxX - box.minX),
			box.minY + mod(i * 0.5698402909, 1) * (box.maxY - box.minY),
		];
		const [dx, dy] = wayIntoTile(wrap, at);
		const inTile: TVec = [at[0] + dx, at[1] + dy];
		const [a, b] = [tileColorAt(inTile), otherColorAt(at)];

		if (!isAlike(a, b, 2.5)) {
			return `at ${said(at)} it's ${b.map(Math.round)}, and at ${said(inTile)} in the tile, ${a.map(Math.round)}`;
		}
	}

	return null;
};

/** Where nothing of a tile's own shows, so what's behind it would, in words, or null when it's covered. */
export const gapFault = (colorAt: TColorAt, { tile }: IWrap, spots = 400): string | null => {
	for (let i = 1; i <= spots; i++) {
		const at: TVec = [
			tile.minX + mod(i * 0.7548776662, 1) * (tile.maxX - tile.minX),
			tile.minY + mod(i * 0.5698402909, 1) * (tile.maxY - tile.minY),
		];

		if (colorAt(at)[3] < 254) {
			return `nothing is drawn at ${said(at)}`;
		}
	}

	return null;
};
