import { applyMatrix, boundsOf, centerOf, type IBounds, type TVec, unionBounds } from "#/lib/math";

import { tracksOfShape } from "../animation/pose";
import { matrixOfShape } from "../display/posed";
import { localBoundsOf } from "../display/reach";
import { curveOfEdge, flattenCurve, isInsidePolygons } from "../geometry/bezier";
import { isMask } from "../groups";
import { gradientAxisOf } from "../look/paint/gradients";
import { makeGroup } from "../makers";
import { type TDoc, type TGroup } from "../schema";
import { type TPaint } from "../schema/paint";
import { type TShape } from "../schema/shape";

/** A shape cut into its pieces for a motion: they're drawn in its place while the motion is there. */
export interface ICut {
	shapeId: string;
	group: TGroup;
	pieces: TShape[];
}

/** Longer runs of pieces than this stay one shape: each piece is a shape with keyframes of its own. */
const MOST_PIECES = 120;

export const areaOf = (box: IBounds) =>
	Math.max(box.maxX - box.minX, 0) * Math.max(box.maxY - box.minY, 0);

export const overlapOf = (a: IBounds, b: IBounds) =>
	Math.max(Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX), 0) *
	Math.max(Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY), 0);

/**
 * Whether two things lie on each other or across each other, so moving one alone would take them apart.
 * A corner that just reaches over the other doesn't.
 */
export const holdTogether = (a: IBounds, b: IBounds, share: number) => {
	const across = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
	const down = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);

	if (across <= 0 || down <= 0) {
		return false;
	}

	const isCrossed =
		across > 0.8 * Math.min(a.maxX - a.minX, b.maxX - b.minX) &&
		down > 0.8 * Math.min(a.maxY - a.minY, b.maxY - b.minY);

	return isCrossed || across * down > share * Math.min(areaOf(a), areaOf(b));
};

/** Whether things lie beside each other rather than on each other: letters in a word, birds in a sky. */
export const areApart = (boxes: IBounds[]) => {
	const sorted = [...boxes].sort((a, b) => a.minX - b.minX);

	return sorted.every((box, i) => {
		for (let j = i + 1; j < sorted.length && sorted[j].minX < box.maxX; j++) {
			if (holdTogether(box, sorted[j], 0.3)) {
				return false;
			}
		}

		return true;
	});
};

interface IPiece {
	pointIds: Set<string>;
	outlines: TVec[][];
	box: IBounds;
}

const unionFind = (count: number) => {
	const parent = Array.from({ length: count }, (_, i) => i);
	const rootOf = (i: number): number => {
		let at = i;

		while (parent[at] !== at) {
			parent[at] = parent[parent[at]];
			at = parent[at];
		}

		return at;
	};

	return {
		rootOf,
		join: (a: number, b: number) => {
			parent[rootOf(a)] = rootOf(b);
		},
	};
};

const isMarkOf = (small: IBounds, large: IBounds) => {
	if (areaOf(small) > 0.4 * areaOf(large)) {
		return false;
	}

	const across = Math.min(small.maxX, large.maxX) - Math.max(small.minX, large.minX);
	const gap = Math.max(small.minY - large.maxY, large.minY - small.maxY);

	return (
		across >= 0.5 * Math.min(small.maxX - small.minX, large.maxX - large.minX) &&
		gap < 0.35 * (large.maxY - large.minY)
	);
};

const piecesOf = (shape: TShape): IPiece[] => {
	const place = new Map(shape.points.map((point, i) => [point.id, i]));
	const { rootOf, join } = unionFind(shape.points.length);

	for (const edge of shape.edges) {
		const a = place.get(edge.a);
		const b = place.get(edge.b);

		if (a !== undefined && b !== undefined) {
			join(a, b);
		}
	}

	const pointById = new Map(shape.points.map((point) => [point.id, point]));
	const byRoot = new Map<number, IPiece>();

	for (const edge of shape.edges) {
		const a = pointById.get(edge.a);
		const b = pointById.get(edge.b);

		if (!a || !b) {
			continue;
		}

		const root = rootOf(place.get(edge.a) ?? 0);
		let piece = byRoot.get(root);

		if (!piece) {
			piece = { pointIds: new Set(), outlines: [[]], box: boundsOf([]) };
			byRoot.set(root, piece);
		}

		piece.pointIds.add(a.id).add(b.id);
		piece.outlines[0].push(...flattenCurve(curveOfEdge(edge, [a.x, a.y], [b.x, b.y]), 8));
	}

	const loose = [...byRoot.values()];

	for (const piece of loose) {
		piece.box = boundsOf(piece.outlines[0]);
	}

	const groups = unionFind(loose.length);
	loose.forEach((one, i) => {
		loose.forEach((other, j) => {
			if (i === j || areaOf(one.box) > areaOf(other.box)) {
				return;
			}

			const isInside =
				overlapOf(one.box, other.box) > 0.98 * areaOf(one.box) &&
				isInsidePolygons(other.outlines, one.outlines[0][0]);

			if (isInside || isMarkOf(one.box, other.box)) {
				groups.join(i, j);
			}
		});
	});
	const joined = new Map<number, IPiece>();
	loose.forEach((piece, i) => {
		const root = groups.rootOf(i);
		const known = joined.get(root);
		joined.set(
			root,
			known
				? {
						pointIds: new Set([...known.pointIds, ...piece.pointIds]),
						outlines: [...known.outlines, ...piece.outlines],
						box: unionBounds(known.box, piece.box),
					}
				: piece,
		);
	});

	return [...joined.values()];
};

const isRow = (boxes: IBounds[]) => {
	if (boxes.length < 3) {
		return false;
	}

	const all = boxes.reduce(unionBounds);
	const heights = boxes.map((box) => box.maxY - box.minY).sort((a, b) => a - b);
	const usual = heights[Math.floor(heights.length / 2)];

	return all.maxY - all.minY < 2.2 * usual && all.maxX - all.minX > 1.4 * usual && areApart(boxes);
};

const paintInPiece = (paint: TPaint, whole: IBounds, piece: IBounds): TPaint => {
	const size = [piece.maxX - piece.minX || 1, piece.maxY - piece.minY || 1];
	const shareIn = ([x, y]: TVec): TVec => [(x - piece.minX) / size[0], (y - piece.minY) / size[1]];

	if (!("span" in paint) || paint.span !== "shape") {
		return paint;
	}

	if (paint.kind === "linear") {
		const [from, to] = gradientAxisOf(paint, whole);

		return { ...paint, gradientLine: [shareIn(from), shareIn(to)] };
	}

	if (paint.kind === "radial" || paint.kind === "conic") {
		const [x, y] = paint.gradientCenter;
		const longer = Math.max(whole.maxX - whole.minX, whole.maxY - whole.minY);

		return {
			...paint,
			gradientCenter: shareIn([
				whole.minX + x * (whole.maxX - whole.minX),
				whole.minY + y * (whole.maxY - whole.minY),
			]),
			gradientRadius: Math.min((paint.gradientRadius * longer) / Math.max(...size), 4),
		};
	}

	return paint;
};

const canBeCut = (doc: TDoc, shape: TShape) =>
	shape.symmetry.kind === "none" &&
	!shape.crossing &&
	!shape.stamps.enabled &&
	!shape.follow &&
	!shape.effects.some((effect) => effect.enabled) &&
	tracksOfShape(doc, shape.id).length === 0 &&
	!isMask(doc, shape);

export const cutOf = (doc: TDoc, shape: TShape, prefix: string, isAlone: boolean): ICut | null => {
	if (!canBeCut(doc, shape)) {
		return null;
	}

	const pieces = piecesOf(shape);

	if (pieces.length < 2 || pieces.length > MOST_PIECES) {
		return null;
	}

	if (!shape.text && !isAlone && !isRow(pieces.map((piece) => piece.box))) {
		return null;
	}

	const whole = localBoundsOf(shape);
	const group = makeGroup(shape.name, {
		id: `${prefix}letters-${shape.id}`,
		parentId: shape.groupId,
	});
	const base = matrixOfShape(shape);
	const words = shape.text ? [...shape.text.content.replace(/\s/g, "")] : [];

	return {
		shapeId: shape.id,
		group,
		pieces: pieces.map((piece, i) => {
			const points = shape.points.filter((point) => piece.pointIds.has(point.id));
			const edges = shape.edges.filter((edge) => piece.pointIds.has(edge.a));
			const edgeIds = new Set(edges.map((edge) => edge.id));
			const own: TShape = {
				...shape,
				id: `${prefix}letter-${shape.id}-${i}`,
				name: words.length === pieces.length ? words[i] : `${shape.name} ${i + 1}`,
				groupId: group.id,
				linkId: null,
				text: null,
				points,
				edges,
				surfaces: Object.fromEntries(
					Object.entries(shape.surfaces).filter(([key]) =>
						key.split("+").every((id) => edgeIds.has(id)),
					),
				),
			};
			const box = localBoundsOf(own);
			// It turns and resizes around its own middle, from where it is.
			own.origin = centerOf(box);
			const at = applyMatrix(base, own.origin);
			const now = applyMatrix(matrixOfShape(own), own.origin);
			own.transform = {
				...shape.transform,
				x: shape.transform.x + at[0] - now[0],
				y: shape.transform.y + at[1] - now[1],
			};

			if (shape.fill) {
				own.fill = paintInPiece(shape.fill, whole, box);
			}

			own.stroke = {
				...shape.stroke,
				paint: paintInPiece(shape.stroke.paint, whole, box) as TShape["stroke"]["paint"],
			};

			return own;
		}),
	};
};

export const withCuts = (doc: TDoc, cuts: ICut[]): TDoc => {
	if (cuts.length === 0) {
		return doc;
	}

	const byId = new Map(cuts.map((cut) => [cut.shapeId, cut]));

	return {
		...doc,
		shapes: doc.shapes.flatMap((shape) => {
			const cut = byId.get(shape.id);

			return cut ? [{ ...shape, isHidden: true }, ...cut.pieces] : [shape];
		}),
		groups: [...doc.groups, ...cuts.map((cut) => cut.group)],
	};
};
