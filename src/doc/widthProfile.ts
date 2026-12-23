import type { TVec } from "#/lib/math";

import { flattenCurve, reverseCurve, type TCurve } from "./bezier";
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
const piecesByTurn = ([p0, p1, p2, p3]: TCurve, half: number) => {
	const sides = [p1, p2, p3].map((to, i): TVec => {
		const from = [p0, p1, p2][i];
		return [to[0] - from[0], to[1] - from[1]];
	});
	const lengths = sides.map(([x, y]) => Math.hypot(x, y));
	const long = lengths[0] + lengths[1] + lengths[2];
	const known = sides.filter((_, i) => lengths[i] > 1e-6);
	const turn = known.slice(1).reduce((sum, [x, y], i) => {
		const [bx, by] = known[i];
		return sum + Math.abs(Math.atan2(bx * y - by * x, bx * x + by * y));
	}, 0);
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
const HARDLY_TURNS = 0.35;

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
			isJoined = straight > Math.cos(HARDLY_TURNS);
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
				const start = Math.atan2(last[1] - a.at[1], last[0] - a.at[0]);
				const end = Math.atan2(normal[1], normal[0]);
				let sweep = end - start;
				while (sweep > Math.PI) {
					sweep -= Math.PI * 2;
				}
				while (sweep < -Math.PI) {
					sweep += Math.PI * 2;
				}
				if (join === "round") {
					points.push(...arc(a.at, ha, start, sweep));
				} else if (join === "miter" && Math.abs(sweep) < Math.PI * 0.84) {
					// A point where the two sides would meet, unless that's too far out.
					const reach = ha / Math.cos(sweep / 2);
					const angle = start + sweep / 2;
					points.push([a.at[0] + Math.cos(angle) * reach, a.at[1] + Math.sin(angle) * reach]);
				}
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

/**
 * The outline of lines drawn with a width profile, to fill by the nonzero rule. Each line has
 * the profile over its own length; with `dash` it's cut into dashes that keep the width the
 * whole line has where they lie.
 */
export const profiledOutline = (
	chains: IChain[],
	stroke: IProfiledStroke,
	dash: { length: number; gap: number; offset: number } | null = null,
): TPath =>
	profiledPolygons(chains, stroke, dash).flatMap(
		(points): TPath => [
			...points.map((p, i): TPath[number] => [i === 0 ? "M" : "L", p[0], p[1]]),
			["Z"],
		],
	);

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
