import type { IChain } from "#/doc/geometry/chain";
import type { TWidthStop } from "#/doc/geometry/widthProfiles";
import { type TVec } from "#/lib/math";

import { flattenCurve, isStraightCurve, reverseCurve, type TCurve } from "./bezier";
import { type TPath } from "./path";

export interface ISpot {
	at: TVec;
	/** How much of the line's width there is here by its points (`IChain.shares`). */
	share: number;
	along: number;
	heading?: TVec;
}

/** Which way a curve sets off, as a length of 1. */
export const headingAtStart = (curve: TCurve): TVec => {
	const [x, y] = curve[0];

	for (let i = 1; i < 4; i++) {
		const long = Math.hypot(curve[i][0] - x, curve[i][1] - y);

		if (long > 1e-6) {
			return [(curve[i][0] - x) / long, (curve[i][1] - y) / long];
		}
	}

	return [0, 0];
};

/** How far off the outline of a line whose points say how wide it is may be, in px. */
const OUTLINE_SLACK = 0.08;

/** How many straight pieces a curve takes for a line that's `half` wide to either side of it. */
const piecesByTurn = (curve: TCurve, half: number) => {
	let long = 0;
	let turn = 0;
	// The way it ran before, once it has run any.
	let hasRun = false;
	let bx = 0;
	let by = 0;

	for (let i = 0; i < 3; i++) {
		const x = curve[i + 1][0] - curve[i][0];
		const y = curve[i + 1][1] - curve[i][1];
		const length = Math.hypot(x, y);
		long += length;

		if (length > 1e-6) {
			turn += hasRun ? Math.abs(Math.atan2(bx * y - by * x, bx * x + by * y)) : 0;
			hasRun = true;
			bx = x;
			by = y;
		}
	}

	return Math.min(
		Math.max(Math.ceil(Math.sqrt(((long + half * turn) * turn) / (8 * OUTLINE_SLACK))), 1),
		60,
	);
};

/** A line as points close enough together to stand for its curves, without doubles. */
export const spotsOf = (chain: IChain, half: number): ISpot[] => {
	const spots: ISpot[] = [];
	let along = 0;
	chain.curves.forEach((curve, index) => {
		const [from, to] = chain.shares?.slice(index, index + 2) ?? [1, 1];
		const flat = flattenCurve(curve, chain.shares && piecesByTurn(curve, half));
		flat.forEach((at, i) => {
			const share = from + ((to - from) * i) / (flat.length - 1);
			const last = spots[spots.length - 1];

			if (!last) {
				spots.push({ at, share, along: 0 });

				return;
			}

			const step = Math.hypot(at[0] - last.at[0], at[1] - last.at[1]);

			if (step > 1e-6) {
				along += step;
				spots.push({ at, share, along });
			}
		});
	});

	if (chain.shares && !chain.isClosed && spots.length > 1) {
		const [x, y] = headingAtStart(reverseCurve(chain.curves[chain.curves.length - 1]));
		spots[0].heading = headingAtStart(chain.curves[0]);
		spots[spots.length - 1].heading = [-x, -y];
	}

	return spots;
};

export const between = (spots: ISpot[], from: number, to: number): ISpot[] => {
	const part: ISpot[] = [];
	const spotAt = (along: number, a: ISpot, b: ISpot): ISpot => {
		const share = (along - a.along) / Math.max(b.along - a.along, 1e-9);

		return {
			at: [a.at[0] + (b.at[0] - a.at[0]) * share, a.at[1] + (b.at[1] - a.at[1]) * share],
			share: a.share + (b.share - a.share) * share,
			along,
		};
	};

	for (let i = 1; i < spots.length; i++) {
		const a = spots[i - 1];
		const b = spots[i];

		if (b.along <= from || a.along >= to) {
			continue;
		}

		if (part.length === 0) {
			part.push(a.along < from ? spotAt(from, a, b) : a);
		}

		part.push(b.along > to ? spotAt(to, a, b) : b);
	}

	return part;
};

const ARC_STEP = Math.PI / 10;

/** Two pieces of a line that turn by less than this from one to the next meet in one point a side. */
const STILL_STRAIGHT = Math.cos(0.35);

/** Points round `middle` from one direction to another, the short way or by `sweep`. */
const arc = (middle: TVec, radius: number, from: number, sweep: number): TVec[] => {
	const count = Math.max(Math.ceil(Math.abs(sweep) / ARC_STEP), 1);
	const points: TVec[] = [];

	for (let i = 1; i < count; i++) {
		const angle = from + (sweep * i) / count;
		points.push([middle[0] + Math.cos(angle) * radius, middle[1] + Math.sin(angle) * radius]);
	}

	return points;
};

const cornerOf = (at: TVec, half: number, last: TVec, normal: TVec, join: string): TVec[] => {
	const start = Math.atan2(last[1] - at[1], last[0] - at[0]);
	const end = Math.atan2(normal[1], normal[0]);
	let sweep = end - start;

	while (sweep > Math.PI) {
		sweep -= Math.PI * 2;
	}

	while (sweep < -Math.PI) {
		sweep += Math.PI * 2;
	}

	if (join === "round") {
		return arc(at, half, start, sweep);
	}

	if (join === "miter" && Math.abs(sweep) < Math.PI * 0.84) {
		// A point where the two sides would meet, unless that's too far out.
		const reach = half / Math.cos(sweep / 2);
		const angle = start + sweep / 2;

		return [[at[0] + Math.cos(angle) * reach, at[1] + Math.sin(angle) * reach]];
	}

	return [];
};

/**
 * One side of a line, moved sideways by half the width the line has at each spot.
 * Outer corners are joined.
 * From the corner `smoothFrom` on, and as far from the end, those that hardly turn are one point.
 */
export const sideOf = (
	spots: ISpot[],
	halfAt: (spot: ISpot) => number,
	side: 1 | -1,
	join: string,
	smoothFrom = Number.POSITIVE_INFINITY,
) => {
	const points: TVec[] = [];

	for (let i = 0; i + 1 < spots.length; i++) {
		const a = spots[i];
		const b = spots[i + 1];
		const length = Math.hypot(b.at[0] - a.at[0], b.at[1] - a.at[1]);
		const normal: TVec = [
			(-(b.at[1] - a.at[1]) / length) * side,
			((b.at[0] - a.at[0]) / length) * side,
		];
		const ha = halfAt(a);
		const hb = halfAt(b);
		const across = ({ heading }: ISpot, isEnd: boolean): TVec =>
			heading && isEnd ? [-heading[1] * side, heading[0] * side] : normal;
		const from = across(a, i === 0);
		const to = across(b, i + 2 === spots.length);
		const last = points[points.length - 1];
		let isJoined = false;

		if (last && ha > 1e-6 && i >= smoothFrom && i < spots.length - smoothFrom) {
			const [x, y] = [(last[0] - a.at[0]) / ha, (last[1] - a.at[1]) / ha];
			const straight = x * normal[0] + y * normal[1];
			isJoined = straight > STILL_STRAIGHT;

			if (isJoined) {
				const by = ha / (1 + straight);
				last[0] = a.at[0] + (x + normal[0]) * by;
				last[1] = a.at[1] + (y + normal[1]) * by;
			}
		}

		if (i > 0 && !isJoined) {
			// The corner before this piece: on the outside of a turn the gap is filled.
			const before = spots[i - 1];
			const cross =
				(a.at[0] - before.at[0]) * (b.at[1] - a.at[1]) -
				(a.at[1] - before.at[1]) * (b.at[0] - a.at[0]);
			const isOuter = cross * side < 0;

			if (isOuter && ha > 1e-6 && last) {
				points.push(...cornerOf(a.at, ha, last, normal, join));
			}
		}

		if (!isJoined) {
			points.push([a.at[0] + from[0] * ha, a.at[1] + from[1] * ha]);
		}

		points.push([b.at[0] + to[0] * hb, b.at[1] + to[1] * hb]);
	}

	return points;
};

/** The cap past the end of a line that runs towards `heading`: from its left side round to its right. */
export const capOf = (end: TVec, heading: number, half: number, cap: string): TVec[] => {
	if (half <= 1e-6 || cap === "butt") {
		return [];
	}

	if (cap === "square") {
		const forward: TVec = [Math.cos(heading) * half, Math.sin(heading) * half];
		const left: TVec = [Math.sin(heading) * half, -Math.cos(heading) * half];

		return [
			[end[0] - left[0] + forward[0], end[1] - left[1] + forward[1]],
			[end[0] + left[0] + forward[0], end[1] + left[1] + forward[1]],
		];
	}

	return arc(end, half, heading + Math.PI / 2, -Math.PI);
};

export const headingOf = (from: TVec, to: TVec) => Math.atan2(to[1] - from[1], to[0] - from[0]);

const places = {
	xs: new Float64Array(256),
	ys: new Float64Array(256),
	halves: new Float64Array(256),
	/** How far it is from the place before. */
	steps: new Float64Array(256),
};

const roomForPlaces = (count: number) => {
	if (count > places.xs.length) {
		for (const row of ["xs", "ys", "halves", "steps"] as const) {
			const more = new Float64Array(count * 2);
			more.set(places[row]);
			places[row] = more;
		}
	}
};

/**
 * `spotsOf()` in those rows, a curve at a time, for a line whose points say how wide it is.
 * `count` are there already.
 * Says how many are then.
 */
export const addPlaces = (count: number, curve: TCurve, from: number, to: number, half: number) => {
	const [p0, p1, p2, p3] = curve;
	const isStraight = isStraightCurve(curve);
	const pieces = piecesByTurn(curve, half);
	roomForPlaces(count + pieces + 1);
	const { xs, ys, halves, steps } = places;
	let at = count;

	for (let i = 0; i <= pieces; i++) {
		const t = i / pieces;
		let x: number;
		let y: number;

		if (isStraight) {
			x = p0[0] + (p3[0] - p0[0]) * t;
			y = p0[1] + (p3[1] - p0[1]) * t;
		} else {
			const u = 1 - t;
			const a = u * u * u;
			const b = 3 * u * u * t;
			const c = 3 * u * t * t;
			const d = t * t * t;
			x = a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0];
			y = a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1];
		}

		let step = 0;

		if (at > 0) {
			step = Math.hypot(x - xs[at - 1], y - ys[at - 1]);

			if (step <= 1e-6) {
				continue;
			}
		}

		xs[at] = x;
		ys[at] = y;
		halves[at] = half * (from + ((to - from) * i) / pieces);
		steps[at] = step;
		at++;
	}

	return at;
};

/** `sideOf()` for such a line, as one coordinate after another. */
const taperedSide = (count: number, headings: [TVec, TVec], side: 1 | -1, join: string) => {
	const { xs, ys, halves, steps } = places;
	const points: number[] = [];

	for (let i = 0; i + 1 < count; i++) {
		const ax = xs[i];
		const ay = ys[i];
		const bx = xs[i + 1];
		const by = ys[i + 1];
		const length = steps[i + 1];
		const ha = halves[i];
		const hb = halves[i + 1];
		const normalX = (-(by - ay) / length) * side;
		const normalY = ((bx - ax) / length) * side;
		const last = points.length - 2;
		let isJoined = false;

		if (i > 0 && ha > 1e-6) {
			const x = (points[last] - ax) / ha;
			const y = (points[last + 1] - ay) / ha;
			const straight = x * normalX + y * normalY;
			isJoined = straight > STILL_STRAIGHT;

			if (isJoined) {
				const reach = ha / (1 + straight);
				points[last] = ax + (x + normalX) * reach;
				points[last + 1] = ay + (y + normalY) * reach;
			} else {
				const cross = (ax - xs[i - 1]) * (by - ay) - (ay - ys[i - 1]) * (bx - ax);

				if (cross * side < 0) {
					const at: TVec = [points[last], points[last + 1]];

					for (const [cornerX, cornerY] of cornerOf([ax, ay], ha, at, [normalX, normalY], join)) {
						points.push(cornerX, cornerY);
					}
				}
			}
		}

		if (!isJoined) {
			const isStart = i === 0;
			points.push(
				ax + (isStart ? -headings[0][1] * side : normalX) * ha,
				ay + (isStart ? headings[0][0] * side : normalY) * ha,
			);
		}

		const isEnd = i + 2 === count;
		points.push(
			bx + (isEnd ? -headings[1][1] * side : normalX) * hb,
			by + (isEnd ? headings[1][0] * side : normalY) * hb,
		);
	}

	return points;
};

/**
 * What `profiledPolygons()` gives, put straight into a path.
 * A picture drawn in such lines has thousands, moving from frame to frame.
 */
export const addTapered = (
	path: TPath,
	count: number,
	headings: [TVec, TVec],
	{ cap, join }: Pick<IProfiledStroke, "cap" | "join">,
) => {
	if (count < 2) {
		return;
	}

	const { xs, ys, halves } = places;
	const left = taperedSide(count, headings, 1, join);
	const right = taperedSide(count, headings, -1, join);
	const capAt = (at: number, from: number) => {
		const end: TVec = [xs[at], ys[at]];

		return capOf(end, headingOf([xs[from], ys[from]], end), halves[at], cap);
	};
	path.push(["M", left[0], left[1]]);

	for (let i = 2; i < left.length; i += 2) {
		path.push(["L", left[i], left[i + 1]]);
	}

	for (const [x, y] of cap === "butt" ? [] : capAt(count - 1, count - 2)) {
		path.push(["L", x, y]);
	}

	for (let i = right.length - 2; i >= 0; i -= 2) {
		path.push(["L", right[i], right[i + 1]]);
	}

	for (const [x, y] of cap === "butt" ? [] : capAt(0, 1)) {
		path.push(["L", x, y]);
	}

	path.push(["Z"]);
};

export const headingAtEnd = (curve: TCurve): TVec => {
	const [x, y] = headingAtStart(reverseCurve(curve));

	return [-x, -y];
};

export interface IProfiledStroke {
	width: number;
	stops: TWidthStop[];
	cap: "butt" | "round" | "square";
	join: "miter" | "round" | "bevel";
}
