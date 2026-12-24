import { round, type TVec } from "#/lib/math";

/**
 * A path as the display list keeps it: move, line, cubic curve, close, and "O", a whole circle
 * by its centre and radius (dots and halftones are thousands of them, so it gets its own letter).
 * "D" is many marks alike: their outline, how large they are, and where each one's middle is, two
 * numbers a mark in one array, so a picture of twenty thousand specks is one entry, light to
 * keep and quick to hand from a worker to the page. "R" is many level lines (pixel art's rows),
 * three numbers a line: where it starts and ends across, and how far down it is.
 */
export type TMarkOutline = "circle" | "square" | "diamond" | "cross";

export type TSegment =
	| ["M", number, number]
	| ["L", number, number]
	| ["C", number, number, number, number, number, number]
	| ["Z"]
	| ["O", number, number, number]
	| ["D", TMarkOutline, number, Float64Array]
	| ["R", Float32Array];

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

/** The outline of one mark, `size` across, round its middle. */
export const markPath = (outline: TMarkOutline, x: number, y: number, size: number): TPath => {
	const r = size / 2;
	switch (outline) {
		case "circle":
			return [["O", x, y, r]];
		case "square":
			return rectPath(x - r, y - r, size, size);
		case "diamond":
			return [["M", x, y - r], ["L", x + r, y], ["L", x, y + r], ["L", x - r, y], ["Z"]];
		case "cross":
			return [
				["M", x - r, y],
				["L", x + r, y],
				["M", x, y - r],
				["L", x, y + r],
			];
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
				const [, outline, size, spots] = segment;
				return Array.from({ length: spots.length / 2 }, (_, i) =>
					markPath(outline, spots[i * 2], spots[i * 2 + 1], size),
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

/** The path as an SVG `d` attribute. */
export const pathToSvg = (path: TPath, decimals = 2) => {
	const n = (value: number) => String(round(value, decimals));
	const parts: string[] = [];
	for (const segment of path) {
		switch (segment[0]) {
			case "M":
			case "L":
				parts.push(`${segment[0]}${n(segment[1])} ${n(segment[2])}`);
				break;
			case "C":
				parts.push(
					`C${n(segment[1])} ${n(segment[2])} ${n(segment[3])} ${n(segment[4])} ${n(segment[5])} ${n(segment[6])}`,
				);
				break;
			case "Z":
				parts.push("Z");
				break;
			case "O": {
				const [, cx, cy, r] = segment;
				parts.push(
					`M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`,
				);
				break;
			}
			case "D": {
				const [, outline, size, spots] = segment;
				for (let i = 0; i < spots.length; i += 2) {
					// A square in one stroke of the pen: a picture can hold thousands.
					parts.push(
						outline === "square"
							? `M${n(spots[i] - size / 2)} ${n(spots[i + 1] - size / 2)}h${n(size)}v${n(size)}h${n(-size)}Z`
							: pathToSvg(markPath(outline, spots[i], spots[i + 1], size), decimals),
					);
				}
				break;
			}
			case "R": {
				const [, rows] = segment;
				for (let i = 0; i < rows.length; i += 3) {
					parts.push(`M${n(rows[i])} ${n(rows[i + 2])}H${n(rows[i + 1])}`);
				}
				break;
			}
		}
	}
	return parts.join("");
};
