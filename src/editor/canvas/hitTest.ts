import { drawnCurvesOf, enclosingSurfaces } from "#/doc/display/outlines";
import { type IPosedShape, type IScene } from "#/doc/display/posed";
import { localBoundsOf } from "#/doc/display/reach";
import { stampsOf } from "#/doc/display/stamps";
import { curveOfEdge, isInsidePolygons, nearestOnCurve } from "#/doc/geometry/bezier";
import { paintOfSurface, polygonsOfSurface } from "#/doc/geometry/topology";
import { sharesOfEdge } from "#/doc/geometry/widthProfile";
import { pictureOf, placeAt } from "#/doc/pixels/draw";
import { PILL_STRETCH } from "#/doc/schema/look";
import { type TShape } from "#/doc/schema/shape";
import {
	applyMatrix,
	boundsOf,
	distance,
	EMPTY_BOUNDS,
	type IBounds,
	invert,
	isEmptyBounds,
	lerp,
	multiply,
	scaleOf,
	type TVec,
	unionBounds,
} from "#/lib/math";

/** What's under the pointer inside one shape. */
export type THit =
	| { kind: "point"; shapeId: string; pointId: string }
	| { kind: "handle"; shapeId: string; edgeId: string; end: "a" | "b" }
	| { kind: "edge"; shapeId: string; edgeId: string; t: number }
	| { kind: "surface"; shapeId: string; key: string };

interface IHitOptions {
	/** Points whose curve handles are showing, and so can be grabbed. */
	handlesOf?: Set<string>;
	/** Which surfaces count: every one, only those with a fill, or none. */
	surfaces: "all" | "filled" | "none";
	points: boolean;
	/** False skips edges, for tools that only care about surfaces. */
	edges?: boolean;
}

/** Where a point's curve handle on an edge is, in the shape's own space; null without one. */
export const handlePosition = (posed: IPosedShape, edgeId: string, end: "a" | "b"): TVec | null => {
	const edge = posed.index.edgeById.get(edgeId);
	const point = edge && posed.index.pointById.get(end === "a" ? edge.a : edge.b);
	const handle = end === "a" ? edge?.handleA : edge?.handleB;

	return point && handle ? [point.x + handle[0], point.y + handle[1]] : null;
};

/**
 * What's at a document point in a shape, as it looks now: a point before a handle before an
 * edge before a surface. `reach` is how near counts, in document units.
 */
export const hitInShape = (
	posed: IPosedShape,
	at: TVec,
	reach: number,
	options: IHitOptions,
): THit | null => {
	const { shape, index } = posed;
	const local = applyMatrix(posed.inverse, at);
	const near = reach / (scaleOf(posed.matrix) || 1);
	const shapeId = shape.id;

	if (options.points) {
		let best: { id: string; distance: number } | null = null;

		for (const point of shape.points) {
			const away = distance([point.x, point.y], local);

			// A wide reach (10px): a press just beside a point means the point, not the line under it.
			if (away <= near * 1.7 && (!best || away < best.distance)) {
				best = { id: point.id, distance: away };
			}
		}

		if (best) {
			return { kind: "point", shapeId, pointId: best.id };
		}
	}

	if (options.handlesOf && options.handlesOf.size > 0) {
		for (const edge of shape.edges) {
			for (const end of ["a", "b"] as const) {
				if (!options.handlesOf.has(end === "a" ? edge.a : edge.b)) {
					continue;
				}

				const spot = handlePosition(posed, edge.id, end);

				if (spot && distance(spot, local) <= near * 1.2) {
					return { kind: "handle", shapeId, edgeId: edge.id, end };
				}
			}
		}
	}

	let bestEdge: { id: string; t: number; distance: number } | null = null;

	for (const edge of options.edges === false ? [] : shape.edges) {
		const a = index.pointById.get(edge.a);
		const b = index.pointById.get(edge.b);

		if (!a || !b) {
			continue;
		}

		const found = nearestOnCurve(curveOfEdge(edge, [a.x, a.y], [b.x, b.y]), local);
		const width = edge.isHidden
			? 0
			: (edge.width ?? (shape.stroke.enabled ? shape.stroke.width : 0));
		const share = lerp(...(sharesOfEdge(edge, index.pointById) ?? [1, 1]), found.t);

		if (
			found.distance <= near + (width * share) / 2 &&
			(!bestEdge || found.distance < bestEdge.distance)
		) {
			bestEdge = { id: edge.id, t: found.t, distance: found.distance };
		}
	}

	if (bestEdge) {
		return { kind: "edge", shapeId, edgeId: bestEdge.id, t: bestEdge.t };
	}

	if (options.surfaces !== "none") {
		const { surfaces } = posed.topology;

		// Where edges cross, surfaces lie over each other: the one on top is the last drawn.
		for (const surface of posed.base.crossing ? [...surfaces].reverse() : surfaces) {
			if (
				options.surfaces === "filled" &&
				!paintOfSurface(shape, surface.key) &&
				!isOnPainted(posed, local)
			) {
				continue;
			}

			if (isInsidePolygons(polygonsOfSurface(surface, index), local)) {
				return { kind: "surface", shapeId, key: surface.key };
			}
		}
	}

	return null;
};

/** The pixel of a shape's picture that a place in the shape's own space is on, which can be off the picture. */
export const pixelAt = (shape: TShape, [x, y]: TVec): TVec | null => {
	const box = localBoundsOf(shape);

	return shape.pixels && box.maxX > box.minX && box.maxY > box.minY
		? [
				Math.floor(((x - box.minX) / (box.maxX - box.minX)) * shape.pixels.width),
				Math.floor(((y - box.minY) / (box.maxY - box.minY)) * shape.pixels.height),
			]
		: null;
};

/** Whether a place is on a painted pixel: through an empty one, what's under it is clicked. */
const isOnPainted = ({ shape, pixelFrameId }: IPosedShape, local: TVec) => {
	const at = shape.pixels && pixelAt(shape, local);

	return !!at && !!shape.pixels && placeAt(pictureOf(shape.pixels, pixelFrameId), at) !== null;
};

/** The shape once per copy its symmetry draws, each placed where that copy is. */
export const copiesOfPosed = (posed: IPosedShape): IPosedShape[] =>
	posed.copies.map((copy, i) =>
		i === 0 ? posed : { ...posed, matrix: copy, inverse: invert(copy) },
	);

/** Whether a document point is inside the area a mask lets through. */
const isInsideMask = (mask: IPosedShape, at: TVec) => {
	const surfaces = enclosingSurfaces(mask);

	return mask.copies.some((copy) => {
		const local = applyMatrix(invert(copy), at);

		return surfaces.some((surface) =>
			isInsidePolygons(polygonsOfSurface(surface, mask.index), local),
		);
	});
};

/** Whether a place in a shape's own space is on one of its dots, or as near one as counts. */
const isOnDots = ({ shape: { dots, points } }: IPosedShape, [x, y]: TVec, near: number) => {
	const isPill = dots.shape === "pill";
	const tall = isPill ? dots.size * (dots.stretch ?? PILL_STRETCH) : dots.size;
	// As far as its middle line runs each way, and how far from that it reaches.
	const thin = Math.min(dots.size, tall) / 2;
	const [across, down] = [dots.size / 2 - thin, tall / 2 - thin];

	return points.some(
		(point) =>
			Math.hypot(
				Math.max(Math.abs(point.x - x) - across, 0),
				Math.max(Math.abs(point.y - y) - down, 0),
			) <=
			thin + near,
	);
};

/** Whether a document point is on a shape as drawn: any of its symmetry's copies counts. */
const isOnShape = (posed: IPosedShape, at: TVec, reach: number) => {
	const { shape } = posed;

	// What a mask cuts away can't be picked.
	if (!posed.masks.every((mask) => isInsideMask(mask, at))) {
		return false;
	}

	// A trimmed stroke is picked only where it's drawn.
	const drawn = shape.stroke.enabled ? drawnCurvesOf(shape, posed.index) : null;

	return copiesOfPosed(posed).some((copyPosed) => {
		const isOnDrawnLine = () => {
			const local = applyMatrix(copyPosed.inverse, at);
			const near = reach / (scaleOf(copyPosed.matrix) || 1) + shape.stroke.width / 2;

			return (drawn ?? []).some((curve) => nearestOnCurve(curve, local).distance <= near);
		};

		return (
			hitInShape(copyPosed, at, reach, {
				surfaces: "filled",
				points: false,
				edges: drawn === null,
			}) !== null ||
			(drawn !== null && isOnDrawnLine()) ||
			(shape.dots.enabled &&
				isOnDots(
					copyPosed,
					applyMatrix(copyPosed.inverse, at),
					// As near as a point is taken from.
					(reach * 1.7) / (scaleOf(copyPosed.matrix) || 1),
				))
		);
	});
};

/** The topmost shape at a document point that can be picked: not hidden, not locked. */
export const shapeAt = (scene: IScene, at: TVec, reach: number): IPosedShape | null => {
	for (let i = scene.shapes.length - 1; i >= 0; i--) {
		const posed = scene.shapes[i];

		if (posed.base.isHidden || posed.base.isLocked) {
			continue;
		}

		if (isOnShape(posed, at, reach) || isOnStamps(scene, posed, at, reach)) {
			return posed;
		}
	}

	return null;
};

/** Whether a document point is on one of a shape's stamps: a click there takes the shape. */
const isOnStamps = (scene: IScene, posed: IPosedShape, at: TVec, reach: number) => {
	const stamped = stampsOf(scene, posed);

	// What the line's masks cut away can't be picked.
	if (
		!stamped ||
		stamped.placements.length === 0 ||
		!posed.masks.every((mask) => isInsideMask(mask, at))
	) {
		return false;
	}

	// Only stamps whose box is under the pointer are looked at closely: there can be thousands.
	const box = boundsOfShapes(stamped.members);

	if (isEmptyBounds(box)) {
		return false;
	}

	// Lines reach half their width past the box around their points.
	const pad = Math.max(...stamped.members.map((member) => member.shape.stroke.width / 2));

	return stamped.placements.some((placement) => {
		const [x, y] = applyMatrix(invert(placement), at);
		const near = reach / (scaleOf(placement) || 1) + pad;

		if (x < box.minX - near || x > box.maxX + near || y < box.minY - near || y > box.maxY + near) {
			return false;
		}

		return stamped.members.some((member) =>
			member.copies.some((copy) => {
				const matrix = multiply(placement, copy);
				const moved = { ...member, matrix, inverse: invert(matrix), copies: [matrix], masks: [] };

				return (
					hitInShape(moved, at, reach, {
						surfaces: "filled",
						points: false,
						edges: member.shape.stroke.enabled,
					}) !== null
				);
			}),
		);
	});
};

/** Every shape at a document point that can be picked, the top one first. */
export const shapesAt = (scene: IScene, at: TVec, reach: number): IPosedShape[] =>
	scene.shapes
		.filter(
			(posed) =>
				!posed.base.isHidden &&
				!posed.base.isLocked &&
				(isOnShape(posed, at, reach) || isOnStamps(scene, posed, at, reach)),
		)
		.reverse();

/** The box around a shape on the page, all its symmetry's copies included. */
export const boundsOfShape = (posed: IPosedShape): IBounds => {
	const local = localBoundsOf(posed.shape);

	if (isEmptyBounds(local)) {
		return EMPTY_BOUNDS;
	}

	const corners: TVec[] = [
		[local.minX, local.minY],
		[local.maxX, local.minY],
		[local.maxX, local.maxY],
		[local.minX, local.maxY],
	];

	return boundsOf(
		posed.copies.flatMap((copy) => corners.map((corner) => applyMatrix(copy, corner))),
	);
};

export const boundsOfShapes = (shapes: IPosedShape[]): IBounds =>
	shapes.map(boundsOfShape).reduce(unionBounds, EMPTY_BOUNDS);

/** The box around a shape's stamps, empty when it has none. */
export const boundsOfStamps = (scene: IScene, posed: IPosedShape): IBounds => {
	const stamped = stampsOf(scene, posed);

	if (!stamped || stamped.placements.length === 0) {
		return EMPTY_BOUNDS;
	}

	const box = boundsOfShapes(stamped.members);

	if (isEmptyBounds(box)) {
		return EMPTY_BOUNDS;
	}

	const corners: TVec[] = [
		[box.minX, box.minY],
		[box.maxX, box.minY],
		[box.maxX, box.maxY],
		[box.minX, box.maxY],
	];

	return boundsOf(
		stamped.placements.flatMap((placement) =>
			corners.map((corner) => applyMatrix(placement, corner)),
		),
	);
};

/**
 * The box around everything a shape draws, its stamps too: what a selection box must touch and
 * what Zoom to selection frames. The transform box stays on the shape's own points.
 */
export const drawnBoundsOf = (scene: IScene, posed: IPosedShape): IBounds =>
	unionBounds(boundsOfShape(posed), boundsOfStamps(scene, posed));
