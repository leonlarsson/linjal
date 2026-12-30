import {
	isStraightCurve,
	partOfCurve,
	pointInsidePolygons,
	pointOnCurve,
	signedArea,
	type TCurve,
} from "#/doc/geometry/bezier";
import { curveCrossings, nearestExactly } from "#/doc/geometry/boolean";
import { freshTopologyOf, type IHalfEdge } from "#/doc/geometry/topology/findSurfaces";
import { indexShape, polygonsOfSurface } from "#/doc/geometry/topology/shapeIndex";
import type { TEdge, TPoint } from "#/doc/schema/shape";
import { addTo } from "#/lib/maps";
import { distance, TAU, type TVec, thousandths } from "#/lib/math";

import { numberedIds } from "../shared/outlinesShape";

/** Part of a curve between two crossings. */
interface IPart {
	from: number;
	to: number;
	curve: number;
	start: number;
	end: number;
}

interface ICells {
	points: TPoint[];
	edges: TEdge[];
	/** Each area by its surface's key, with the number `cellAt` gives for it. */
	cells: { key: string; cell: number }[];
	/** How large the areas inside are together, in square px. */
	covered: number;
}

/** From the left and the top to the right and the foot. */
const boxOfPlaces = (places: TVec[]) => {
	const xs = places.map(([x]) => x);
	const ys = places.map(([, y]) => y);

	return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

const placesOf = (near: number) => {
	const places: TVec[] = [];
	const known = new Map<string, number[]>();
	const cellOf = (value: number) => Math.floor(value / (near * 4));

	return {
		places,
		at: (place: TVec) => {
			const [x, y] = [cellOf(place[0]), cellOf(place[1])];

			for (let dx = -1; dx <= 1; dx++) {
				for (let dy = -1; dy <= 1; dy++) {
					const found = known
						.get(`${x + dx} ${y + dy}`)
						?.find((one) => distance(places[one], place) < near);

					if (found !== undefined) {
						return found;
					}
				}
			}

			places.push([thousandths(place[0]), thousandths(place[1])]);
			addTo(known, `${x} ${y}`, places.length - 1);

			return places.length - 1;
		},
	};
};

/** The curves cut wherever they cross, each part once. */
const partsOf = (curves: TCurve[], near: number) => {
	const { places, at } = placesOf(near);
	const boxes = curves.map(boxOfPlaces);
	const stops = curves.map((curve): { t: number; place: number }[] => [
		{ t: 0, place: at(curve[0]) },
		{ t: 1, place: at(curve[3]) },
	]);

	for (let i = 0; i < curves.length; i++) {
		for (let j = i + 1; j < curves.length; j++) {
			const [a, b] = [boxes[i], boxes[j]];

			if (a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1]) {
				continue;
			}

			for (const { t, u } of curveCrossings(curves[i], curves[j])) {
				const spot = pointOnCurve(curves[i], t);

				// Two that only come close have no place in common.
				if (distance(spot, pointOnCurve(curves[j], u)) > near) {
					continue;
				}

				const place = at(spot);
				stops[i].push({ t, place });
				stops[j].push({ t: u, place });
			}
		}
	}

	// Two that lie along each other may never cross, yet each ends somewhere on the other.
	const ends = [...new Set(curves.flatMap((_, i) => stops[i].slice(0, 2).map((one) => one.place)))];
	curves.forEach((curve, i) => {
		const [left, top, right, foot] = boxes[i];

		for (const place of ends) {
			const [x, y] = places[place];

			if (x < left - near || x > right + near || y < top - near || y > foot + near) {
				continue;
			}

			const { t } = nearestExactly(curve, places[place]);

			if (distance(pointOnCurve(curve, t), places[place]) < near) {
				stops[i].push({ t, place });
			}
		}
	});

	const parts: IPart[] = [];
	const middles = new Map<string, TVec[]>();
	curves.forEach((curve, i) => {
		const along = stops[i].sort((one, other) => one.t - other.t);

		for (let k = 1; k < along.length; k++) {
			const [from, to] = [along[k - 1], along[k]];

			if (from.place === to.place) {
				continue;
			}

			// Two that run along each other are one.
			const pair = [from.place, to.place].sort((one, other) => one - other).join(" ");
			const middle = pointOnCurve(curve, (from.t + to.t) / 2);

			if (middles.get(pair)?.some((one) => distance(one, middle) < near * 2)) {
				continue;
			}

			addTo(middles, pair, middle);
			parts.push({ from: from.t, to: to.t, curve: i, start: from.place, end: to.place });
		}
	});

	return { places, parts };
};

/** As far along an edge as `findSurfaces` looks to tell which way it leaves a point. */
const LOOKED_AT = 0.06;

/** Two that leave a point closer than this, in radians, could be told apart wrongly. */
const SHALLOW = 0.25;

/**
 * The parts with those that leave a point nearly together cut to a like length.
 * How they lie round it is told a share of the way along each: far along one, it has bent away.
 */
const evenedParts = (curves: TCurve[], places: TVec[], parts: IPart[]) => {
	const all = [...parts];

	for (let round = 0; round < 3; round++) {
		const leaving = new Map<
			number,
			{ part: number; isStart: boolean; way: number; long: number }[]
		>();
		all.forEach(({ curve, from, to, start, end }, part) => {
			const long = distance(places[start], places[end]);

			for (const isStart of [true, false]) {
				const place = isStart ? start : end;
				const share = isStart ? LOOKED_AT : 1 - LOOKED_AT;
				const [x, y] = pointOnCurve(curves[curve], from + (to - from) * share);
				const way = Math.atan2(y - places[place][1], x - places[place][0]);
				addTo(leaving, place, { part, isStart, way, long });
			}
		});
		const cuts = new Map<number, number>();

		for (const around of leaving.values()) {
			if (around.length < 3) {
				continue;
			}

			around.sort((one, other) => one.way - other.way);
			around.forEach((one, i) => {
				const next = around[(i + 1) % around.length];
				const apart = Math.abs(next.way - one.way);
				const [short, long] = one.long < next.long ? [one, next] : [next, one];

				if (Math.min(apart, TAU - apart) < SHALLOW && long.long > short.long * 1.3) {
					const share = short.long / long.long;
					cuts.set(long.part, long.isStart ? share : 1 - share);
				}
			});
		}

		if (cuts.size === 0) {
			break;
		}

		for (const [part, share] of cuts) {
			const { curve, from, to, start, end } = all[part];
			const at = from + (to - from) * share;
			const [x, y] = pointOnCurve(curves[curve], at);
			places.push([thousandths(x), thousandths(y)]);
			all[part] = { curve, from, to: at, start, end: places.length - 1 };
			all.push({ curve, from: at, to, start: places.length - 1, end });
		}
	}

	return all;
};

const networkOf = (curves: TCurve[], places: TVec[], parts: IPart[], prefix: string) => {
	const idOf = numberedIds(prefix);
	const points: TPoint[] = [];
	const pointOf = new Map<number, string>();
	const idAt = (place: number) => {
		const known = pointOf.get(place);

		if (known) {
			return known;
		}

		const [x, y] = places[place];
		const id = idOf();
		points.push({ id, x, y, isDot: false, cornerRadius: null });
		pointOf.set(place, id);

		return id;
	};
	const edges = parts.map((part): TEdge => {
		const curve = curves[part.curve];
		const isStraight = isStraightCurve(curve);
		const [start, first, second, end] = partOfCurve(curve, part.from, part.to);
		const handle = (tip: TVec, foot: TVec): TVec | null =>
			isStraight ? null : [thousandths(tip[0] - foot[0]), thousandths(tip[1] - foot[1])];

		return {
			id: idOf(),
			a: idAt(part.start),
			b: idAt(part.end),
			handleA: handle(first, start),
			handleB: handle(second, end),
			color: null,
			width: null,
			isHidden: false,
		};
	});

	return { points, edges };
};

const cellsOfNetwork = (
	network: Pick<ICells, "points" | "edges">,
	cellAt: (place: TVec) => number,
) => {
	const index = indexShape(network);

	return freshTopologyOf(network).surfaces.flatMap((surface) => {
		const polygons = polygonsOfSurface(surface, index);
		const place = pointInsidePolygons(polygons);

		if (!place) {
			return [];
		}

		const [whole, ...holes] = polygons.map((polygon) => Math.abs(signedArea(polygon)));

		return [{ surface, cell: cellAt(place), area: holes.reduce((sum, one) => sum - one, whole) }];
	});
};

/** Runs of one curve with nothing else at the places between them, each as one part again. */
const joinedParts = (parts: IPart[]) => {
	const countAt = new Map<number, number>();

	for (const { start, end } of parts) {
		countAt.set(start, (countAt.get(start) ?? 0) + 1);
		countAt.set(end, (countAt.get(end) ?? 0) + 1);
	}

	const all: IPart[] = [];

	for (const part of parts) {
		const last = all.at(-1);

		if (
			last?.curve === part.curve &&
			last.end === part.start &&
			last.start !== part.end &&
			countAt.get(part.start) === 2
		) {
			last.end = part.end;
			last.to = part.to;
		} else {
			all.push({ ...part });
		}
	}

	return all;
};

/**
 * The areas that curves cut a picture into, as one network. Places closer than `near` are one.
 * `cellAt` says by a number what lies at a place, below 0 being outside.
 * A line stays only where that number changes across it.
 */
export const cutCells = (
	curves: TCurve[],
	cellAt: (place: TVec) => number,
	near: number,
	prefix: string,
): ICells => {
	const { places, parts: cut } = partsOf(curves, near);
	const parts = evenedParts(curves, places, cut);
	const all = networkOf(curves, places, parts, "");
	const beside = new Map<string, number[]>();
	const noteSide = (half: IHalfEdge, cell: number) => addTo(beside, half.edgeId, cell);

	for (const { surface, cell } of cellsOfNetwork(all, cellAt)) {
		for (const half of [...surface.boundary, ...surface.holes.flat()]) {
			noteSide(half, cell);
		}
	}

	const kept = parts.filter((_, i) => {
		const [one = -1, other = -1] = beside.get(all.edges[i].id) ?? [];

		return one !== other;
	});
	const network = networkOf(curves, places, evenedParts(curves, places, joinedParts(kept)), prefix);

	const found = cellsOfNetwork(network, cellAt);

	return {
		...network,
		cells: found.map(({ surface, cell }) => ({ key: surface.key, cell })),
		covered: found.reduce((sum, { cell, area }) => (cell < 0 ? sum : sum + area), 0),
	};
};

/** A curve moved. */
export const movedCurve = (curve: TCurve, [x, y]: TVec): TCurve =>
	curve.map((place): TVec => [place[0] + x, place[1] + y]) as TCurve;
