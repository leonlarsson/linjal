import { boxOfSheet, inkPicture } from "#/doc/look/marbled/inkPicture";
import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { parseColor, toHex } from "#/lib/color";
import { applyMatrix, type IBounds, scaleOf, type TMatrix, type TVec } from "#/lib/math";

import type { IDrawGroup, IDrawItem } from "../display/drawList";
import type { TPath } from "../geometry/path";
import { withFlatPixels } from "../pixels/picture/flat";

/**
 * How much of a picture there is of something, read off what's drawn at places strewn over it.
 * By the shapes and not by a render, so it comes out the same wherever a picture is made.
 * And from enough places that one more or less, as things move, isn't seen.
 */

const [ACROSS, DOWN] = [36, 20];
const CELL_COUNT = ACROSS * DOWN;

const PIECES = 5;

/** Goes along an outline piece by piece; the side that would close an open one is `isAdded`. */
const eachPiece = (
	path: TPath,
	matrix: TMatrix,
	visit: (from: TVec, to: TVec, isAdded: boolean) => void,
) => {
	let first: TVec | null = null;
	let last: TVec = [0, 0];
	let at: TVec = [0, 0];
	const close = (isAdded: boolean) => {
		if (first) {
			visit(last, first, isAdded);
			last = first;
		}
	};
	const goTo = (spot: TVec) => {
		const to = applyMatrix(matrix, spot);
		visit(last, to, false);
		last = to;
	};

	for (const segment of path) {
		if (segment[0] === "M") {
			close(true);
			at = [segment[1], segment[2]];
			first = applyMatrix(matrix, at);
			last = first;
		} else if (segment[0] === "L") {
			at = [segment[1], segment[2]];
			goTo(at);
		} else if (segment[0] === "C") {
			const [, ax, ay, bx, by, x, y] = segment;

			for (let i = 1; i <= PIECES; i++) {
				const t = i / PIECES;
				const u = 1 - t;
				const [k0, k1, k2, k3] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
				goTo([k0 * at[0] + k1 * ax + k2 * bx + k3 * x, k0 * at[1] + k1 * ay + k2 * by + k3 * y]);
			}

			at = [x, y];
		} else if (segment[0] === "Z") {
			close(false);
		} else if (segment[0] === "R") {
			const [, rows] = segment;

			for (let i = 0; i < rows.length; i += 3) {
				const [from, to, y] = [rows[i], rows[i + 1], rows[i + 2]];
				visit(applyMatrix(matrix, [from, y]), applyMatrix(matrix, [to, y]), false);
			}
		}
	}

	close(true);
};

const isNear = ([x, y]: TVec, from: TVec, to: TVec, far: number) => {
	const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
	const whole = dx * dx + dy * dy || 1;
	const t = Math.min(Math.max(((x - from[0]) * dx + (y - from[1]) * dy) / whole, 0), 1);

	return (x - from[0] - dx * t) ** 2 + (y - from[1] - dy * t) ** 2 <= far * far;
};

const alongOf = (paint: TResolvedPaint, [x, y]: TVec): number => {
	if (paint.kind === "linear") {
		const [dx, dy] = [paint.x2 - paint.x1, paint.y2 - paint.y1];

		return ((x - paint.x1) * dx + (y - paint.y1) * dy) / (dx * dx + dy * dy || 1);
	}

	return paint.kind === "radial" ? Math.hypot(x - paint.cx, y - paint.cy) / (paint.r || 1) : 0.5;
};

/** What a color counts for, from 0 to 1, and how much it hides of what's under it. */
export interface ICounted {
	value: number;
	alpha: number;
}

/** How fine a marbled sheet is looked over, along its longer side. */
const INK_LOOKED_AT = 240;

type TBetween = [from: string, to: string, share: number];

const countedAt = (
	paint: TResolvedPaint,
	countOf: (color: string) => ICounted,
	spot: () => TVec,
): ICounted & { between: TBetween } => {
	if (paint.kind === "solid") {
		return { ...countOf(paint.color), between: [paint.color, paint.color, 0] };
	}

	if (paint.kind === "pixels") {
		// Plain lines by now (`withFlatPixels()`).
		return { value: 0, alpha: 0, between: ["#000000", "#000000", 0] };
	}

	if (paint.kind === "grain" || paint.kind === "specks") {
		return { value: 0, alpha: 0, between: [paint.color, paint.color, 0] };
	}

	if (paint.kind === "marbled") {
		const { width, height, data } = inkPicture(paint, INK_LOOKED_AT);
		const box = boxOfSheet(paint);
		const [x, y] = spot();
		const placeIn = (share: number, count: number) =>
			Math.min(Math.max(Math.floor(share * count), 0), count - 1);
		const at =
			placeIn((y - box.y) / box.height, height) * width + placeIn((x - box.x) / box.width, width);
		const [r, g, b, a] = data.subarray(at * 4, at * 4 + 4);
		const color = toHex({ r, g, b, a: a / 255 });

		return { ...countOf(color), between: [color, color, 0] };
	}

	const along = alongOf(paint, spot());
	const stops = [...paint.stops].sort((a, b) => a.offset - b.offset);
	const after = stops.findIndex((stop) => stop.offset >= along);
	const [first, last] = [
		stops[after < 0 ? stops.length - 1 : Math.max(after - 1, 0)],
		stops[after < 0 ? stops.length - 1 : after],
	];
	const t = last.offset > first.offset ? (along - first.offset) / (last.offset - first.offset) : 0;
	const [from, to] = [countOf(first.color), countOf(last.color)];
	const share = Math.min(Math.max(t, 0), 1);

	return {
		value: from.value + (to.value - from.value) * share,
		alpha: from.alpha + (to.alpha - from.alpha) * share,
		between: [first.color, last.color, share],
	};
};

/** Less of a picture bare than this is the hairlines between its cells and not a ground. */
export const BARE_GROUND = 0.05;

const lookOver = (
	groups: IDrawGroup[],
	{ minX, minY, maxX, maxY }: IBounds,
	countOf: (color: string) => ICounted,
	take: (value: number, share: number, between: TBetween) => void,
): number => {
	const [wide, high] = [(maxX - minX) / ACROSS, (maxY - minY) / DOWN];
	// One place in each square of a grid, each off its middle its own way.
	// So no pattern lines up with them.
	const spots = Array.from(
		{ length: CELL_COUNT },
		(_, i): TVec => [
			minX + ((i % ACROSS) + ((i * 0.7548776662466927) % 1)) * wide,
			minY + (Math.floor(i / ACROSS) + ((i * 0.5698402909980532) % 1)) * high,
		],
	);
	const left = new Float64Array(CELL_COUNT).fill(1);
	const known = new Map<string, ICounted>();
	const counted = (color: string) => {
		const made = known.get(color) ?? countOf(color);
		known.set(color, made);

		return made;
	};
	const placeOf = (value: number, from: number, by: number, count: number) =>
		Math.min(Math.max(Math.floor((value - from) / by), 0), count - 1);
	/** The squares a box reaches, and in each the place in it that's still to be seen. */
	const each = (x0: number, y0: number, x1: number, y1: number, visit: (i: number) => void) => {
		if (x1 < minX || y1 < minY || x0 > maxX || y0 > maxY) {
			return;
		}

		const [fromX, toX] = [placeOf(x0, minX, wide, ACROSS), placeOf(x1, minX, wide, ACROSS)];
		const [fromY, toY] = [placeOf(y0, minY, high, DOWN), placeOf(y1, minY, high, DOWN)];

		for (let row = fromY; row <= toY; row++) {
			for (let column = fromX; column <= toX; column++) {
				const i = row * ACROSS + column;

				if (left[i] > 0.02) {
					visit(i);
				}
			}
		}
	};
	const see = (item: IDrawItem, paint: TResolvedPaint, i: number, opacity: number) => {
		const { value, alpha, between } = countedAt(paint, counted, () => {
			const [a, b, c, d, e, f] = item.matrix;
			const by = a * d - b * c || 1;
			const [x, y] = [spots[i][0] - e, spots[i][1] - f];

			return [(d * x - c * y) / by, (a * y - b * x) / by];
		});
		take(value, left[i] * alpha * opacity, between);
		left[i] *= 1 - alpha * opacity;
	};
	const seeMarks = (item: IDrawItem, paint: TResolvedPaint, opacity: number) => {
		for (const segment of item.path) {
			if (segment[0] !== "D" && segment[0] !== "O") {
				continue;
			}

			const [far, places] =
				segment[0] === "O" ? [segment[3], [segment[1], segment[2]]] : [segment[2] / 2, segment[3]];
			// How many times as tall as wide each is: only a pill isn't as much of both.
			const tall = segment[0] === "D" && segment[4] ? segment[4] / segment[2] : 1;
			const reach = far * scaleOf(item.matrix);

			for (let k = 0; k < places.length; k += 2) {
				const [x, y] = applyMatrix(item.matrix, [places[k], places[k + 1]]);
				each(x - reach, y - reach * tall, x + reach, y + reach * tall, (i) => {
					if (Math.hypot(spots[i][0] - x, (spots[i][1] - y) / tall) <= reach) {
						see(item, paint, i, opacity);
					}
				});
			}
		}
	};
	const onLine = new Uint8Array(CELL_COUNT);
	const inside = new Uint8Array(CELL_COUNT);

	for (const { items, opacity, blend } of [...groups].reverse()) {
		if (blend === "multiply" || blend === "overlay") {
			continue;
		}

		for (let k = items.length - 1; k >= 0; k--) {
			const item = items[k];
			const { fill, stroke } = item;
			const far = stroke ? (stroke.width / 2) * scaleOf(item.matrix) : 0;
			onLine.fill(0);
			inside.fill(0);
			let isMet = false;
			eachPiece(item.path, item.matrix, (from, to, isAdded) => {
				const [x0, x1] = from[0] < to[0] ? [from[0], to[0]] : [to[0], from[0]];
				const [y0, y1] = from[1] < to[1] ? [from[1], to[1]] : [to[1], from[1]];

				if (stroke && !isAdded) {
					each(x0 - far, y0 - far, x1 + far, y1 + far, (i) => {
						if (isNear(spots[i], from, to, far)) {
							onLine[i] = 1;
							isMet = true;
						}
					});
				}

				if (fill && y1 > y0) {
					each(minX, y0, x1, y1, (i) => {
						const [x, y] = spots[i];

						if (
							from[1] > y !== to[1] > y &&
							x < ((to[0] - from[0]) * (y - from[1])) / (to[1] - from[1]) + from[0]
						) {
							inside[i] ^= 1;
							isMet = true;
						}
					});
				}
			});

			for (let i = 0; isMet && i < CELL_COUNT; i++) {
				if (stroke && onLine[i]) {
					see(item, stroke.paint, i, opacity);
				}

				if (fill && inside[i]) {
					see(item, fill.paint, i, opacity);
				}
			}

			if (fill) {
				seeMarks(item, fill.paint, opacity);
			}
		}
	}

	return left.reduce((sum, one) => sum + one, 0) / CELL_COUNT;
};

/** How much of a picture there is of what `countOf` counts. */
export const shareSeen = (
	groups: IDrawGroup[],
	bounds: IBounds,
	countOf: (color: string) => ICounted,
): { seen: number; bare: number } => {
	let seen = 0;
	const bare = lookOver(withFlatPixels(groups), bounds, countOf, (value, share) => {
		seen += share * value;
	});

	return { seen: seen / CELL_COUNT, bare };
};

/** A color seen in a picture, and how much of the picture it is. */
export interface ISeenColor {
	color: string;
	share: number;
}

/** The colors of a picture as they're seen, and how much of it is bare; a blend counts as both it's between. */
export const colorsSeen = (
	groups: IDrawGroup[],
	bounds: IBounds,
): { colors: ISeenColor[]; bare: number } => {
	const shares = new Map<string, number>();
	const add = (color: string, share: number) => {
		if (share > 0) {
			shares.set(color, (shares.get(color) ?? 0) + share / CELL_COUNT);
		}
	};
	const bare = lookOver(
		withFlatPixels(groups),
		bounds,
		(color) => ({ value: 0, alpha: parseColor(color).a }),
		(_, share, [from, to, along]) => {
			add(from, share * (1 - along));
			add(to, share * along);
		},
	);

	return { colors: [...shares].map(([color, share]) => ({ color, share })), bare };
};
