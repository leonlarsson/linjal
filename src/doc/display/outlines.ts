import { type IBounds, lerp, type TVec } from "#/lib/math";

import {
	curveLength,
	curveOfEdge,
	curveTimeAtLength,
	isStraightCurve,
	partOfCurve,
	reverseCurve,
	type TCurve,
} from "../geometry/bezier";
import { type TPath } from "../geometry/path";
import { type IShapeIndex, type ITopology, indexShape, paintOfSurface } from "../geometry/topology";
import { plainLinesOutline } from "../geometry/widthProfile";
import { type TEdge, type TPoint, type TShape } from "../schema/shape";

import { type IPosedShape } from "./posed";

/**
 * The surfaces that make up the area a shape encloses: its filled ones, or all of them when
 * none is filled (an outline encloses what's inside it).
 */
export const enclosingSurfaces = ({ shape, topology }: IPosedShape) => {
	const filled = topology.surfaces.filter((surface) => paintOfSurface(shape, surface.key));

	return filled.length > 0 ? filled : topology.surfaces;
};

/**
 * What's worked out from a shape's outlines alone, kept while they're the same: a pattern that
 * moves makes most of its shapes from the outlines of the frame before, in other colors at most.
 */
interface IOutline extends Pick<TShape, "points" | "cornerRadius"> {
	topology: ITopology;
	index: IShapeIndex;
	box?: IBounds;
	/** Whether it's plain lines (`isPlainLines()`), gone over without looking its points up. */
	isPlain?: boolean;
	sharesSides?: boolean;
	/** All its surfaces as one path, for a fill that's one across them. */
	together?: TPath;
}

const outlines = new WeakMap<TEdge[], IOutline>();

/** Only for shapes that never change in place, as `topologyOf()`. */
export const outlineOf = (topology: ITopology, shape: TShape): IOutline => {
	const { points, edges, cornerRadius } = shape;
	let kept = outlines.get(edges);

	if (kept?.topology !== topology || kept.points !== points || kept.cornerRadius !== cornerRadius) {
		kept = { topology, points, cornerRadius, index: indexShape(shape) };
		outlines.set(edges, kept);
	}

	return kept;
};

/** Whether any two surfaces lie side by side, with an edge between them. */
export const hasSharedSides = ({ surfaces }: ITopology) => {
	const sides = new Set<string>();

	return surfaces.some((surface) =>
		surface.boundary.some(({ edgeId }) => sides.size === sides.add(edgeId).size),
	);
};

/** A run of curves, each starting where the last ended; closed when it comes back round. */
export interface IChain {
	curves: TCurve[];
	isClosed: boolean;
	/**
	 * How much of its width it has where each curve starts and, last, where the last one ends: one
	 * more than there are curves. Left out where its points say nothing of it (`widthShare`).
	 */
	shares?: number[];
}

/**
 * Edges strung together into lines, so corners along a line are joined rather than capped. Points
 * and edges go by their numbers in the order they're come to, since a fine pattern's lines have
 * tens of thousands.
 */
export const chainsOf = (edges: TEdge[], index: IShapeIndex): IChain[] => {
	const { corners, pointById } = index;
	const numberOf = new Map<string, number>();
	const points: TPoint[] = [];
	const spots: TVec[] = [];
	const degrees: number[] = [];
	/** The points each edge joins, -1 for one that joins nothing. */
	const ends = new Int32Array(edges.length * 2).fill(-1);
	const numberFor = (point: TPoint) => {
		let number = numberOf.get(point.id);

		if (number === undefined) {
			number = points.length;
			numberOf.set(point.id, number);
			points.push(point);
			spots.push([point.x, point.y]);
			degrees.push(0);
		}

		degrees[number] += 1;

		return number;
	};

	for (let i = 0; i < edges.length; i++) {
		// Most set off from where the one before ended, which needn't be looked up again.
		const isNext = i > 0 && edges[i].a === edges[i - 1].b && ends[i * 2 - 1] >= 0;
		const a = isNext ? points[ends[i * 2 - 1]] : pointById.get(edges[i].a);
		const b = pointById.get(edges[i].b);

		if (a && b) {
			ends[i * 2] = isNext ? ends[i * 2 - 1] : numberFor(a);
			ends[i * 2 + 1] = numberFor(b);
			degrees[ends[i * 2]] += isNext ? 1 : 0;
		}
	}

	// The edges at each point in the order they come, all in one run, a point's from `starts`.
	const starts = new Int32Array(points.length + 1);

	for (let at = 0; at < points.length; at++) {
		starts[at + 1] = starts[at] + degrees[at];
	}

	const around = new Int32Array(starts[points.length]);
	const taken = starts.slice();

	for (let end = 0; end < ends.length; end++) {
		if (ends[end] >= 0) {
			around[taken[ends[end]]++] = end >> 1;
		}
	}

	const isVisited = new Uint8Array(edges.length);
	const chains: IChain[] = [];
	const hasShares = points.some((point) => point.widthShare !== undefined);
	const curveFrom = (i: number, from: number): TCurve => {
		const [a, b] = [ends[i * 2], ends[i * 2 + 1]];
		const curve =
			corners?.curveByEdge.get(edges[i].id) ?? curveOfEdge(edges[i], spots[a], spots[b]);

		return a === from ? curve : reverseCurve(curve);
	};
	/** The round at a point, as walked on from an edge. */
	const cornerAfter = (i: number, at: number): TCurve | null => {
		const corner = corners?.cornerByPoint.get(points[at].id);

		if (!corner) {
			return null;
		}

		return corner.fromEdgeId === edges[i].id ? corner.curve : reverseCurve(corner.curve);
	};
	const walk = (start: number, first: number): IChain => {
		const curves: TCurve[] = [];
		const shares: number[] = [];
		const add = (curve: TCurve, at: number) => {
			curves.push(curve);

			if (hasShares) {
				shares.push(points[at].widthShare ?? 1);
			}
		};
		let here = start;
		const asChain = (isClosed: boolean): IChain => {
			if (hasShares) {
				shares.push(points[here].widthShare ?? 1);
			}

			return shares.every((share) => share === 1)
				? { curves, isClosed }
				: { curves, isClosed, shares };
		};
		const startCorner = corners?.cornerByPoint.get(points[start].id);

		if (startCorner && degrees[start] !== 2 && startCorner.toEdgeId === edges[first].id) {
			// A line that starts at a rounded corner whose other edge is drawn apart (its own
			// colour, or hidden) takes the round with it.
			add(startCorner.curve, start);
		}

		let edge = first;

		while (isVisited[edge] === 0) {
			isVisited[edge] = 1;
			add(curveFrom(edge, here), here);
			here = ends[edge * 2] === here ? ends[edge * 2 + 1] : ends[edge * 2];

			if (degrees[here] !== 2) {
				return asChain(false);
			}

			const round = cornerAfter(edge, here);

			if (round) {
				add(round, here);
			}

			const [one, other] = [around[starts[here]], around[starts[here] + 1]];
			edge = isVisited[one] === 0 ? one : other;
		}

		return asChain(here === start && curves.length > 1);
	};

	// Lines first, from their loose ends and from the places where several meet …
	for (let at = 0; at < points.length; at++) {
		if (degrees[at] !== 2) {
			for (let place = starts[at]; place < starts[at + 1]; place++) {
				if (isVisited[around[place]] === 0) {
					chains.push(walk(at, around[place]));
				}
			}
		}
	}

	// … then what's left is closed rings.
	for (let i = 0; i < edges.length; i++) {
		if (isVisited[i] === 0 && ends[i * 2] >= 0) {
			chains.push(walk(ends[i * 2], i));
		}
	}

	return chains;
};

export const chainPath = (chains: IChain[]): TPath => {
	const path: TPath = [];

	for (const { curves, isClosed } of chains) {
		let end: TVec | null = null;

		for (const curve of curves) {
			if (!end || end[0] !== curve[0][0] || end[1] !== curve[0][1]) {
				path.push(["M", curve[0][0], curve[0][1]]);
			}

			if (isStraightCurve(curve)) {
				path.push(["L", curve[3][0], curve[3][1]]);
			} else {
				path.push([
					"C",
					curve[1][0],
					curve[1][1],
					curve[2][0],
					curve[2][1],
					curve[3][0],
					curve[3][1],
				]);
			}

			end = curve[3];
		}

		if (isClosed) {
			path.push(["Z"]);
		}
	}

	return path;
};

/** Keeps only the part of the chains between two shares of their whole length. */
/**
 * The part of a shape's lines its stroke's trim leaves drawn, as curves in the shape's own
 * space; null when nothing is trimmed away. For finding what's under the pointer: the part
 * that isn't drawn isn't there to be clicked.
 */
export const drawnCurvesOf = (shape: TShape, index: IShapeIndex): TCurve[] | null => {
	const { trimStart, trimEnd } = shape.stroke;

	if (trimStart <= 0 && trimEnd >= 1) {
		return null;
	}

	if (trimEnd <= trimStart) {
		return [];
	}

	const chains = chainsOf(
		shape.edges.filter((edge) => !edge.isHidden),
		index,
	);

	return trimChains(chains, trimStart, trimEnd).flatMap((chain) => chain.curves);
};

export const trimChains = (chains: IChain[], start: number, end: number): IChain[] => {
	const lengths = chains.map((chain) => chain.curves.map(curveLength));
	const total = lengths.flat().reduce((sum, value) => sum + value, 0);
	const from = start * total;
	const to = end * total;
	const trimmed: IChain[] = [];
	let travelled = 0;
	chains.forEach((chain, chainIndex) => {
		const kept: TCurve[] = [];
		const shares: number[] = [];
		let whole = true;
		chain.curves.forEach((curve, curveIndex) => {
			const size = lengths[chainIndex][curveIndex];
			const curveStart = travelled;
			travelled += size;

			if (travelled <= from || curveStart >= to || size === 0) {
				whole = false;

				return;
			}

			const a = Math.max(from - curveStart, 0) / size;
			const b = Math.min(to - curveStart, size) / size;

			if (a > 0 || b < 1) {
				whole = false;
				kept.push(partOfCurve(curve, curveTimeAtLength(curve, a), curveTimeAtLength(curve, b)));
			} else {
				kept.push(curve);
			}

			if (chain.shares) {
				const [own, next] = chain.shares.slice(curveIndex, curveIndex + 2);
				shares.splice(kept.length - 1, 2, lerp(own, next, a), lerp(own, next, b));
			}
		});

		if (kept.length > 0) {
			const isClosed = chain.isClosed && whole;
			trimmed.push(chain.shares ? { curves: kept, isClosed, shares } : { curves: kept, isClosed });
		}
	});

	return trimmed;
};

/** The outline of plain lines whose points say how wide they are, drawn whole and all alike, or null. */
export const taperedLinesOf = (shape: TShape): TPath | null => {
	const { edges, stroke } = shape;

	return stroke.enabled &&
		stroke.width > 0 &&
		stroke.trimStart <= 0 &&
		stroke.trimEnd >= 1 &&
		stroke.dashLength <= 0 &&
		stroke.widthProfile.length === 0 &&
		!stroke.hasCurvedOutline &&
		edges.every(({ isHidden, color, width }) => !isHidden && color === null && width === null)
		? plainLinesOutline(shape, stroke)
		: null;
};
