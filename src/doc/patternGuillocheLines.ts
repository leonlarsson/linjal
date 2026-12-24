import { type IBounds, lerp, TAU, type TVec } from "#/lib/math";

import { numberedIds } from "./patternParts";
import type { TEdge, TPattern, TPoint } from "./schema";

/**
 * The lines of a guilloche, each a formula: given how far along it is, where it lies. A ring of
 * them runs round a rosette or along a band between two edges that are waves of their own, and
 * what it's laid on (`ILay`) says where on the page that is, so one set of formulas draws rosettes,
 * borders, ribbons and the fields behind them.
 */

export type TRing = TPattern["guilloche"]["rosettes"][number]["rings"][number];
type TWeave = TRing["weaves"][number];
type TRingEdge = TRing["inner"];

/** What a ring is laid on: a disk, or a band along a line. */
export interface ILay {
	/** Where on the page: `u` 0 to 1 once along it, `v` 0 to 1 across it (from a disk's middle out). */
	at: (u: number, v: number) => TVec;
	/** Whether it comes back round to where it started. */
	isClosed: boolean;
	/** How long it is at `v`, and how wide, in px. */
	lengthAt: (v: number) => number;
	width: number;
}

/** One line: its places as points with the way it runs there, so curves through them are true to it. */
export interface ITracedLine {
	/** x, y and the handle's x and y, for each point in turn. */
	spots: Float64Array;
	/** How wide it is at each, where that changes along it. */
	shares: Float64Array | null;
	isClosed: boolean;
	/** Which line of its weave it is, for the ink it takes. */
	turn: number;
}

/** A line as its formula, before it's traced. */
interface ILine {
	at: (t: number) => TVec;
	/** How wide it is there, as a share of its width, where that changes along it. */
	shareAt?: (t: number) => number;
	isClosed: boolean;
	turn: number;
	/** About how many bends it has, to start from when looking for how many points it needs. */
	bends: number;
}

/** The lines of a weave that can be seen, and how many points each of them takes. */
export interface IWoven {
	lines: ILine[];
	count: number;
	weave: TWeave;
}

/** How far a curve may stray from its line, in px: a fraction of a hair, also at four times the size. */
const TOLERANCE = 0.1;

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;

/** How much of a sharp crest is rounded off, so a line can still follow it smoothly. */
const CREST_ROUNDING = 0.012;
const CREST_TOP = Math.sqrt(1 + CREST_ROUNDING) - Math.sqrt(CREST_ROUNDING);
/** A wave that's 1 on a point at whole numbers and hangs between them, like a rope between posts. */
const pointed = (x: number) => {
	const sine = Math.sin(Math.PI * x);
	return (
		1 - (2 * (Math.sqrt(sine * sine + CREST_ROUNDING) - Math.sqrt(CREST_ROUNDING))) / CREST_TOP
	);
};

/** A wave from -1 to 1, highest at whole numbers. */
const waveAt = (x: number, tip: number) => {
	const even = Math.cos(TAU * x);
	if (tip === 0) {
		return even;
	}
	return tip > 0 ? lerp(even, pointed(x), tip) : lerp(even, -pointed(x + 0.5), -tip);
};

/** How far across an edge lies, `u` along it. */
const edgeAt = ({ at, waves }: TRingEdge, u: number) => {
	let v = at;
	for (const { count, depth, shift, tip } of waves) {
		v += depth * waveAt(count * u + shift, tip);
	}
	return v;
};

/** How many parts all alike a ring falls into: turned by one of them it's the same ring again. */
const likePartsOf = ({ inner, outer, weaves }: TRing) => {
	const counts = [
		...[...inner.waves, ...outer.waves].map(({ count }) => count),
		...weaves.flatMap(({ kind, waveCount }) => (kind === "courses" ? [waveCount] : [])),
	];
	return counts.length > 0
		? counts.reduce(gcd)
		: weaves.reduce(
				(all, { kind, waveCount }) => (kind === "strands" ? gcd(waveCount, all) : all),
				0,
			) || 12;
};

/** The nearest whole multiple of `step` to a number, and at least one of it. */
const multipleOf = (step: number, value: number) => Math.max(Math.round(value / step), 1) * step;

/** How many times rays halve in number on their way in, where they'd run into each other. */
const RAY_HALVINGS = 5;

const DELTA = 1e-5;

/** A line through `count` places on it, the way it runs there as each one's handle. */
const traced = ({ at, shareAt, isClosed, turn }: ILine, count: number): ITracedLine => {
	const total = isClosed ? count : count + 1;
	const spots = new Float64Array(total * 4);
	const shares = shareAt ? new Float64Array(total) : null;
	const reach = 1 / (count * 3 * 2 * DELTA);
	for (let i = 0; i < total; i++) {
		const t = i / count;
		const [x, y] = at(t);
		const [ax, ay] = at(t - DELTA);
		const [bx, by] = at(t + DELTA);
		spots[i * 4] = x;
		spots[i * 4 + 1] = y;
		spots[i * 4 + 2] = (bx - ax) * reach;
		spots[i * 4 + 3] = (by - ay) * reach;
		if (shares && shareAt) {
			shares[i] = shareAt(t);
		}
	}
	return { spots, shares, isClosed, turn };
};

/** How far the curves through a line's points stray from it, at the worst of the places looked at. */
const strayOf = (line: ILine, { spots }: ITracedLine, count: number) => {
	let most = 0;
	const total = spots.length / 4;
	const looked = Math.min(count, 160);
	for (let k = 0; k < looked; k++) {
		const i = Math.floor((k * count) / looked);
		const [a, b] = [i * 4, ((i + 1) % total) * 4];
		for (const s of [0.27, 0.5, 0.73]) {
			const r = 1 - s;
			const [p0, p1, p2, p3] = [r * r * r, 3 * r * r * s, 3 * r * s * s, s * s * s];
			const [x, y] = line.at((i + s) / count);
			const cx =
				p0 * spots[a] +
				p1 * (spots[a] + spots[a + 2]) +
				p2 * (spots[b] - spots[b + 2]) +
				p3 * spots[b];
			const cy =
				p0 * spots[a + 1] +
				p1 * (spots[a + 1] + spots[a + 3]) +
				p2 * (spots[b + 1] - spots[b + 3]) +
				p3 * spots[b + 1];
			most = Math.max(most, Math.hypot(cx - x, cy - y));
		}
	}
	return most;
};

/** How many points a line needs for its curves to be true to it. */
const pointsNeeded = (line: ILine) => {
	let count = Math.max(Math.ceil(line.bends * 4), 6);
	for (let i = 0; i < 4; i++) {
		const stray = strayOf(line, traced(line, count), count);
		if (stray <= TOLERANCE && stray > TOLERANCE * 0.3) {
			break;
		}
		// A curve through twice as many points strays a sixteenth as far.
		const by = (stray / (TOLERANCE * 0.7)) ** 0.25;
		count = Math.max(Math.ceil(count * Math.min(Math.max(by, 0.4), 3)), line.isClosed ? 6 : 2);
	}
	return count;
};

/** How many points lines all alike but for where they start take: as many each as the neediest looked at. */
const pointsForAll = (lines: ILine[]) =>
	lines.length === 0
		? 0
		: Math.max(
				...[0, Math.floor(lines.length / 3), lines.length - 1].map((i) => pointsNeeded(lines[i])),
			);

/** Whether anything of a line can be in the box, going by places close along it. */
const isSeen = ({ at, bends }: ILine, { minX, minY, maxX, maxY }: IBounds) => {
	const looked = Math.ceil(bends * 6) + 24;
	const past = ((maxX - minX + maxY - minY) / 2) * 0.03;
	for (let i = 0; i <= looked; i++) {
		const [x, y] = at(i / looked);
		if (x > minX - past && x < maxX + past && y > minY - past && y < maxY + past) {
			return true;
		}
	}
	return false;
};

/** A weave's lines, traced. */
export const tracedLines = ({ lines, count }: IWoven): ITracedLine[] =>
	lines.map((line) => traced(line, count));

export interface IWeaving {
	/** How far apart lines lie, and how wide they are, in px. */
	spacing: number;
	lineWidth: number;
	/** How far what runs through the pattern has gone, in turns. */
	flow: number;
	/** How many inks lines take in turn: as many of each, so the ring stays even. */
	inkCount: number;
	/** The part's own curl, beside each weave's. */
	loop: number;
	/** How much thinner lines run between their turns. */
	swell: number;
	/** What can be seen: lines wholly outside it aren't drawn. */
	box: IBounds;
}

/** The lines of a ring, weave by weave. */
export const ringLines = (ring: TRing, lay: ILay, weaving: IWeaving): IWoven[] => {
	const { inner, outer, pace } = ring;
	const { flow, inkCount, lineWidth, swell } = weaving;
	const parts = likePartsOf(ring);
	const turned = (flow * pace) / parts;
	const low = (u: number) => edgeAt(inner, u - turned);
	const high = (u: number) => edgeAt(outer, u - turned);
	const middle = (inner.at + outer.at) / 2;
	const depth = Math.max(Math.abs(outer.at - inner.at), 0.002) * lay.width;
	const edgeBends = Math.max(1, ...[...inner.waves, ...outer.waves].map(({ count }) => count));
	return ring.weaves.map((weave) => {
		const { kind, waveCount, density, shift, step, run } = weave;
		const spacing = weaving.spacing / density;
		const finest = lineWidth * weave.lineScale * 1.8;
		const lines: ILine[] = [];
		if (kind === "strands") {
			const waveLength = lay.lengthAt(middle) / waveCount;
			const slope = (depth * Math.PI) / waveLength;
			const wanted = (waveLength * (slope / Math.hypot(1, slope))) / spacing;
			const room = lay.lengthAt(Math.min(inner.at, outer.at)) / waveCount / finest;
			// So many that the ring falls into parts all alike, each ink in each of them as often.
			const even = lcm(2, inkCount * (parts / gcd(parts, waveCount)));
			const most = Math.max(Math.min(wanted, room, 400), 1);
			const count = even <= most * 1.5 ? multipleOf(even, most) : multipleOf(inkCount, most);
			const curl = Math.max(Math.min(weave.loop + weaving.loop, 1), -1) * 4.4;
			for (let k = 0; k < count; k++) {
				const from = k / count + shift;
				lines.push({
					turn: k,
					isClosed: lay.isClosed,
					bends: waveCount + edgeBends,
					at: (t) => {
						const angle = TAU * (waveCount * (t - turned) + from);
						const u = t + (curl * Math.cos(angle)) / (TAU * waveCount);
						return lay.at(u, lerp(low(u), high(u), (1 + Math.sin(angle)) / 2));
					},
					...(swell > 0 && {
						shareAt: (t) =>
							1 - swell * 0.8 * (1 - Math.sin(TAU * (waveCount * (t - turned) + from))) * 0.5,
					}),
				});
			}
		} else if (kind === "courses") {
			const count = Math.min(Math.max(Math.round(depth / Math.max(spacing, finest)), 1), 600);
			// Its waves stay inside the ring's edges.
			const pad = Math.min(weave.depth / count, 0.4);
			for (let j = 0; j < count; j++) {
				const v =
					lay.isClosed || count === 1
						? pad + ((1 - 2 * pad) * (j + 0.5)) / count
						: (j + 0.5) / count;
				const from = step * Math.floor(j / run) + shift;
				const swing = weave.depth / count;
				lines.push({
					turn: j,
					isClosed: lay.isClosed,
					bends: weave.depth > 0 ? waveCount + edgeBends : edgeBends,
					at: (t) => {
						const across = v + swing * Math.sin(TAU * (waveCount * (t - turned) + from));
						return lay.at(t, lerp(low(t), high(t), across));
					},
					...(swell > 0 && {
						shareAt: (t) =>
							1 - swell * 0.8 * (1 + Math.cos(TAU * (waveCount * (t - turned) + from))) * 0.5,
					}),
				});
			}
		} else {
			const halvings = 2 ** RAY_HALVINGS;
			// After so many of them the same come again: one that's drawn whole, and those between.
			const set = lcm(halvings, inkCount);
			const hasWaves = inner.waves.length + outer.waves.length > 0;
			const even = hasWaves ? parts * set : lcm(set, 8);
			const wanted = Math.min(
				lay.lengthAt(Math.max(outer.at, inner.at)) / Math.max(spacing, finest),
				1200,
			);
			const count = multipleOf(even, wanted);
			// Edges without waves let it go round by a set at a time, or it would race.
			const going = hasWaves ? turned : (flow * pace * set) / count;
			const [near, far] = [lay.lengthAt(inner.at), lay.lengthAt(outer.at)];
			for (let j = 0; j < count; j++) {
				let every = 1;
				while (every < halvings && j % (every * 2) === 0) {
					every *= 2;
				}
				// Where those as few as it have room beside each other: from there on out it's drawn.
				const needed = (count / every) * Math.max(spacing * 0.75, finest);
				const start = far === near ? 0 : (needed - near) / (far - near);
				if (start >= 0.96) {
					continue;
				}
				const first = Math.max(start, 0);
				const from = step * Math.floor(j / run) + shift + flow * pace;
				lines.push({
					turn: j,
					isClosed: false,
					bends: weave.depth > 0 ? waveCount : 0.5,
					at: (t) => {
						const v = lerp(first, 1, t);
						const u =
							j / count + going + (weave.depth / count) * Math.sin(TAU * (waveCount * v - from));
						return lay.at(u, lerp(low(u), high(u), v));
					},
				});
			}
		}
		const seen = lines.filter((line) => isSeen(line, weaving.box));
		return { lines: seen, count: pointsForAll(seen), weave };
	});
};

/** The outline of what a ring reaches to at one of its edges, a little further out by `grown` across. */
export const edgeLine = (
	ring: TRing,
	side: "inner" | "outer",
	lay: ILay,
	flow: number,
	grown: number,
): ITracedLine => {
	const turned = (flow * ring.pace) / likePartsOf(ring);
	const edge = ring[side];
	const line: ILine = {
		turn: 0,
		isClosed: lay.isClosed,
		bends: Math.max(2, ...edge.waves.map(({ count }) => count)),
		at: (t) => lay.at(t, edgeAt(edge, t - turned) + grown),
	};
	return traced(line, pointsNeeded(line));
};

const kept = (value: number) => Math.round(value * 1000) / 1000 + 0;

/**
 * Lines as the points and edges of one shape, and the box round them. With a box to be seen in,
 * the stretches of a line that lie wholly outside it, by more than half its `lineWidth`, are left out.
 */
export const partsOfLines = (lines: ITracedLine[], seenIn?: IBounds, lineWidth = 0) => {
	const idOf = numberedIds("g");
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	const bounds: IBounds = {
		minX: Number.POSITIVE_INFINITY,
		minY: Number.POSITIVE_INFINITY,
		maxX: Number.NEGATIVE_INFINITY,
		maxY: Number.NEGATIVE_INFINITY,
	};
	const past = lineWidth / 2;
	/** Whether the box round a stretch, handles and all, reaches the box it's to be seen in. */
	const reaches = (spots: Float64Array, i: number, next: number) => {
		if (!seenIn) {
			return true;
		}
		const [x, y, hx, hy] = [0, 1, 2, 3].map((k) => spots[i * 4 + k]);
		const [toX, toY, toHx, toHy] = [0, 1, 2, 3].map((k) => spots[next * 4 + k]);
		return (
			Math.max(x, x + hx, toX, toX - toHx) >= seenIn.minX - past &&
			Math.min(x, x + hx, toX, toX - toHx) <= seenIn.maxX + past &&
			Math.max(y, y + hy, toY, toY - toHy) >= seenIn.minY - past &&
			Math.min(y, y + hy, toY, toY - toHy) <= seenIn.maxY + past
		);
	};
	for (const { spots, shares, isClosed } of lines) {
		const total = spots.length / 4;
		const ids: string[] = [];
		const pointAt = (i: number) => {
			if (ids[i]) {
				return ids[i];
			}
			const [x, y] = [kept(spots[i * 4]), kept(spots[i * 4 + 1])];
			const id = idOf();
			ids[i] = id;
			points.push({
				...{ id, x, y, isDot: false, cornerRadius: null },
				...(shares && { widthShare: kept(shares[i]) }),
			});
			bounds.minX = Math.min(bounds.minX, x);
			bounds.minY = Math.min(bounds.minY, y);
			bounds.maxX = Math.max(bounds.maxX, x);
			bounds.maxY = Math.max(bounds.maxY, y);
			return id;
		};
		for (let i = 0; i < (isClosed ? total : total - 1); i++) {
			const next = (i + 1) % total;
			if (!reaches(spots, i, next)) {
				continue;
			}
			edges.push({
				...{ a: pointAt(i), b: pointAt(next), id: idOf() },
				handleA: [kept(spots[i * 4 + 2]), kept(spots[i * 4 + 3])],
				handleB: [kept(-spots[next * 4 + 2]), kept(-spots[next * 4 + 3])],
				color: null,
				width: null,
				isHidden: false,
			});
		}
	}
	return { points, edges, bounds };
};
