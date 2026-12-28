import {
	applyMatrix,
	degToRad,
	IDENTITY,
	multiply,
	rotation,
	scaling,
	type TMatrix,
	type TVec,
	translation,
} from "#/lib/math";

import { pointInsidePolygons } from "../geometry/bezier";
import { freshTopologyOf, indexShape, polygonsOfSurface } from "../geometry/topology";
import { makeEdge, makePoint, newShape } from "../makers";
import { type TPaint } from "../schema/paint";
import { type TEdge, type TPoint, type TShape } from "../schema/shape";

/**
 * Reading SVG geometry: path data, the basic shapes and `transform` lists become subpaths of
 * straight and cubic pieces, which become a shape's points and edges. No DOM here; walking an
 * SVG file's elements is `editor/importing/importSvg.ts`.
 */

/** One piece of a subpath: to a point, straight or by the two control points of a cubic. */
export interface IPiece {
	to: TVec;
	c1: TVec | null;
	c2: TVec | null;
}

export interface ISubpath {
	start: TVec;
	pieces: IPiece[];
	isClosed: boolean;
}

const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g;

export const numbersIn = (text: string): number[] =>
	(text.match(NUMBER) ?? []).map(Number.parseFloat);

/** An arc as SVG writes it (radii, a turn, two flags, an end point), as cubic pieces. */
const arcPieces = (
	from: TVec,
	radiusX: number,
	radiusY: number,
	turnDegrees: number,
	isLarge: boolean,
	isSweep: boolean,
	to: TVec,
): IPiece[] => {
	let rx = Math.abs(radiusX);
	let ry = Math.abs(radiusY);

	if (rx === 0 || ry === 0 || (from[0] === to[0] && from[1] === to[1])) {
		return [{ to, c1: null, c2: null }];
	}

	const phi = degToRad(turnDegrees);
	const cos = Math.cos(phi);
	const sin = Math.sin(phi);
	const dx = (from[0] - to[0]) / 2;
	const dy = (from[1] - to[1]) / 2;
	const x1 = cos * dx + sin * dy;
	const y1 = -sin * dx + cos * dy;
	// Radii too small to reach are grown until they do.
	const reach = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);

	if (reach > 1) {
		rx *= Math.sqrt(reach);
		ry *= Math.sqrt(reach);
	}

	const top = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
	const bottom = rx * rx * y1 * y1 + ry * ry * x1 * x1;
	const factor = (isLarge === isSweep ? -1 : 1) * Math.sqrt(Math.max(top / bottom, 0));
	const cx1 = (factor * rx * y1) / ry;
	const cy1 = (-factor * ry * x1) / rx;
	const cx = cos * cx1 - sin * cy1 + (from[0] + to[0]) / 2;
	const cy = sin * cx1 + cos * cy1 + (from[1] + to[1]) / 2;
	const angleOfVector = (x: number, y: number) => Math.atan2(y, x);
	const start = angleOfVector((x1 - cx1) / rx, (y1 - cy1) / ry);
	let sweep = angleOfVector((-x1 - cx1) / rx, (-y1 - cy1) / ry) - start;

	if (isSweep && sweep < 0) {
		sweep += Math.PI * 2;
	} else if (!isSweep && sweep > 0) {
		sweep -= Math.PI * 2;
	}

	// A quarter turn at most per cubic keeps it within a hair of the true arc.
	const count = Math.max(Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9), 1);
	const step = sweep / count;
	const handle = (4 / 3) * Math.tan(step / 4);
	const at = (angle: number): TVec => [
		cx + rx * Math.cos(angle) * cos - ry * Math.sin(angle) * sin,
		cy + rx * Math.cos(angle) * sin + ry * Math.sin(angle) * cos,
	];
	const tangent = (angle: number): TVec => [
		-rx * Math.sin(angle) * cos - ry * Math.cos(angle) * sin,
		-rx * Math.sin(angle) * sin + ry * Math.cos(angle) * cos,
	];
	const pieces: IPiece[] = [];

	for (let i = 0; i < count; i++) {
		const a = start + step * i;
		const b = a + step;
		const p0 = at(a);
		const p3 = i === count - 1 ? to : at(b);
		const t0 = tangent(a);
		const t3 = tangent(b);
		pieces.push({
			c1: [p0[0] + t0[0] * handle, p0[1] + t0[1] * handle],
			c2: [p3[0] - t3[0] * handle, p3[1] - t3[1] * handle],
			to: p3,
		});
	}

	return pieces;
};

/** How many numbers each path command takes at a time. */
const ARGUMENT_COUNT: Record<string, number> = {
	M: 2,
	L: 2,
	H: 1,
	V: 1,
	C: 6,
	S: 4,
	Q: 4,
	T: 2,
	A: 7,
	Z: 0,
};

/** An arc's two flags may be written without anything between them and what follows ("a1 1 0 01.5 2"). */
const argumentsOf = (command: string, text: string): number[] => {
	if (command !== "A") {
		return numbersIn(text);
	}

	const values: number[] = [];
	let rest = text;
	const take = (pattern: RegExp) => {
		const match = rest.match(pattern);

		if (!match) {
			return false;
		}

		values.push(Number.parseFloat(match[1]));
		rest = rest.slice(match[0].length);

		return true;
	};
	const number = /^[\s,]*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/;
	const flag = /^[\s,]*([01])/;

	for (;;) {
		const ok =
			take(number) &&
			take(number) &&
			take(number) &&
			take(flag) &&
			take(flag) &&
			take(number) &&
			take(number);

		if (!ok) {
			break;
		}
	}

	return values;
};

/** The `d` of a `<path>`, as subpaths of straight and cubic pieces in absolute coordinates. */
export const parsePathData = (d: string): ISubpath[] => {
	const subpaths: ISubpath[] = [];
	let current: ISubpath | null = null;
	let at: TVec = [0, 0];
	let start: TVec = [0, 0];
	/** The last control point, for the smooth commands that mirror it. */
	let lastCubic: TVec | null = null;
	let lastQuad: TVec | null = null;

	const open = (): ISubpath => {
		if (!current) {
			current = { start: at, pieces: [], isClosed: false };
			subpaths.push(current);
		}

		return current;
	};
	const lineTo = (to: TVec) => {
		open().pieces.push({ to, c1: null, c2: null });
		at = to;
	};
	const cubicTo = (c1: TVec, c2: TVec, to: TVec) => {
		open().pieces.push({ to, c1, c2 });
		at = to;
	};

	for (const match of d.matchAll(/([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g)) {
		const letter = match[1];
		const command = letter.toUpperCase();
		const isRelative = letter !== command;
		const values = argumentsOf(command, match[2]);
		const size = ARGUMENT_COUNT[command];

		if (command === "Z") {
			if (current) {
				(current as ISubpath).isClosed = true;
			}

			at = start;
			current = null;
			lastCubic = null;
			lastQuad = null;
			continue;
		}

		for (let i = 0; i + size <= values.length; i += size) {
			const v = values.slice(i, i + size);
			const point = (x: number, y: number): TVec => (isRelative ? [at[0] + x, at[1] + y] : [x, y]);
			let nextCubic: TVec | null = null;
			let nextQuad: TVec | null = null;

			if (command === "M" && i === 0) {
				at = point(v[0], v[1]);
				start = at;
				current = null;
			} else if (command === "M" || command === "L") {
				// Further pairs after a move are lines.
				lineTo(point(v[0], v[1]));
			} else if (command === "H") {
				lineTo([isRelative ? at[0] + v[0] : v[0], at[1]]);
			} else if (command === "V") {
				lineTo([at[0], isRelative ? at[1] + v[0] : v[0]]);
			} else if (command === "C") {
				const c2 = point(v[2], v[3]);
				cubicTo(point(v[0], v[1]), c2, point(v[4], v[5]));
				nextCubic = c2;
			} else if (command === "S") {
				const c1: TVec = lastCubic ? [2 * at[0] - lastCubic[0], 2 * at[1] - lastCubic[1]] : at;
				const c2 = point(v[0], v[1]);
				cubicTo(c1, c2, point(v[2], v[3]));
				nextCubic = c2;
			} else if (command === "Q" || command === "T") {
				const control: TVec =
					command === "Q"
						? point(v[0], v[1])
						: lastQuad
							? [2 * at[0] - lastQuad[0], 2 * at[1] - lastQuad[1]]
							: at;
				const to = command === "Q" ? point(v[2], v[3]) : point(v[0], v[1]);
				// A quadratic curve as the cubic that draws the same line.
				cubicTo(
					[at[0] + ((control[0] - at[0]) * 2) / 3, at[1] + ((control[1] - at[1]) * 2) / 3],
					[to[0] + ((control[0] - to[0]) * 2) / 3, to[1] + ((control[1] - to[1]) * 2) / 3],
					to,
				);
				nextQuad = control;
			} else if (command === "A") {
				const to = point(v[5], v[6]);
				const from = at;

				for (const piece of arcPieces(from, v[0], v[1], v[2], v[3] === 1, v[4] === 1, to)) {
					open().pieces.push(piece);
				}

				at = to;
			}

			lastCubic = nextCubic;
			lastQuad = nextQuad;
		}
	}

	return subpaths.filter((subpath) => subpath.pieces.length > 0);
};

/** An ellipse as four cubic quarter turns. */
export const ellipseSubpath = (cx: number, cy: number, rx: number, ry: number): ISubpath => {
	const k = 0.5522847498;

	return {
		start: [cx + rx, cy],
		isClosed: true,
		pieces: [
			{ c1: [cx + rx, cy + ry * k], c2: [cx + rx * k, cy + ry], to: [cx, cy + ry] },
			{ c1: [cx - rx * k, cy + ry], c2: [cx - rx, cy + ry * k], to: [cx - rx, cy] },
			{ c1: [cx - rx, cy - ry * k], c2: [cx - rx * k, cy - ry], to: [cx, cy - ry] },
			{ c1: [cx + rx * k, cy - ry], c2: [cx + rx, cy - ry * k], to: [cx + rx, cy] },
		],
	};
};

/** A rectangle, with rounded corners when it has radii. */
export const rectSubpath = (
	x: number,
	y: number,
	width: number,
	height: number,
	radiusX = 0,
	radiusY = radiusX,
): ISubpath => {
	const rx = Math.min(Math.max(radiusX, 0), width / 2);
	const ry = Math.min(Math.max(radiusY, 0), height / 2);

	if (rx === 0 || ry === 0) {
		return {
			start: [x, y],
			isClosed: true,
			pieces: [
				{ to: [x + width, y], c1: null, c2: null },
				{ to: [x + width, y + height], c1: null, c2: null },
				{ to: [x, y + height], c1: null, c2: null },
			],
		};
	}

	const d = [
		`M${x + rx} ${y}`,
		`H${x + width - rx}`,
		`A${rx} ${ry} 0 0 1 ${x + width} ${y + ry}`,
		`V${y + height - ry}`,
		`A${rx} ${ry} 0 0 1 ${x + width - rx} ${y + height}`,
		`H${x + rx}`,
		`A${rx} ${ry} 0 0 1 ${x} ${y + height - ry}`,
		`V${y + ry}`,
		`A${rx} ${ry} 0 0 1 ${x + rx} ${y}`,
		"Z",
	].join(" ");

	return parsePathData(d)[0];
};

/** Points joined by straight lines: a `<polyline>`, a `<polygon>` or a `<line>`. */
export const polySubpath = (spots: TVec[], isClosed: boolean): ISubpath | null =>
	spots.length < 2
		? null
		: {
				start: spots[0],
				isClosed,
				pieces: spots.slice(1).map((to) => ({ to, c1: null, c2: null })),
			};

/** A `transform` attribute ("translate(4 2) rotate(45)") as one matrix. */
export const parseTransform = (text: string): TMatrix => {
	let matrix = IDENTITY;

	for (const match of text.matchAll(/(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g)) {
		const v = numbersIn(match[2]);
		let next: TMatrix = IDENTITY;

		switch (match[1]) {
			case "matrix":
				if (v.length >= 6) {
					next = [v[0], v[1], v[2], v[3], v[4], v[5]];
				}

				break;
			case "translate":
				next = translation(v[0] ?? 0, v[1] ?? 0);
				break;
			case "scale":
				next = scaling(v[0] ?? 1, v[1] ?? v[0] ?? 1);
				break;
			case "rotate": {
				const turn = rotation(degToRad(v[0] ?? 0));
				next =
					v.length >= 3
						? multiply(translation(v[1], v[2]), multiply(turn, translation(-v[1], -v[2])))
						: turn;
				break;
			}
			case "skewX":
				next = [1, 0, Math.tan(degToRad(v[0] ?? 0)), 1, 0, 0];
				break;
			case "skewY":
				next = [1, Math.tan(degToRad(v[0] ?? 0)), 0, 1, 0, 0];
				break;
		}

		// Written left to right, the last one applies to the geometry first.
		matrix = multiply(matrix, next);
	}

	return matrix;
};

export const transformSubpath = (subpath: ISubpath, matrix: TMatrix): ISubpath => ({
	start: applyMatrix(matrix, subpath.start),
	isClosed: subpath.isClosed,
	pieces: subpath.pieces.map((piece) => ({
		to: applyMatrix(matrix, piece.to),
		c1: piece.c1 && applyMatrix(matrix, piece.c1),
		c2: piece.c2 && applyMatrix(matrix, piece.c2),
	})),
});

/** A subpath as a polygon, its curves cut into short straight pieces. */
export const flattenSubpath = (subpath: ISubpath, piecesPerCurve = 12): TVec[] => {
	const spots: TVec[] = [subpath.start];
	let from = subpath.start;

	for (const piece of subpath.pieces) {
		if (piece.c1 && piece.c2) {
			for (let i = 1; i <= piecesPerCurve; i++) {
				const t = i / piecesPerCurve;
				const u = 1 - t;
				spots.push([
					u * u * u * from[0] +
						3 * u * u * t * piece.c1[0] +
						3 * u * t * t * piece.c2[0] +
						t * t * t * piece.to[0],
					u * u * u * from[1] +
						3 * u * u * t * piece.c1[1] +
						3 * u * t * t * piece.c2[1] +
						t * t * t * piece.to[1],
				]);
			}
		} else {
			spots.push(piece.to);
		}

		from = piece.to;
	}

	return spots;
};

/** How many times polygons wind around a point: what SVG's `nonzero` fill rule asks. */
export const windingNumber = (polygons: TVec[][], p: TVec) => {
	let winding = 0;

	for (const polygon of polygons) {
		for (let i = 0; i < polygon.length; i++) {
			const a = polygon[i];
			const b = polygon[(i + 1) % polygon.length];
			const side = (b[0] - a[0]) * (p[1] - a[1]) - (p[0] - a[0]) * (b[1] - a[1]);

			if (a[1] <= p[1] && b[1] > p[1] && side > 0) {
				winding += 1;
			} else if (a[1] > p[1] && b[1] <= p[1] && side < 0) {
				winding -= 1;
			}
		}
	}

	return winding;
};

interface INetworkOptions {
	/** Open subpaths get a hidden edge back to their start, so what they enclose is a surface. */
	closesOpenSubpaths: boolean;
}

/**
 * Subpaths as a shape's points and edges. Pieces that end where the subpath began join its
 * first point rather than making a second one on top of it.
 */
export const networkOfSubpaths = (subpaths: ISubpath[], options: INetworkOptions) => {
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	const isSame = (a: TVec, b: TVec) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;

	for (const subpath of subpaths) {
		const first = makePoint(subpath.start);
		points.push(first);
		let last = first;
		let lastAt = subpath.start;
		subpath.pieces.forEach((piece, i) => {
			const isLast = i === subpath.pieces.length - 1;
			const isStraight = !piece.c1 || !piece.c2;

			if (isStraight && isSame(piece.to, lastAt)) {
				return;
			}

			const endsAtStart = isLast && isSame(piece.to, subpath.start) && subpath.pieces.length > 1;
			const next = endsAtStart ? first : makePoint(piece.to);

			if (!endsAtStart) {
				points.push(next);
			}

			edges.push(
				makeEdge(
					last.id,
					next.id,
					piece.c1 && piece.c2 ? [piece.c1[0] - lastAt[0], piece.c1[1] - lastAt[1]] : null,
					piece.c1 && piece.c2 ? [piece.c2[0] - piece.to[0], piece.c2[1] - piece.to[1]] : null,
				),
			);
			last = next;
			lastAt = piece.to;
		});
		// Two points have one line between them: there's nothing to close.
		const hasRoom = points.length - points.indexOf(first) > 2;

		if (last !== first && hasRoom && (subpath.isClosed || options.closesOpenSubpaths)) {
			const closing = makeEdge(last.id, first.id);
			closing.isHidden = !subpath.isClosed;
			edges.push(closing);
		}
	}

	// A curve from a point back to itself (a full circle in one piece) can't be an edge.
	return { points, edges: edges.filter((edge) => edge.a !== edge.b) };
};

/**
 * Fills a shape made from subpaths the way their fill rule says: a ring is one path with a
 * hole in it: the fill is the shape's own, and the surfaces the rule calls outside are kept
 * empty.
 */
export const fillByRule = (
	shape: TShape,
	subpaths: ISubpath[],
	fill: TPaint,
	isEvenOdd: boolean,
) => {
	const outlines = subpaths.map((subpath) => flattenSubpath(subpath));
	const index = indexShape(shape);
	const surfaces = freshTopologyOf(shape).surfaces;
	const inside = surfaces.filter((surface) => {
		const spot = pointInsidePolygons(polygonsOfSurface(surface, index));

		if (!spot) {
			return true;
		}

		const winding = windingNumber(outlines, spot);

		return isEvenOdd ? Math.abs(winding) % 2 === 1 : winding !== 0;
	});
	// One fill for the shape, with the surfaces the rule calls outside kept empty.
	shape.fill = fill;
	const filled = new Set(inside.map((surface) => surface.key));

	for (const surface of surfaces) {
		if (!filled.has(surface.key)) {
			shape.surfaces[surface.key] = null;
		}
	}
};

/** A filled shape with no line from path data: a letter's outline, say. Null when it draws nothing. */
export const filledShapeFromPathData = (d: string, name: string, fill: TPaint): TShape | null => {
	const subpaths = parsePathData(d);
	const { points, edges } = networkOfSubpaths(subpaths, { closesOpenSubpaths: true });

	if (edges.length === 0) {
		return null;
	}

	let minX = Number.POSITIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;

	for (const point of points) {
		minX = Math.min(minX, point.x);
		minY = Math.min(minY, point.y);
		maxX = Math.max(maxX, point.x);
		maxY = Math.max(maxY, point.y);
	}

	const shape = newShape({ name, points, edges, origin: [(minX + maxX) / 2, (minY + maxY) / 2] });
	shape.stroke.enabled = false;
	fillByRule(shape, subpaths, fill, false);

	return shape;
};
