import {
	applyMatrix,
	boundsOf,
	EMPTY_BOUNDS,
	type IBounds,
	IDENTITY,
	invert,
	isEmptyBounds,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import { type TPath, transformPath } from "../geometry/path";
import { walkPlainLines } from "../geometry/plainLines";
import { type IShapeIndex, pathOfSurface, polygonsOfSurface } from "../geometry/topology";
import { spanOfPaint } from "../look/paint";
import { type TEdge, type TPoint, type TShape } from "../schema/shape";

import { type IDrawItem } from "./drawList";
import { enclosingSurfaces } from "./outlines";
import { type IPosedShape } from "./posed";

/** The box a path reaches in the document, through a matrix, as [minX, minY, maxX, maxY]. */
export const reachOfPath = (path: TPath, [a, b, c, d, e, f]: TMatrix, pad: number) => {
	let minX = Number.POSITIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;
	const include = (px: number, py: number, radius = 0) => {
		const x = a * px + c * py + e;
		const y = b * px + d * py + f;
		const reach = radius * Math.hypot(a, b);
		minX = Math.min(minX, x - reach);
		minY = Math.min(minY, y - reach);
		maxX = Math.max(maxX, x + reach);
		maxY = Math.max(maxY, y + reach);
	};

	for (const segment of path) {
		if (segment[0] === "M" || segment[0] === "L") {
			include(segment[1], segment[2]);
		} else if (segment[0] === "C") {
			include(segment[1], segment[2]);
			include(segment[3], segment[4]);
			include(segment[5], segment[6]);
		} else if (segment[0] === "O") {
			include(segment[1], segment[2], segment[3]);
		} else if (segment[0] === "D") {
			const [, outline, size, spots, height = size] = segment;
			// A square's corners are farther out than its sides, however it's turned.
			const radius = (Math.max(size, height) / 2) * (outline === "square" ? Math.SQRT2 : 1);

			for (let i = 0; i < spots.length; i += 2) {
				include(spots[i], spots[i + 1], radius);
			}
		} else if (segment[0] === "R") {
			const [, rows] = segment;

			for (let i = 0; i < rows.length; i += 3) {
				include(rows[i], rows[i + 2]);
				include(rows[i + 1], rows[i + 2]);
			}
		}
	}

	return [minX - pad, minY - pad, maxX + pad, maxY + pad];
};

/** The box every one of the masks lies in, in the document, as [minX, minY, maxX, maxY]. */
const clipBoxOf = (clips: TPath[]) =>
	clips
		.map((clip) => reachOfPath(clip, IDENTITY, 0))
		.reduce((box, next) => [
			Math.max(box[0], next[0]),
			Math.max(box[1], next[1]),
			Math.min(box[2], next[2]),
			Math.min(box[3], next[3]),
		]);

/** Where in a shape's own space a mask lets anything show: the clips' box, padded, taken back through each copy's matrix. */
export const reachInShape = (clips: TPath[], copies: TMatrix[], pad: number): IBounds => {
	const [left, top, right, bottom] = clipBoxOf(clips);

	if (left > right || top > bottom) {
		return EMPTY_BOUNDS;
	}

	return boundsOf(
		copies.flatMap((matrix) => {
			const back = invert(matrix);

			return [
				[left - pad, top - pad],
				[right + pad, top - pad],
				[right + pad, bottom + pad],
				[left - pad, bottom + pad],
			].map((corner) => applyMatrix(back, corner as TVec));
		}),
	);
};

/**
 * What of a masked shape can show at all: the items that reach into the box every mask lies in.
 * A band sweeping over a mesh of thousands of facets then draws only those under it.
 */
export const withinClips = (items: IDrawItem[], clips: TPath[], glowRadius: number) => {
	const [left, top, right, bottom] = clipBoxOf(clips);

	if (left > right || top > bottom) {
		return [];
	}

	return items.filter((item) => {
		// A line's width and the glow reach past the path itself.
		const pad =
			(item.stroke?.width ?? 0) * Math.hypot(item.matrix[0], item.matrix[1]) + glowRadius * 2 + 2;
		const [minX, minY, maxX, maxY] = reachOfPath(item.clip ?? item.path, item.matrix, pad);

		return maxX >= left && minX <= right && maxY >= top && minY <= bottom;
	});
};

const maskPaths = new WeakMap<IPosedShape, TPath>();

/** The area a mask lets through, as one path in the document's space (even-odd). */
export const maskPathOf = (mask: IPosedShape): TPath => {
	let path = maskPaths.get(mask);

	if (!path) {
		const own = enclosingSurfaces(mask).flatMap((surface) => pathOfSurface(surface, mask.index));
		path = mask.copies.flatMap((matrix) => transformPath(own, matrix));
		maskPaths.set(mask, path);
	}

	return path;
};

/** The box around a shape's points and curve handles, in its own space. */
export const localBoundsOf = (
	shape: Pick<TShape, "points" | "edges">,
	isPlain = false,
): IBounds => {
	const { points, edges } = shape;
	let { minX, minY, maxX, maxY } = EMPTY_BOUNDS;
	const take = (x: number, y: number) => {
		minX = Math.min(minX, x);
		minY = Math.min(minY, y);
		maxX = Math.max(maxX, x);
		maxY = Math.max(maxY, y);
	};

	for (const point of points) {
		take(point.x, point.y);
	}

	const takeHandles = (
		{ handleA, handleB }: TEdge,
		a: TPoint | undefined,
		b: TPoint | undefined,
	) => {
		if (a && handleA) {
			take(a.x + handleA[0] / 1.5, a.y + handleA[1] / 1.5);
		}

		if (b && handleB) {
			take(b.x + handleB[0] / 1.5, b.y + handleB[1] / 1.5);
		}
	};

	if (isPlain) {
		walkPlainLines(shape, (_curve, edge, from) => {
			takeHandles(edges[edge], points[from], points[from + 1]);
		});

		return { minX, minY, maxX, maxY };
	}

	let pointById: Map<string, TPoint> | null = null;

	for (const edge of edges) {
		if (edge.handleA || edge.handleB) {
			pointById ??= new Map(points.map((point) => [point.id, point]));
			takeHandles(edge, pointById.get(edge.a), pointById.get(edge.b));
		}
	}

	return { minX, minY, maxX, maxY };
};

export const unionOf = (polygons: TVec[][]) => boundsOf(polygons.flat());

/**
 * The box a paint is laid across, in the shape's own space: one surface's own fill
 * (`surfaceKey`), or the shape's fill (null), which spans the whole shape or, fitted to each
 * surface, is shown on the first surface it fills. Null when there's nothing there to fill.
 */
export const paintBoxOf = (
	{ shape, topology, index }: IPosedShape,
	surfaceKey: string | null,
): IBounds | null => {
	const paint = surfaceKey === null ? shape.fill : shape.surfaces[surfaceKey];
	const shapeBox = localBoundsOf(shape);

	if (!paint || isEmptyBounds(shapeBox)) {
		return null;
	}

	if (spanOfPaint(paint) === "shape") {
		return shapeBox;
	}

	const surface =
		surfaceKey === null
			? topology.surfaces.find((one) => !(one.key in shape.surfaces))
			: topology.surfaces.find((one) => one.key === surfaceKey);

	return surface ? unionOf(polygonsOfSurface(surface, index)) : shapeBox;
};

/** Whether a shape is the box of its points and nothing else: a rectangle lying straight, no corner rounded. */
export const isPlainBox = ({ points, edges }: TShape, { corners }: IShapeIndex, box: IBounds) =>
	!corners &&
	points.length === 4 &&
	edges.length === 4 &&
	edges.every(({ handleA, handleB }) => !handleA && !handleB) &&
	points.every(
		({ x, y }) => (x === box.minX || x === box.maxX) && (y === box.minY || y === box.maxY),
	);
