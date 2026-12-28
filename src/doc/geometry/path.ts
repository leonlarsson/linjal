import { round, type TVec } from "#/lib/math";

import { characterPath } from "../text/characters";

/**
 * A path as the display list keeps it: move, line, cubic curve, close, and "O", a whole circle
 * by its centre and radius (dots and halftones are thousands of them, so it gets its own letter).
 * "D" is many marks alike: their outline, how large they are, and where each one's middle is, two
 * numbers a mark in one array (and how tall each is, for a "pill"), so a picture of twenty thousand specks is one entry, light to
 * keep and quick to hand from a worker to the page. "R" is many level lines (pixel art's rows),
 * three numbers a line: where it starts and ends across, and how far down it is. The last of it says
 * whether some lie right under others and touch, as pixel art's do, or all are lines by themselves.
 */
export type TMarkOutline =
	| "circle"
	| "square"
	| "diamond"
	| "cross"
	| "pill"
	/** A character, `size` its cell's height: see `characterMark()`. */
	| `char ${string}`;

export type TSegment =
	| ["M", number, number]
	| ["L", number, number]
	| ["C", number, number, number, number, number, number]
	| ["Z"]
	| ["O", number, number, number]
	| ["D", TMarkOutline, number, Float64Array, height?: number]
	| ["R", Float32Array, boolean];

export type TPath = TSegment[];

export const rectPath = (x: number, y: number, width: number, height: number): TPath => [
	["M", x, y],
	["L", x + width, y],
	["L", x + width, y + height],
	["L", x, y + height],
	["Z"],
];

export const polygonPath = (points: TVec[]): TPath => [
	...points.map((p, i): TSegment => [i === 0 ? "M" : "L", p[0], p[1]]),
	["Z"],
];

/**
 * How a pill's side runs from its tip to its widest: how far across the first of the curve's
 * handles is and how far up the second, as shares of half its width and height. Its sides are all
 * but straight and its ends taper.
 */
export const PILL_HANDLES = { across: 0.7, up: 0.9 };

/** The four curves round a pill, from its top, as shares of half its width and height. */
export const PILL_CURVES = [
	[PILL_HANDLES.across, -1, 1, -PILL_HANDLES.up, 1, 0],
	[1, PILL_HANDLES.up, PILL_HANDLES.across, 1, 0, 1],
	[-PILL_HANDLES.across, 1, -1, PILL_HANDLES.up, -1, 0],
	[-1, -PILL_HANDLES.up, -PILL_HANDLES.across, -1, 0, -1],
] as const;

/** A path around 0, 0 put somewhere at another size. */
const placedPath = (path: TPath, x: number, y: number, size: number): TPath =>
	path.map((segment): TSegment => {
		switch (segment[0]) {
			case "M":
			case "L":
				return [segment[0], x + segment[1] * size, y + segment[2] * size];
			case "C":
				return [
					"C",
					x + segment[1] * size,
					y + segment[2] * size,
					x + segment[3] * size,
					y + segment[4] * size,
					x + segment[5] * size,
					y + segment[6] * size,
				];
			case "O":
				return ["O", x + segment[1] * size, y + segment[2] * size, segment[3] * size];
			default:
				return segment;
		}
	});

/** The outline of one mark, `size` across and, for a pill, `height` tall, round its middle. */
export const markPath = (
	outline: TMarkOutline,
	x: number,
	y: number,
	size: number,
	height = size,
): TPath => {
	const r = size / 2;

	switch (outline) {
		case "circle":
			return [["O", x, y, r]];
		case "square":
			return rectPath(x - r, y - height / 2, size, height);
		case "diamond":
			return [["M", x, y - r], ["L", x + r, y], ["L", x, y + r], ["L", x - r, y], ["Z"]];
		case "cross":
			return [
				["M", x - r, y],
				["L", x + r, y],
				["M", x, y - r],
				["L", x, y + r],
			];
		default:
			return placedPath(characterPath(outline), x, y, size);
		case "pill": {
			const h = height / 2;

			// Left open: a fill closes it, and closing thousands in one path is slow to draw.
			return [
				["M", x, y - h],
				...PILL_CURVES.map(
					([x1, y1, x2, y2, x3, y3]): TSegment => [
						"C",
						x + x1 * r,
						y + y1 * h,
						x + x2 * r,
						y + y2 * h,
						x + x3 * r,
						y + y3 * h,
					],
				),
			];
		}
	}
};

/** A path with its level lines ("R") each as a plain one. */
export const withRowsDrawnOut = (path: TPath): TPath =>
	path.some((segment) => segment[0] === "R")
		? path.flatMap((segment): TPath => {
				if (segment[0] !== "R") {
					return [segment];
				}

				const [, rows] = segment;

				return Array.from({ length: rows.length / 3 }, (_, i): TPath => {
					const [from, to, y] = [rows[i * 3], rows[i * 3 + 1], rows[i * 3 + 2]];

					return [
						["M", from, y],
						["L", to, y],
					];
				}).flat();
			})
		: path;

/** A path with its marks ("D") each drawn out in plain pieces, for what needs the lines themselves. */
export const withMarksDrawnOut = (path: TPath): TPath =>
	path.some((segment) => segment[0] === "D")
		? path.flatMap((segment): TPath => {
				if (segment[0] !== "D") {
					return [segment];
				}

				const [, outline, size, spots, height] = segment;

				return Array.from({ length: spots.length / 2 }, (_, i) =>
					markPath(outline, spots[i * 2], spots[i * 2 + 1], size, height),
				).flat();
			})
		: path;

/** The path moved through a matrix `[a, b, c, d, e, f]`. Circles keep their radius times the matrix's scale. */
export const transformPath = (
	path: TPath,
	[a, b, c, d, e, f]: [number, number, number, number, number, number],
): TPath => {
	const x = (px: number, py: number) => a * px + c * py + e;
	const y = (px: number, py: number) => b * px + d * py + f;

	return withRowsDrawnOut(withMarksDrawnOut(path)).map((segment): TSegment => {
		switch (segment[0]) {
			case "M":
			case "L":
				return [segment[0], x(segment[1], segment[2]), y(segment[1], segment[2])];
			case "C":
				return [
					"C",
					x(segment[1], segment[2]),
					y(segment[1], segment[2]),
					x(segment[3], segment[4]),
					y(segment[3], segment[4]),
					x(segment[5], segment[6]),
					y(segment[5], segment[6]),
				];
			case "O":
				return [
					"O",
					x(segment[1], segment[2]),
					y(segment[1], segment[2]),
					segment[3] * Math.sqrt(Math.abs(a * d - b * c)),
				];
			default:
				return segment;
		}
	});
};

/** What takes a path down piece by piece: an SVG's letters, a PDF's operators. */
export interface IPen {
	move: (x: number, y: number) => void;
	line: (x: number, y: number) => void;
	curve: (x1: number, y1: number, x2: number, y2: number, x: number, y: number) => void;
	close: () => void;
	circle: (x: number, y: number, r: number) => void;
	/** A rectangle among many alike, by its corner: every file format has a short way to say one. */
	rect: (x: number, y: number, width: number, height: number) => void;
	/** A pill among many alike, by its middle: most of what says one is the same for each. */
	pill: (x: number, y: number, width: number, height: number) => void;
	/** A level line among many alike. */
	row: (from: number, to: number, y: number) => void;
}

/**
 * Takes a pen along a path. The one place that knows how the packed pieces come apart, so a new
 * kind of them is a case here and every format that writes paths has it.
 */
export const walkPath = (path: TPath, pen: IPen) => {
	for (const segment of path) {
		switch (segment[0]) {
			case "M":
				pen.move(segment[1], segment[2]);
				break;
			case "L":
				pen.line(segment[1], segment[2]);
				break;
			case "C":
				pen.curve(segment[1], segment[2], segment[3], segment[4], segment[5], segment[6]);
				break;
			case "Z":
				pen.close();
				break;
			case "O":
				pen.circle(segment[1], segment[2], segment[3]);
				break;
			case "D": {
				const [, outline, size, spots, height = size] = segment;

				for (let i = 0; i < spots.length; i += 2) {
					if (outline === "square") {
						pen.rect(spots[i] - size / 2, spots[i + 1] - size / 2, size, size);
					} else if (outline === "pill") {
						pen.pill(spots[i], spots[i + 1], size, height);
					} else {
						walkPath(markPath(outline, spots[i], spots[i + 1], size), pen);
					}
				}

				break;
			}
			case "R": {
				const [, rows] = segment;

				for (let i = 0; i < rows.length; i += 3) {
					pen.row(rows[i], rows[i + 1], rows[i + 2]);
				}

				break;
			}
		}
	}
};

/** The path as an SVG `d` attribute. */
export const pathToSvg = (path: TPath, decimals = 2) => {
	const n = (value: number) => String(round(value, decimals));
	const parts: string[] = [];
	const pillWays = new Map<string, string>();
	/** The way round a pill from its top, each curve told from where the last one ended. */
	const pillWay = (width: number, height: number) => {
		const key = `${width} ${height}`;
		let way = pillWays.get(key);

		if (way === undefined) {
			let [atX, atY] = [0, -1];
			way = "";

			for (const curve of PILL_CURVES) {
				const steps = curve.map((value, i) =>
					n(i % 2 === 0 ? ((value - atX) * width) / 2 : ((value - atY) * height) / 2),
				);
				way += `c${steps.join(" ")}`;
				[atX, atY] = [curve[4], curve[5]];
			}

			pillWays.set(key, way);
		}

		return way;
	};
	walkPath(path, {
		move: (x, y) => parts.push(`M${n(x)} ${n(y)}`),
		line: (x, y) => parts.push(`L${n(x)} ${n(y)}`),
		curve: (x1, y1, x2, y2, x, y) =>
			parts.push(`C${n(x1)} ${n(y1)} ${n(x2)} ${n(y2)} ${n(x)} ${n(y)}`),
		close: () => parts.push("Z"),
		circle: (x, y, r) =>
			parts.push(
				`M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`,
			),
		rect: (x, y, width, height) =>
			parts.push(`M${n(x)} ${n(y)}h${n(width)}v${n(height)}h${n(-width)}Z`),
		pill: (x, y, width, height) =>
			parts.push(`M${n(x)} ${n(y - height / 2)}${pillWay(width, height)}`),
		row: (from, to, y) => parts.push(`M${n(from)} ${n(y)}H${n(to)}`),
	});

	return parts.join("");
};
