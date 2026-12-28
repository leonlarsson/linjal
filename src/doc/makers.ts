import { TAU, type TVec } from "#/lib/math";

import { newId } from "./ids";
import { DocSchema, type TDoc, type TGroup } from "./schema";
import { type TDots, type TGlow, type TStroke } from "./schema/look";
import { type TPaint } from "./schema/paint";
import { ShapeSchema, type TEdge, type TPoint, type TShape, type TStamps } from "./schema/shape";
import { ColorSchema } from "./schema/values";

/** The look new shapes are drawn with: what the tools are "loaded" with. */
export interface IBrush {
	stroke: TStroke;
	fill: TPaint | null;
	glow: TGlow;
	dots: TDots;
	stamps: TStamps;
}

export const DEFAULT_BRUSH: IBrush = {
	stroke: ShapeSchema.shape.stroke.parse({}),
	fill: null,
	glow: ShapeSchema.shape.glow.parse({}),
	dots: ShapeSchema.shape.dots.parse({}),
	stamps: ShapeSchema.shape.stamps.parse({}),
};

export const newDoc = (partial: Partial<TDoc> = {}): TDoc =>
	DocSchema.parse({ id: newId(), ...partial });

/**
 * `newDoc()` with its shapes as they were made, not read through the schema again, which copies
 * every point of them: what's kept of a shape (its surfaces, its paths) is then found again too.
 */
export const newDocOf = ({ shapes = [], ...rest }: Partial<TDoc>): TDoc => ({
	...newDoc(rest),
	shapes,
});

export type TShapeInput = Partial<Omit<TShape, "id">>;

export const newShape = (partial: TShapeInput = {}): TShape =>
	ShapeSchema.parse({ id: newId(), ...partial });

/** Whether an amount is left out, or from 0 to the most it may be. */
const isNoneOrWithin = (amount: number | null, most: number) =>
	amount === null || (typeof amount === "number" && amount >= 0 && amount <= most);

/** Whether a point is all the schema wants of it, as `makePoint()` makes one, and nothing more. */
const isWholePoint = (point: TPoint) => {
	let keys = 0;

	for (const _ in point) {
		keys += 1;
	}

	return (
		keys === (point.widthShare === undefined ? 5 : 6) &&
		typeof point.id === "string" &&
		Number.isFinite(point.x) &&
		Number.isFinite(point.y) &&
		typeof point.isDot === "boolean" &&
		isNoneOrWithin(point.cornerRadius, 10000) &&
		(point.widthShare === undefined || isNoneOrWithin(point.widthShare, 1))
	);
};

const isWholeHandle = (handle: TVec | null) =>
	handle === null ||
	(handle?.length === 2 && Number.isFinite(handle[0]) && Number.isFinite(handle[1]));

/** The color last found to be one: edges with colors of their own come in runs of the same. */
let lastWholeColor = "#000000";

const isWholeColor = (color: string) => {
	if (color !== lastWholeColor) {
		if (!ColorSchema.safeParse(color).success) {
			return false;
		}

		lastWholeColor = color;
	}

	return true;
};

/** Whether an edge is, as `makeEdge()` makes one. */
const isWholeEdge = (edge: TEdge) => {
	let keys = 0;

	for (const _ in edge) {
		keys += 1;
	}

	return (
		keys === 8 &&
		typeof edge.id === "string" &&
		typeof edge.a === "string" &&
		typeof edge.b === "string" &&
		isWholeHandle(edge.handleA) &&
		isWholeHandle(edge.handleB) &&
		(edge.color === null || isWholeColor(edge.color)) &&
		isNoneOrWithin(edge.width, 200) &&
		typeof edge.isHidden === "boolean"
	);
};

/**
 * `newShape()` for a shape whose points and edges were made for it alone, as a pattern's are: it
 * takes them as they are. Read through the schema, thousands of them were each checked by it and
 * copied, which was a tenth of making a pattern. Anything the schema would change goes through it.
 */
export const newShapeOf = ({ points = [], edges = [], ...rest }: TShapeInput): TShape =>
	points.every(isWholePoint) && edges.every(isWholeEdge)
		? { ...newShape(rest), points, edges }
		: newShape({ points, edges, ...rest });

export const makeGroup = (name: string, rest: Partial<Omit<TGroup, "name">> = {}): TGroup => ({
	id: newId(),
	name,
	parentId: null,
	isClipped: false,
	opacity: 1,
	blend: "normal",
	transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
	effects: [],
	follow: null,
	pattern: null,
	...rest,
});

export const makePoint = (at: TVec, isDot = false): TPoint => ({
	id: newId(),
	x: at[0],
	y: at[1],
	isDot,
	cornerRadius: null,
});

export const makeEdge = (
	a: string,
	b: string,
	handleA: TVec | null = null,
	handleB: TVec | null = null,
): TEdge => ({ id: newId(), a, b, handleA, handleB, color: null, width: null, isHidden: false });

/** Points joined one after another, and back to the first when `isClosed`. */
export const polylineParts = (spots: TVec[], isClosed: boolean) => {
	const points = spots.map((spot) => makePoint(spot));
	const edges: TEdge[] = [];

	for (let i = 1; i < points.length; i++) {
		edges.push(makeEdge(points[i - 1].id, points[i].id));
	}

	if (isClosed && points.length > 2) {
		edges.push(makeEdge(points[points.length - 1].id, points[0].id));
	}

	return { points, edges };
};

const centerOfSpots = (spots: TVec[]): TVec => {
	const xs = spots.map((spot) => spot[0]);
	const ys = spots.map((spot) => spot[1]);

	return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
};

export const polylineShape = (spots: TVec[], isClosed: boolean, rest: TShapeInput = {}) =>
	newShape({
		name: isClosed ? "Outline" : "Line",
		...polylineParts(spots, isClosed),
		origin: centerOfSpots(spots),
		...rest,
	});

export const rectShape = (
	x: number,
	y: number,
	width: number,
	height: number,
	rest: TShapeInput = {},
) =>
	polylineShape(
		[
			[x, y],
			[x + width, y],
			[x + width, y + height],
			[x, y + height],
		],
		true,
		{ name: "Rectangle", ...rest },
	);

/** How far a quarter circle's handles reach, as a share of its radius. */
const QUARTER = 0.5522847498;

export const ellipseShape = (
	cx: number,
	cy: number,
	radiusX: number,
	radiusY: number,
	rest: TShapeInput = {},
) => {
	const points = [
		makePoint([cx + radiusX, cy]),
		makePoint([cx, cy + radiusY]),
		makePoint([cx - radiusX, cy]),
		makePoint([cx, cy - radiusY]),
	];
	const kx = radiusX * QUARTER;
	const ky = radiusY * QUARTER;
	const edges = [
		makeEdge(points[0].id, points[1].id, [0, ky], [kx, 0]),
		makeEdge(points[1].id, points[2].id, [-kx, 0], [0, ky]),
		makeEdge(points[2].id, points[3].id, [0, -ky], [-kx, 0]),
		makeEdge(points[3].id, points[0].id, [kx, 0], [0, -ky]),
	];

	return newShape({ name: "Ellipse", points, edges, origin: [cx, cy], ...rest });
};

interface IPolygonOptions {
	cornerCount: number;
	/** For a star: how far in the inner corners sit, as a share of the radius. Null is a plain polygon. */
	innerRadiusShare: number | null;
	/** Lines from the middle to every corner, so each slice is a surface of its own. */
	hasSpokes: boolean;
	/** Turned by this many radians; 0 puts a corner straight up. */
	turn?: number;
}

export const polygonShape = (
	cx: number,
	cy: number,
	radiusX: number,
	radiusY: number,
	{ cornerCount, innerRadiusShare, hasSpokes, turn = 0 }: IPolygonOptions,
	rest: TShapeInput = {},
) => {
	const count = innerRadiusShare === null ? cornerCount : cornerCount * 2;
	const spots: TVec[] = [];

	for (let i = 0; i < count; i++) {
		const angle = -Math.PI / 2 + turn + (i * TAU) / count;
		const reach = innerRadiusShare !== null && i % 2 === 1 ? innerRadiusShare : 1;
		spots.push([cx + Math.cos(angle) * radiusX * reach, cy + Math.sin(angle) * radiusY * reach]);
	}

	const { points, edges } = polylineParts(spots, true);

	if (hasSpokes) {
		const middle = makePoint([cx, cy]);
		edges.push(...points.map((point) => makeEdge(middle.id, point.id)));
		points.push(middle);
	}

	return newShape({
		name: innerRadiusShare === null ? "Polygon" : "Star",
		points,
		edges,
		origin: [cx, cy],
		...rest,
	});
};

/** A grid of cells: every cell is a surface, optionally cut corner to corner into two. */
export const gridShape = (
	x: number,
	y: number,
	width: number,
	height: number,
	columnCount: number,
	rowCount: number,
	hasDiagonals: boolean,
	rest: TShapeInput = {},
) => {
	const points: TPoint[][] = [];

	for (let row = 0; row <= rowCount; row++) {
		points.push([]);

		for (let column = 0; column <= columnCount; column++) {
			points[row].push(
				makePoint([x + (width * column) / columnCount, y + (height * row) / rowCount]),
			);
		}
	}

	const edges: TEdge[] = [];

	for (let row = 0; row <= rowCount; row++) {
		for (let column = 0; column <= columnCount; column++) {
			if (column < columnCount) {
				edges.push(makeEdge(points[row][column].id, points[row][column + 1].id));
			}

			if (row < rowCount) {
				edges.push(makeEdge(points[row][column].id, points[row + 1][column].id));
			}

			if (hasDiagonals && row < rowCount && column < columnCount) {
				// Alternating, so the triangles make diamonds rather than all leaning one way.
				edges.push(
					(row + column) % 2 === 0
						? makeEdge(points[row][column].id, points[row + 1][column + 1].id)
						: makeEdge(points[row][column + 1].id, points[row + 1][column].id),
				);
			}
		}
	}

	return newShape({
		name: "Grid",
		points: points.flat(),
		edges,
		origin: [x + width / 2, y + height / 2],
		...rest,
	});
};
