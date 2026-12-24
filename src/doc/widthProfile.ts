import type { TVec } from "#/lib/math";

import { flattenCurve, isStraightCurve, reverseCurve, type TCurve } from "./bezier";
import type { IChain } from "./displayList";
import type { TPath } from "./path";
import type { TEdge, TPoint } from "./schema";

/**
 * A stroke whose width changes along its line: thin at the ends, swelling in the middle,
 * tapering to a point. The profile is a list of stops, each a place along the line (0 to 1)
 * and how much of the stroke's width the line has there (0 to 1); between stops the width
 * runs straight from one to the next. No stops is a line of one width.
 *
 * Such a line can't be drawn as a stroke, so its outline is built here and filled, by the
 * nonzero rule: the outline goes down one side of the line and back up the other, and where
 * it folds over itself inside a tight bend the fold is still inside.
 */
export type TWidthStop = [number, number];

/** The profiles offered by name. "Uniform" is no profile at all. */
export const WIDTH_PROFILES: { id: string; label: string; stops: TWidthStop[] }[] = [
	{ id: "uniform", label: "Uniform", stops: [] },
	{
		id: "taperEnd",
		label: "Taper end",
		stops: [
			[0, 1],
			[0.55, 0.8],
			[1, 0],
		],
	},
	{
		id: "taperStart",
		label: "Taper start",
		stops: [
			[0, 0],
			[0.45, 0.8],
			[1, 1],
		],
	},
	{
		id: "taperBoth",
		label: "Taper both ends",
		stops: [
			[0, 0],
			[0.2, 0.85],
			[0.5, 1],
			[0.8, 0.85],
			[1, 0],
		],
	},
	{
		id: "lens",
		label: "Lens",
		stops: [
			[0, 0],
			[0.25, 0.7],
			[0.5, 1],
			[0.75, 0.7],
			[1, 0],
		],
	},
	{
		id: "wedge",
		label: "Wedge",
		stops: [
			[0, 1],
			[1, 0],
		],
	},
	{
		id: "pinch",
		label: "Pinch",
		stops: [
			[0, 1],
			[0.5, 0.2],
			[1, 1],
		],
	},
];

const sorted = (stops: TWidthStop[]) => [...stops].sort((a, b) => a[0] - b[0]);

/** The name of the offered profile these stops are, or "custom". */
export const profileIdOf = (stops: TWidthStop[]) =>
	WIDTH_PROFILES.find(
		(profile) =>
			profile.stops.length === stops.length &&
			sorted(stops).every(
				(stop, i) =>
					Math.abs(stop[0] - profile.stops[i][0]) < 1e-6 &&
					Math.abs(stop[1] - profile.stops[i][1]) < 1e-6,
			),
	)?.id ?? "custom";

/** How much of the stroke's width the line has at `share` of its length. */
export const widthShareAt = (stops: TWidthStop[], share: number) => {
	if (stops.length === 0) {
		return 1;
	}
	const ordered = sorted(stops);
	if (share <= ordered[0][0]) {
		return ordered[0][1];
	}
	for (let i = 1; i < ordered.length; i++) {
		const [at, value] = ordered[i];
		if (share <= at) {
			const [before, valueBefore] = ordered[i - 1];
			const span = at - before;
			return span < 1e-9 ? value : valueBefore + ((value - valueBefore) * (share - before)) / span;
		}
	}
	return ordered[ordered.length - 1][1];
};

/** How much of its width an edge has at its two ends (`widthShare`), or null where it has all. */
export const sharesOfEdge = (
	edge: Pick<TEdge, "a" | "b">,
	points: Pick<Map<string, TPoint>, "get">,
): [number, number] | null => {
	const [a = 1, b = 1] = [points.get(edge.a)?.widthShare, points.get(edge.b)?.widthShare];
	return a === 1 && b === 1 ? null : [a, b];
};

interface ISpot {
	at: TVec;
	/** How much of the line's width there is here by its points (`IChain.shares`). */
	share: number;
	/** How far along the whole line, as a length. */
	along: number;
	/**
	 * Which way the curve itself runs at an end of a line whose points say how wide it is, which
	 * the chords it's drawn in are a little off: two colors meeting on a curve are cut alike by it.
	 */
	heading?: TVec;
}

/** Which way a curve sets off, as a length of 1. */
const headingAtStart = ([start, ...others]: TCurve): TVec => {
	const [x, y] =
		others.find((at) => Math.hypot(at[0] - start[0], at[1] - start[1]) > 1e-6) ?? start;
	const long = Math.hypot(x - start[0], y - start[1]) || 1;
	return [(x - start[0]) / long, (y - start[1]) / long];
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
const spotsOf = (chain: IChain, half: number): ISpot[] => {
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

/** The part of a line between two lengths along it. */
const between = (spots: ISpot[], from: number, to: number): ISpot[] => {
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

export interface IProfiledStroke {
	width: number;
	stops: TWidthStop[];
	cap: "butt" | "round" | "square";
	join: "miter" | "round" | "bevel";
}

/** What fills the outside of a corner: from where one piece's side ends to the way the next faces. */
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
 * One side of a line, moved sideways by half the width the line has at each spot: to the
 * left of the way it runs for `side` 1, to the right for -1. Outer corners are joined. From the
 * corner `smoothFrom` on, and as far from the end, those that hardly turn are one point.
 */
const sideOf = (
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
				// Where the two pieces' sides cross, on the line halfway between them.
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
const capOf = (end: TVec, heading: number, half: number, cap: string): TVec[] => {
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

const headingOf = (from: TVec, to: TVec) => Math.atan2(to[1] - from[1], to[0] - from[0]);

/** The places of one line and what its sides run through, in rows the next one uses again. */
const places = {
	xs: new Float64Array(256),
	ys: new Float64Array(256),
	/** Half as wide as the line is there. */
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

/** `spotsOf()` in those rows, for a line whose points say how wide it is. Says how many there are. */
const placesOf = ({ curves, shares = [] }: IChain, half: number) => {
	let count = 0;
	for (let index = 0; index < curves.length; index++) {
		const curve = curves[index];
		const [p0, p1, p2, p3] = curve;
		const from = shares[index];
		const to = shares[index + 1];
		const isStraight = isStraightCurve(curve);
		const pieces = piecesByTurn(curve, half);
		roomForPlaces(count + pieces + 1);
		const { xs, ys, halves, steps } = places;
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
			if (count > 0) {
				step = Math.hypot(x - xs[count - 1], y - ys[count - 1]);
				if (step <= 1e-6) {
					continue;
				}
			}
			xs[count] = x;
			ys[count] = y;
			halves[count] = half * (from + ((to - from) * i) / pieces);
			steps[count] = step;
			count++;
		}
	}
	return count;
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
 * What `profiledPolygons()` gives of a line whose points alone say how wide it is, put straight
 * into a path. A picture drawn in such lines has thousands, and they move from frame to frame.
 */
const addTapered = (path: TPath, chain: IChain, { width, cap, join }: IProfiledStroke) => {
	const count = placesOf(chain, width / 2);
	if (count < 2) {
		return;
	}
	const { curves } = chain;
	const [x, y] = headingAtStart(reverseCurve(curves[curves.length - 1]));
	const headings: [TVec, TVec] = [headingAtStart(curves[0]), [-x, -y]];
	const { xs, ys, halves } = places;
	const left = taperedSide(count, headings, 1, join);
	const right = taperedSide(count, headings, -1, join);
	const capAt = (at: number, from: number) => {
		const end: TVec = [xs[at], ys[at]];
		return capOf(end, headingOf([xs[from], ys[from]], end), halves[at], cap);
	};
	const caps = cap === "butt" ? [[], []] : [capAt(count - 1, count - 2), capAt(0, 1)];
	path.push(["M", left[0], left[1]]);
	for (let i = 2; i < left.length; i += 2) {
		path.push(["L", left[i], left[i + 1]]);
	}
	for (const spot of caps[0]) {
		path.push(["L", spot[0], spot[1]]);
	}
	for (let i = right.length - 2; i >= 0; i -= 2) {
		path.push(["L", right[i], right[i + 1]]);
	}
	for (const spot of caps[1]) {
		path.push(["L", spot[0], spot[1]]);
	}
	path.push(["Z"]);
};

/**
 * The outline of lines drawn with a width profile, to fill by the nonzero rule. Each line has
 * the profile over its own length; with `dash` it's cut into dashes that keep the width the
 * whole line has where they lie.
 */
export const profiledOutline = (
	chains: IChain[],
	stroke: IProfiledStroke,
	dash: { length: number; gap: number; offset: number } | null = null,
): TPath => {
	const path: TPath = [];
	const isWhole = stroke.stops.length === 0 && !(dash && dash.length > 0);
	for (const chain of chains) {
		if (isWhole && chain.shares && !chain.isClosed) {
			addTapered(path, chain, stroke);
			continue;
		}
		for (const points of profiledPolygons([chain], stroke, dash)) {
			for (let i = 0; i < points.length; i++) {
				path.push([i === 0 ? "M" : "L", points[i][0], points[i][1]]);
			}
			path.push(["Z"]);
		}
	}
	return path;
};

/** The same outline as closed polygons, each a loop of points. */
export const profiledPolygons = (
	chains: IChain[],
	stroke: IProfiledStroke,
	dash: { length: number; gap: number; offset: number } | null = null,
): TVec[][] => {
	const path: TVec[][] = [];
	const polygon = (points: TVec[]): TVec[][] => (points.length < 3 ? [] : [points]);
	for (const chain of chains) {
		const spots = spotsOf(chain, stroke.width / 2);
		const total = spots[spots.length - 1]?.along ?? 0;
		if (spots.length < 2 || total <= 0) {
			continue;
		}
		const halfAt = (spot: ISpot) =>
			(stroke.width / 2) * spot.share * Math.max(widthShareAt(stroke.stops, spot.along / total), 0);
		const outline = (part: ISpot[], isLoop: boolean) => {
			if (part.length < 2) {
				return;
			}
			if (isLoop) {
				// Round and round: the corner where it meets itself is joined like any other.
				const [before, last] = part.slice(-2);
				const round = [...part, { ...part[1], along: last.along }];
				const lead = [{ ...before, along: 0 }, ...round];
				const roundOf = (side: 1 | -1) =>
					chain.shares
						? sideOf(lead, halfAt, side, stroke.join, 2).slice(2, -1)
						: sideOf(lead, halfAt, side, stroke.join).slice(2);
				path.push(...polygon(roundOf(1)), ...polygon(roundOf(-1).reverse()));
				return;
			}
			const first = part[0];
			const last = part[part.length - 1];
			const left = sideOf(part, halfAt, 1, stroke.join, chain.shares && 1);
			const right = sideOf(part, halfAt, -1, stroke.join, chain.shares && 1).reverse();
			path.push(
				...polygon([
					...left,
					...capOf(last.at, headingOf(part[part.length - 2].at, last.at), halfAt(last), stroke.cap),
					...right,
					...capOf(first.at, headingOf(part[1].at, first.at), halfAt(first), stroke.cap),
				]),
			);
		};
		if (!dash || dash.length <= 0) {
			outline(spots, chain.isClosed);
			continue;
		}
		const period = dash.length + Math.max(dash.gap, 0.01);
		// Where the first dash starts: slid by the offset, and never past the line's start.
		let start = -((((dash.offset % period) + period) % period) as number);
		for (; start < total; start += period) {
			const from = Math.max(start, 0);
			const to = Math.min(start + dash.length, total);
			if (to > from) {
				outline(between(spots, from, to), false);
			}
		}
	}
	return path;
};
