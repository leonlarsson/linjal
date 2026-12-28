import { addTo } from "#/lib/maps";
import { add, distance, length, scale, sub, type TVec } from "#/lib/math";

import { chainsOf, type IChain } from "../display/outlines";
import { newId } from "../ids";
import { makeEdge, makePoint } from "../makers";
import { type TStroke } from "../schema/look";
import { type TEdge, type TPoint, type TShape } from "../schema/shape";

import { flattenCurve, isInsidePolygons, splitCurve, type TCurve } from "./bezier";
import { type ICombined, resolveNetwork } from "./boolean";
import { bakeCorners } from "./corners";
import { freshTopologyOf, indexShape, paintOfSurface, polygonsOfSurface } from "./topology";
import { profiledPolygons } from "./widthProfile";

/**
 * A stroke as an outline, and outlines moved in or out. A line is walked down one side and
 * back up the other, each curve moved sideways by half the width, with a join wherever two
 * curves meet at an angle and a cap at each loose end. The loops that makes overlap themselves
 * on the inside of bends, so they're cleaned up the way shapes are combined (`resolveNetwork`):
 * what's inside by the nonzero rule is the stroke.
 */

type TJoin = TStroke["join"];
type TCap = TStroke["cap"];

/** A miter longer than this many times the half width is cut off as a bevel. */
const MITER_LIMIT = 4;
const TINY = 1e-6;

const unit = (v: TVec): TVec | null => {
	const size = length(v);

	return size > 1e-9 ? scale(v, 1 / size) : null;
};

const startDirection = ([p0, p1, p2, p3]: TCurve) =>
	unit(sub(p1, p0)) ?? unit(sub(p2, p0)) ?? unit(sub(p3, p0));

const endDirection = ([p0, p1, p2, p3]: TCurve) =>
	unit(sub(p3, p2)) ?? unit(sub(p3, p1)) ?? unit(sub(p3, p0));

/** To the side of a direction of travel. */
const sideways = (direction: TVec, by: number): TVec => [direction[1] * by, -direction[0] * by];

const line = (from: TVec, to: TVec): TCurve => [from, from, to, to];

const isStraight = (curve: TCurve) =>
	distance(curve[0], curve[1]) < TINY && distance(curve[2], curve[3]) < TINY;

/** How far a curve turns from its start to its end, in radians, by its control points. */
const turnOf = (curve: TCurve) => {
	const legs = [sub(curve[1], curve[0]), sub(curve[2], curve[1]), sub(curve[3], curve[2])]
		.map(unit)
		.filter((leg): leg is TVec => leg !== null);
	let turn = 0;

	for (let i = 1; i < legs.length; i++) {
		const dot = legs[i - 1][0] * legs[i][0] + legs[i - 1][1] * legs[i][1];
		turn += Math.acos(Math.min(Math.max(dot, -1), 1));
	}

	return turn;
};

/** A curve in pieces that each turn little enough to be moved sideways as one. */
const piecesOf = (curve: TCurve): TCurve[] => {
	if (isStraight(curve)) {
		return [curve];
	}

	const count = Math.min(Math.max(Math.ceil(turnOf(curve) / (Math.PI / 8)), 1), 16);
	const pieces: TCurve[] = [];
	let rest = curve;

	for (let left = count; left > 1; left--) {
		const [first, second] = splitCurve(rest, 1 / left);
		pieces.push(first);
		rest = second;
	}

	pieces.push(rest);

	return pieces;
};

/** One piece moved sideways: its ends along their own sideways, its handles kept in line. */
const offsetPiece = (curve: TCurve, by: number): TCurve | null => {
	const from = startDirection(curve);
	const to = endDirection(curve);

	if (!from || !to) {
		return null;
	}

	const start = add(curve[0], sideways(from, by));
	const end = add(curve[3], sideways(to, by));

	if (isStraight(curve)) {
		return line(start, end);
	}

	// The handles grow or shrink as the piece does: longer round the outside of a bend.
	const chord = sub(curve[3], curve[0]);
	const moved = sub(end, start);
	const size = chord[0] * chord[0] + chord[1] * chord[1];
	const ratio =
		size > 1e-12 ? Math.min(Math.max((moved[0] * chord[0] + moved[1] * chord[1]) / size, 0), 4) : 1;

	return [
		start,
		add(start, scale(sub(curve[1], curve[0]), ratio)),
		add(end, scale(sub(curve[2], curve[3]), ratio)),
		end,
	];
};

/** An arc round `center` from `from` to `to` (both as far from it), the short way, as curves. */
const arc = (center: TVec, from: TVec, to: TVec): TCurve[] => {
	const a = sub(from, center);
	const b = sub(to, center);
	const radius = length(a);
	const sweep = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
	const count = Math.max(Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9), 1);
	const step = sweep / count;
	const reach = (4 / 3) * Math.tan(step / 4) * radius;
	const start = Math.atan2(a[1], a[0]);
	const curves: TCurve[] = [];

	for (let i = 0; i < count; i++) {
		const one = start + i * step;
		const two = one + step;
		const p0: TVec =
			i === 0 ? from : [center[0] + Math.cos(one) * radius, center[1] + Math.sin(one) * radius];
		const p3: TVec =
			i === count - 1
				? to
				: [center[0] + Math.cos(two) * radius, center[1] + Math.sin(two) * radius];
		curves.push([
			p0,
			[p0[0] - Math.sin(one) * reach, p0[1] + Math.cos(one) * reach],
			[p3[0] + Math.sin(two) * reach, p3[1] - Math.cos(two) * reach],
			p3,
		]);
	}

	return curves;
};

/** What goes between one curve's moved end and the next one's moved start, round the point they met at. */
const joinAt = (
	corner: TVec,
	from: TVec,
	to: TVec,
	arriving: TVec,
	leaving: TVec,
	by: number,
	join: TJoin,
): TCurve[] => {
	if (distance(from, to) < TINY) {
		return [];
	}

	const gap = sub(to, from);

	// On the inside of the bend the two overlap: through the corner itself, which the cleaning
	// up then cuts back to where they cross.
	if (gap[0] * arriving[0] + gap[1] * arriving[1] <= 0) {
		return [line(from, corner), line(corner, to)];
	}

	if (join === "round") {
		return arc(corner, from, to);
	}

	if (join === "miter") {
		const cos = arriving[0] * leaving[0] + arriving[1] * leaving[1];
		const half = Math.sqrt(Math.max((1 + cos) / 2, 0));

		if (half > 1 / MITER_LIMIT) {
			// Where the two sides would meet if they ran on.
			const along = (Math.abs(by) * Math.sqrt(Math.max(1 - half * half, 0))) / half;
			const tip = add(from, scale(arriving, along));

			return [line(from, tip), line(tip, to)];
		}
	}

	return [line(from, to)];
};

/** One side of a chain: every curve moved sideways by `by`, joined at the corners. */
const sideOf = (chain: IChain, by: number, join: TJoin): TCurve[] => {
	const side: TCurve[] = [];
	let last: { end: TVec; direction: TVec; corner: TVec } | null = null;
	let first: { start: TVec; direction: TVec } | null = null;

	for (const curve of chain.curves) {
		for (const piece of piecesOf(curve)) {
			const moved = offsetPiece(piece, by);
			const from = startDirection(piece);
			const to = endDirection(piece);

			if (!moved || !from || !to) {
				continue;
			}

			if (last) {
				side.push(...joinAt(last.corner, last.end, moved[0], last.direction, from, by, join));
			} else {
				first = { start: moved[0], direction: from };
			}

			side.push(moved);
			last = { end: moved[3], direction: to, corner: piece[3] };
		}
	}

	if (chain.isClosed && last && first) {
		side.push(
			...joinAt(last.corner, last.end, first.start, last.direction, first.direction, by, join),
		);
	}

	return side;
};

const reversed = (chain: IChain): IChain => ({
	isClosed: chain.isClosed,
	curves: [...chain.curves].reverse().map(([p0, p1, p2, p3]): TCurve => [p3, p2, p1, p0]),
});

/** What closes a line's end: from the end of one side, round or across to the start of the other. */
const capAt = (
	end: TVec,
	direction: TVec,
	from: TVec,
	to: TVec,
	by: number,
	cap: TCap,
): TCurve[] => {
	if (cap === "round") {
		const front = add(end, scale(direction, Math.abs(by)));

		return [...arc(end, from, front), ...arc(end, front, to)];
	}

	if (cap === "square") {
		const out = scale(direction, Math.abs(by));

		return [line(from, add(from, out)), line(add(from, out), add(to, out)), line(add(to, out), to)];
	}

	return [line(from, to)];
};

/**
 * The loops that go round a stroke of `width` along the chains. They overlap themselves where
 * the line bends sharply; `resolveNetwork` with `windingAt` makes one outline of them.
 */
export const strokeLoops = (
	chains: IChain[],
	width: number,
	join: TJoin,
	cap: TCap,
): TCurve[][] => {
	const by = width / 2;
	const loops: TCurve[][] = [];

	for (const chain of chains) {
		const back = reversed(chain);
		const left = sideOf(chain, by, join);
		const right = sideOf(back, by, join);

		if (left.length === 0 || right.length === 0) {
			continue;
		}

		if (chain.isClosed) {
			loops.push(left, right);
			continue;
		}

		const lastCurve = chain.curves[chain.curves.length - 1];
		const endsGoing = endDirection(lastCurve);
		const startsGoing = endDirection(back.curves[back.curves.length - 1]);

		if (!endsGoing || !startsGoing) {
			continue;
		}

		loops.push([
			...left,
			...capAt(lastCurve[3], endsGoing, left[left.length - 1][3], right[0][0], by, cap),
			...right,
			...capAt(chain.curves[0][0], startsGoing, right[right.length - 1][3], left[0][0], by, cap),
		]);
	}

	return loops;
};

/** How many times the loops go round a point: not zero inside what they enclose. */
export const windingAt = (loops: TVec[][], [x, y]: TVec) => {
	let winding = 0;

	for (const loop of loops) {
		for (let i = 0; i < loop.length; i++) {
			const a = loop[i];
			const b = loop[(i + 1) % loop.length];

			if (a[1] <= y) {
				if (b[1] > y && (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]) > 0) {
					winding += 1;
				}
			} else if (b[1] <= y && (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]) < 0) {
				winding -= 1;
			}
		}
	}

	return winding;
};

/** Loops as straight-sided outlines, for asking `windingAt`. */
export const flattenLoops = (loops: TCurve[][]): TVec[][] =>
	loops.map((loop) =>
		loop.flatMap((curve) => {
			const flat = isStraight(curve) ? [curve[0], curve[3]] : flattenCurve(curve);
			flat.pop();

			return flat;
		}),
	);

const handleOf = (from: TVec, to: TVec): TVec | null =>
	distance(from, to) < TINY ? null : sub(to, from);

/** Loops as points and edges, each loop closed. */
export const networkOfLoops = (loops: TCurve[][]) => {
	const points: TPoint[] = [];
	const edges: TEdge[] = [];

	for (const loop of loops) {
		const curves = loop.filter(
			(curve) => !(isStraight(curve) && distance(curve[0], curve[3]) < TINY),
		);

		if (curves.length === 0) {
			continue;
		}

		const first = makePoint(curves[0][0]);
		points.push(first);
		let from = first;
		curves.forEach((curve, i) => {
			const closes = i === curves.length - 1 && distance(curve[3], curves[0][0]) < 1e-3;
			const to = closes ? first : makePoint(curve[3]);

			if (!closes) {
				points.push(to);
			}

			edges.push({
				...makeEdge(from.id, to.id),
				handleA: handleOf(curve[0], curve[1]),
				handleB: handleOf(curve[3], curve[2]),
			});
			from = to;
		});

		if (from !== first) {
			edges.push(makeEdge(from.id, first.id));
		}
	}

	return { points, edges, surfaces: {} };
};

/** A stroke along the chains as one clean outline. Null when there's nothing to it. */
export const outlineOfStroke = (
	chains: IChain[],
	width: number,
	join: TJoin,
	cap: TCap,
): ICombined | null => {
	if (width <= 0) {
		return null;
	}

	const loops = strokeLoops(chains, width, join, cap);

	if (loops.length === 0) {
		return null;
	}

	const flat = flattenLoops(loops);

	return resolveNetwork(networkOfLoops(loops), null, (p) => windingAt(flat, p) !== 0, true);
};

type TOutlined = Pick<TShape, "points" | "edges" | "surfaces" | "fill" | "stroke" | "cornerRadius">;

/** The shape's lines as drawn: its corners rounded, each edge's own width with it. */
const drawnChains = (shape: TOutlined) => {
	const baked = structuredClone(shape) as TShape;
	bakeCorners(baked);
	const index = indexShape(baked);
	const byWidth = new Map<number, TEdge[]>();

	for (const edge of baked.edges) {
		if (!edge.isHidden) {
			const width = edge.width ?? baked.stroke.width;
			addTo(byWidth, width, edge);
		}
	}

	return {
		baked,
		index,
		groups: [...byWidth].map(([width, edges]) => ({ width, chains: chainsOf(edges, index) })),
	};
};

/** A shape's stroke as one clean outline, in the shape's own space. Null without a stroke. */
export const outlineOfShapeStroke = (shape: TOutlined): ICombined | null => {
	const { groups } = drawnChains(shape);
	const { join, cap, widthProfile: stops } = shape.stroke;
	const loops = groups.flatMap(({ width, chains }) => {
		if (width <= 0) {
			return [];
		}

		const tapers = ({ shares }: IChain) => stops.length > 0 || shares !== undefined;
		// A width that changes along the line: the outline it's drawn with, side by side.
		const outlines = profiledPolygons(chains.filter(tapers), { width, stops, cap, join });

		return [
			...strokeLoops(
				chains.filter((chain) => !tapers(chain)),
				width,
				join,
				cap,
			),
			...outlines.map((points) =>
				points.map((point, i) => line(point, points[(i + 1) % points.length])),
			),
		];
	});

	if (loops.length === 0) {
		return null;
	}

	const flat = flattenLoops(loops);

	return resolveNetwork(networkOfLoops(loops), null, (p) => windingAt(flat, p) !== 0, true);
};

/**
 * A shape's outline moved out by `distance` (in, when it's negative): the areas it encloses
 * grown or shrunk. A shape that encloses nothing gives the outline of a line that wide.
 */
export const offsetOfShape = (
	shape: TOutlined,
	distance: number,
	join: TStroke["join"],
): ICombined | null => {
	if (distance === 0) {
		return null;
	}

	const { baked, index } = drawnChains(shape);
	const surfaces = freshTopologyOf(baked).surfaces;
	const filled = surfaces.filter((surface) => paintOfSurface(baked, surface.key) !== null);
	const areas = (filled.length > 0 ? filled : surfaces).map((surface) =>
		polygonsOfSurface(surface, index),
	);
	const chains = chainsOf(baked.edges, index);
	const loops = strokeLoops(
		chains,
		Math.abs(distance) * 2,
		join,
		join === "round" ? "round" : "butt",
	);

	if (loops.length === 0) {
		return null;
	}

	const flat = flattenLoops(loops);
	const network = networkOfLoops(loops);
	const isInBand = (p: TVec) => windingAt(flat, p) !== 0;

	if (areas.length === 0) {
		return distance > 0 ? resolveNetwork(network, null, isInBand, true) : null;
	}

	// The shape's own outline goes in too: the result runs along it wherever the band doesn't reach.
	const ids = new Map(baked.points.map((point) => [point.id, newId()]));
	network.points.push(
		...baked.points.map((point) => ({ ...point, id: ids.get(point.id) ?? point.id })),
	);
	network.edges.push(
		...baked.edges.map((edge) => ({
			...edge,
			id: newId(),
			a: ids.get(edge.a) ?? edge.a,
			b: ids.get(edge.b) ?? edge.b,
		})),
	);
	const isInArea = (p: TVec) => areas.some((polygons) => isInsidePolygons(polygons, p));

	return resolveNetwork(
		network,
		null,
		distance > 0 ? (p) => isInArea(p) || isInBand(p) : (p) => isInArea(p) && !isInBand(p),
		true,
	);
};
