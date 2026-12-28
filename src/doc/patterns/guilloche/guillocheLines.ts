import { type TPattern } from "#/doc/patterns/patternSchema";
import { type TEdge, type TPoint } from "#/doc/schema/shape";
import { clamp, type IBounds, lerp, TAU, type TMatrix } from "#/lib/math";

import { numberedIds } from "../shared/parts";

/**
 * The lines of a guilloche, each a formula: given how far along it is, where it lies. A ring of
 * them runs round a rosette or along a band between two edges that are waves of their own, and
 * what it's laid on (`ILay`) says where on the page that is, so one set of formulas draws rosettes,
 * borders, ribbons and the fields behind them. Curves are fitted to the formulas with as few points
 * as stay true to them, and kept, so what hasn't changed since the last picture isn't traced again.
 */

export type TRing = TPattern["guilloche"]["rosettes"][number]["rings"][number];
type TWeave = TRing["weaves"][number];
type TRingEdge = TRing["inner"];

/** A place that's written into, so tracing thousands of lines makes nothing to throw away. */
type TSpot = Float64Array;

/** What a ring is laid on: a disk, or a band along a line. */
export interface ILay {
	/** Where on the page: `u` 0 to 1 once along it, `v` 0 to 1 across it (from a disk's middle out). */
	at: (u: number, v: number, spot: TSpot) => void;
	/** Whether it comes back round to where it started. */
	isClosed: boolean;
	/** How long it is at `v`, and how wide, in px. */
	lengthAt: (v: number) => number;
	width: number;
	/** For a disk: `at` is a round one's round 0, 0, and this puts it on the page. */
	matrix?: TMatrix;
	/** What it's laid by, as text: two the same are the same lay. */
	key: string;
}

/** What each point of a traced line takes: x, y, then the handle before it and the one after it, from it. */
export const PER_POINT = 6;

/** One line as points with curves between them. */
export interface ITracedLine {
	spots: Float64Array;
	/** How wide it is at each, where that changes along it. */
	shares: Float64Array | null;
	isClosed: boolean;
	/** Whether it's straight between its points. */
	isStraight?: boolean;
	/** Which line of its weave it is, for the ink it takes. */
	turn: number;
}

/** A line as its formula, before it's traced. */
interface ILine {
	at: (t: number, spot: TSpot) => void;
	/** How wide it is there, as a share of its width, where that changes along it. */
	shareAt?: (t: number) => number;
	isClosed: boolean;
	isStraight?: boolean;
	turn: number;
	/** Its points come in so many to each of its waves: how many waves, and where along it one starts. */
	waves: number;
	from: number;
	/** Where it needs a point whatever else, along it: where its width takes a turn. */
	stop?: number;
}

/** The lines of a weave, how many points each of them takes, and how many of its parts are alike. */
export interface IWoven {
	weave: TWeave;
	/** Each traced as far as the first of its `parts`, the rest being that turned round a disk. */
	lines: ITracedLine[];
	parts: number;
	/** How far round the disk they're turned, once round being 1. */
	turned: number;
	/** How far along the ring has gone, on a disk or a band alike. */
	gone: number;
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

/** How far across an edge lies, `u` along it, its waves `deep` times as deep as they're set. */
const edgeAt = ({ at, waves }: TRingEdge, u: number, deep: number) => {
	let v = at;

	for (const { count, depth, shift, tip } of waves) {
		v += deep * depth * waveAt(count * u + shift, tip);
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

const DELTA = 1e-5;
const HERE = new Float64Array(2);
const BEFORE = new Float64Array(2);
const AFTER = new Float64Array(2);

/** Where a line is at `t` and which way it runs there and how fast: four numbers, written at `i`. */
const lookAt = ({ at }: ILine, t: number, into: Float64Array, i: number) => {
	at(t, HERE);
	at(t - DELTA, BEFORE);
	at(t + DELTA, AFTER);
	into[i] = HERE[0];
	into[i + 1] = HERE[1];
	into[i + 2] = (AFTER[0] - BEFORE[0]) / (2 * DELTA);
	into[i + 3] = (AFTER[1] - BEFORE[1]) / (2 * DELTA);
};

/** The places along a curve that are held to its line. */
const HELD = [0.25, 0.5, 0.75];
const TIMES = new Float64Array(HELD.length);
/** What `fitBetween` finds: how much longer the handles at a curve's two ends are than as fast as the line runs, and how far off it is. */
const FIT = new Float64Array(3);
/** Handles that a round changes by less than this share are as good as they get. */
const SETTLED = 0.003;

/**
 * The curve between two places on a line that lies closest to it: it leaves and arrives the way the
 * line runs, and how long its handles are is worked out from three places between, which is what lets
 * a quarter of a wave be one curve. `ends` holds the two as `lookAt()` wrote them, at `a` and `b`.
 */
const fitBetween = (
	line: ILine,
	from: number,
	to: number,
	ends: Float64Array,
	a: number,
	b: number,
) => {
	// Written out in single numbers: this is run some twenty thousand times a picture.
	const third = (to - from) / 3;
	const x0 = ends[a];
	const y0 = ends[a + 1];
	const ux = ends[a + 2] * third;
	const uy = ends[a + 3] * third;
	const x1 = ends[b];
	const y1 = ends[b + 1];
	const vx = ends[b + 2] * third;
	const vy = ends[b + 3] * third;
	let first = 1;
	let second = 1;
	TIMES.set(HELD);
	const ridge = 1e-4 * (ux * ux + uy * uy + vx * vx + vy * vy) + 1e-9;

	for (let round = 0; round < 4; round++) {
		let m00 = ridge;
		let m01 = 0;
		let m11 = ridge;
		let r0 = 0;
		let r1 = 0;
		let stray = 0;

		for (let k = 0; k < HELD.length; k++) {
			const s = HELD[k];
			const r = 1 - s;
			const w1 = s * s * (3 - 2 * s);
			const c0 = 3 * r * r * s;
			const c1 = 3 * r * s * s;
			const x = x0 + w1 * (x1 - x0) + c0 * first * ux - c1 * second * vx;
			const y = y0 + w1 * (y1 - y0) + c0 * first * uy - c1 * second * vy;
			const e0 = 3 * r * (r - 2 * s);
			const e1 = 3 * s * (2 * r - s);
			let dx = 6 * r * s * (x1 - x0) + e0 * first * ux - e1 * second * vx;
			let dy = 6 * r * s * (y1 - y0) + e0 * first * uy - e1 * second * vy;
			const speed = Math.sqrt(dx * dx + dy * dy) || 1;
			dx /= speed;
			dy /= speed;
			const t = TIMES[k];
			line.at(from + (to - from) * t, HERE);
			const offX = HERE[0] - x;
			const offY = HERE[1] - y;
			const off = dx * offY - dy * offX;
			stray = Math.max(stray, Math.abs(off));
			const g0 = c0 * (dx * uy - dy * ux);
			const g1 = -c1 * (dx * vy - dy * vx);
			m00 += g0 * g0;
			m01 += g0 * g1;
			m11 += g1 * g1;
			r0 += g0 * off;
			r1 += g1 * off;
			// The line's own place beside this one next time, by how fast it runs about there.
			const q = 1 - t;
			const f0 = 3 * q * (q - 2 * t);
			const f1 = 3 * t * (2 * q - t);
			const runX = 6 * q * t * (x1 - x0) + f0 * ux - f1 * vx;
			const runY = 6 * q * t * (y1 - y0) + f0 * uy - f1 * vy;
			const runs = Math.sqrt(runX * runX + runY * runY);
			const ahead = (dx * offX + dy * offY) / Math.max(runs, speed * 0.2, 1e-6);
			TIMES[k] = Math.min(Math.max(t - ahead, t / 2), (1 + t) / 2);
		}

		FIT[2] = stray;

		if (round === 3) {
			break;
		}

		const det = m00 * m11 - m01 * m01;
		const more = (r0 * m11 - r1 * m01) / det;
		const moreToo = (r1 * m00 - r0 * m01) / det;
		first = clamp(first + more, 0.1, 4);
		second = clamp(second + moreToo, 0.1, 4);

		if (round > 0 && Math.abs(more) < SETTLED && Math.abs(moreToo) < SETTLED) {
			break;
		}
	}

	FIT[0] = first * third;
	FIT[1] = second * third;
};

/** Where along a line its points are, `each` of them to a wave: at its crests and halfway between. */
const placesOn = ({ waves, from, isClosed, stop }: ILine, each: number, parts: number) => {
	const step = 1 / (waves * each);
	const start = (0.25 - from) / waves;

	if (isClosed) {
		return Array.from({ length: (waves * each) / parts + 1 }, (_, i) => start + i * step);
	}

	const places = [0];
	const reach = (to: number) => {
		for (let i = Math.ceil((places[places.length - 1] - start) / step + 0.2); ; i++) {
			const t = start + i * step;

			if (t > to - step * 0.2) {
				break;
			}

			places.push(t);
		}

		places.push(to);
	};

	if (stop !== undefined && stop > 0.001 && stop < 0.999) {
		reach(stop);
	}

	reach(1);

	return places;
};

/** A line traced through its points, as far as the first of its parts that are all alike. */
const traced = (line: ILine, each: number, parts: number): ITracedLine => {
	const { isClosed, isStraight, shareAt, turn } = line;
	const places = placesOn(line, each, parts);
	const total = isClosed ? places.length - 1 : places.length;
	const ends = new Float64Array(places.length * 4);
	places.forEach((t, i) => {
		lookAt(line, t, ends, i * 4);
	});
	const spots = new Float64Array(total * PER_POINT);
	const shares = shareAt ? new Float64Array(total) : null;

	for (let i = 0; i < total; i++) {
		spots[i * PER_POINT] = ends[i * 4];
		spots[i * PER_POINT + 1] = ends[i * 4 + 1];

		if (shares && shareAt) {
			shares[i] = shareAt(places[i]);
		}
	}

	if (!isStraight) {
		for (let i = 0; i + 1 < places.length; i++) {
			fitBetween(line, places[i], places[i + 1], ends, i * 4, i * 4 + 4);
			const [here, next] = [i * PER_POINT, ((i + 1) % total) * PER_POINT];
			// The first point as the next part has it is turned on from where it is here.
			const [dx, dy] = i + 1 < total ? [i * 4 + 6, i * 4 + 7] : [2, 3];
			spots[here + 4] = ends[i * 4 + 2] * FIT[0];
			spots[here + 5] = ends[i * 4 + 3] * FIT[0];
			spots[next + 2] = -ends[dx] * FIT[1];
			spots[next + 3] = -ends[dy] * FIT[1];
		}
	}

	return { spots, shares, isClosed, isStraight, turn };
};

/** How many points to a wave are tried, until curves through them are true to their line. */
const EACH = [2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32, 48];
/** The most curves of a line looked at for that. */
const MOST_LOOKED = 24;
const ENDS = new Float64Array(8);

/** How many points to a wave a line needs. */
const pointsNeeded = (line: ILine, parts: number) => {
	if (line.isStraight) {
		return 1;
	}

	return (
		EACH.find((each) => {
			if (line.shareAt && each < 4) {
				return false;
			}

			const places = placesOn(line, each, parts);
			const curves = places.length - 1;
			const looked = Math.min(curves, MOST_LOOKED);

			for (let k = 0; k < looked; k++) {
				const i = Math.floor((k * curves) / looked);
				lookAt(line, places[i], ENDS, 0);
				lookAt(line, places[i + 1], ENDS, 4);
				fitBetween(line, places[i], places[i + 1], ENDS, 0, 4);

				if (FIT[2] > TOLERANCE) {
					return false;
				}
			}

			return true;
		}) ?? EACH[EACH.length - 1]
	);
};

/** How many points to a wave lines all alike but for where they start take: the neediest's of those looked at. */
const pointsForAll = (lines: ILine[], parts: number) =>
	Math.max(
		1,
		...[...new Set([0, Math.floor(lines.length / 3), lines.length - 1])]
			.filter((i) => i >= 0)
			.map((i) => pointsNeeded(lines[i], parts)),
	);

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
	/** How deep every wave is, beside what it's set to. */
	relief: number;
}

/** How many times rays halve in number on their way in, where they'd run into each other. */
const RAY_HALVINGS = 5;

/** How many strands fall into parts as the ring does, each ink in each of them as often. */
const evenStrands = (waveCount: number, alike: number, inkCount: number) =>
	lcm(2, inkCount * (alike / gcd(alike, waveCount)));

/** How far it is across a ring, in px. */
const depthOf = ({ inner, outer }: TRing, lay: ILay) =>
	Math.max(Math.abs(outer.at - inner.at), 0.002) * lay.width;

/** About how many strands there's room for, of so many waves each. */
const strandsFor = (
	{ waveCount, density, lineScale }: TWeave,
	ring: TRing,
	lay: ILay,
	{ spacing, lineWidth }: IWeaving,
) => {
	const [near, far] = [ring.inner.at, ring.outer.at];
	const waveLength = lay.lengthAt((near + far) / 2) / waveCount;
	const slope = (depthOf(ring, lay) * Math.PI) / waveLength;
	const wanted = (waveLength * (slope / Math.hypot(1, slope)) * density) / spacing;
	const narrowest = lay.lengthAt(Math.min(near, far)) / waveCount;

	return clamp(Math.min(wanted, narrowest / (lineWidth * lineScale * 1.8)), 1, 400);
};

/**
 * How many parts a ring falls into with its lines: turned by one of them it's the same again. Where
 * there's no room for each part to have as many strands as the next, it's fewer, each a longer way.
 */
const alikeIn = (ring: TRing, lay: ILay, weaving: IWeaving) =>
	ring.weaves.reduce(
		(all, one) =>
			one.kind === "strands" &&
			evenStrands(one.waveCount, all, weaving.inkCount) > strandsFor(one, ring, lay, weaving) * 1.5
				? gcd(all, one.waveCount)
				: all,
		likePartsOf(ring),
	);

/** The lines of a ring, weave by weave. */
const weave = (ring: TRing, lay: ILay, weaving: IWeaving): IWoven[] => {
	const { inner, outer, pace } = ring;
	const { flow, inkCount, lineWidth, swell, relief } = weaving;
	const isDisk = lay.matrix !== undefined;
	const depth = depthOf(ring, lay);
	const alike = alikeIn(ring, lay, weaving);
	const gone = (flow * pace) / alike;
	// A disk's lines are all turned as one once they're traced; a band's run along it.
	const turned = isDisk ? 0 : gone;
	const low = (u: number) => edgeAt(inner, u - turned, relief);
	const high = (u: number) => edgeAt(outer, u - turned, relief);
	const edgeWaves = [...inner.waves, ...outer.waves].map(({ count }) => count);

	return ring.weaves.map((one) => {
		const { kind, density, shift, step, run } = one;
		// Courses that don't swing, between edges that don't, are plain circles.
		const isPlain = kind === "courses" && one.depth === 0 && edgeWaves.length === 0;
		const waveCount = isPlain ? 4 : one.waveCount;
		const spacing = weaving.spacing / density;
		const finest = lineWidth * one.lineScale * 1.8;
		const lines: ILine[] = [];
		const parts = isDisk ? [...edgeWaves, waveCount].reduce(gcd) : 1;

		if (kind === "strands") {
			const most = strandsFor(one, ring, lay, weaving);
			const even = evenStrands(waveCount, alike, inkCount);
			const count = even <= most * 1.5 ? multipleOf(even, most) : multipleOf(inkCount, most);
			const curl = Math.max(Math.min(one.loop + weaving.loop, 1), -1) * 4.4;

			for (let k = 0; k < count; k++) {
				const from = k / count + shift - waveCount * turned;
				lines.push({
					turn: k,
					isClosed: lay.isClosed,
					waves: waveCount,
					from,
					at: (t, spot) => {
						const angle = TAU * (waveCount * t + from);
						const u = t + (curl * Math.cos(angle)) / (TAU * waveCount);
						lay.at(u, lerp(low(u), high(u), (1 + Math.sin(angle)) / 2), spot);
					},
					...(swell > 0 && {
						shareAt: (t) => 1 - swell * 0.4 * (1 - Math.sin(TAU * (waveCount * t + from))),
					}),
				});
			}
		} else if (kind === "courses") {
			const count = Math.min(Math.max(Math.round(depth / Math.max(spacing, finest)), 1), 600);
			const swing = (one.depth * relief) / count;
			// Its waves stay inside the ring's edges.
			const pad = Math.min(one.depth / count, 0.4);

			for (let j = 0; j < count; j++) {
				const v =
					lay.isClosed || count === 1
						? pad + ((1 - 2 * pad) * (j + 0.5)) / count
						: (j + 0.5) / count;
				const from = step * Math.floor(j / run) + shift - waveCount * turned;
				lines.push({
					turn: j,
					isClosed: lay.isClosed,
					waves: waveCount,
					from,
					at: (t, spot) => {
						const across = v + swing * Math.sin(TAU * (waveCount * t + from));
						lay.at(t, lerp(low(t), high(t), across), spot);
					},
					...(swell > 0 && {
						shareAt: (t) => 1 - swell * 0.4 * (1 + Math.cos(TAU * (waveCount * t + from))),
					}),
				});
			}
		} else {
			const halvings = 2 ** RAY_HALVINGS;
			// After so many of them the same come again: one that's drawn whole, and those between.
			const set = lcm(halvings, inkCount);
			const hasWaves = edgeWaves.length > 0;
			const even = hasWaves ? alike * set : lcm(set, 8);
			const apart = Math.max(spacing, finest);
			const wanted = Math.min(lay.lengthAt(Math.max(outer.at, inner.at)) / apart, 1200);
			const count = multipleOf(even, wanted);
			// Edges without waves let it go round by a set at a time, or it would race.
			const going = hasWaves ? gone : (flow * pace * set) / count;
			const [near, far] = [lay.lengthAt(inner.at), lay.lengthAt(outer.at)];
			const swing = (one.depth * relief) / count;

			for (let j = 0; j < count; j++) {
				let every = 1;

				while (every < halvings && j % (every * 2) === 0) {
					every *= 2;
				}

				// From where as many as it have room beside each other on in, it runs thinner, to nothing
				// where half as many have: what's drawn is as dark all the way, and no ring shows where it ends.
				const needed = (count / every) * apart * 0.92;
				const shareOf = (v: number) => clamp((2 * lerp(near, far, v)) / needed - 1, 0, 1);
				const across = (length: number) => (far === near ? 0 : (length - near) / (far - near));
				const first = near < needed ? Math.max(across(needed / 2), 0) : 0;

				if (first >= 0.97) {
					continue;
				}

				const full = clamp((across(needed) - first) / (1 - first), 0, 1);
				const from = step * Math.floor(j / run) + shift + flow * pace;
				lines.push({
					turn: j,
					isClosed: false,
					isStraight: one.depth === 0,
					waves: one.depth > 0 ? Math.max(waveCount * (1 - first), 0.5) : 1,
					from: one.depth > 0 ? waveCount * first - from : 0,
					stop: near < needed ? full : undefined,
					at: (t, spot) => {
						const v = lerp(first, 1, t);
						const u = j / count + going + swing * Math.sin(TAU * (waveCount * v - from));
						lay.at(u, lerp(low(u), high(u), v), spot);
					},
					...(near < needed && { shareAt: (t) => shareOf(lerp(first, 1, t)) }),
				});
			}

			const each = pointsForAll(lines, 1);

			return {
				weave: one,
				lines: lines.map((line) => traced(line, each, 1)),
				parts: 1,
				turned: 0,
				gone,
			};
		}

		const each = pointsForAll(lines, parts);

		return {
			weave: one,
			lines: lines.map((line) => traced(line, each, parts)),
			parts,
			turned: isDisk ? gone : 0,
			gone,
		};
	});
};

/** The most rings kept traced: those of a few pictures. */
const MOST_KEPT = 80;
const keptRings = new Map<string, IWoven[]>();

/** The lines of a ring, weave by weave; one that has been asked for lately isn't traced again. */
export const ringLines = (ring: TRing, lay: ILay, weaving: IWeaving): IWoven[] => {
	const hasRays = ring.weaves.some(({ kind }) => kind === "rays");
	// What runs through a disk only turns it, unless there are rays, whose waves run along them.
	const isTurning = lay.matrix !== undefined && !hasRays;
	const key = JSON.stringify([ring, lay.key, { ...weaving, flow: isTurning ? 0 : weaving.flow }]);
	const known = keptRings.get(key);
	const woven = known ?? weave(ring, lay, weaving);
	keptRings.delete(key);
	keptRings.set(key, woven);

	if (keptRings.size > MOST_KEPT) {
		keptRings.delete(keptRings.keys().next().value as string);
	}

	const gone = (weaving.flow * ring.pace) / alikeIn(ring, lay, weaving);

	return isTurning ? woven.map((one) => ({ ...one, turned: gone, gone })) : woven;
};

/** A line on the page: a disk's turned, stretched and put in its place, all its parts of it. */
const laid = (line: ITracedLine, parts: number, turned: number, matrix?: TMatrix): ITracedLine => {
	if (!matrix) {
		return line;
	}

	const [a, b, c, d, e, f] = matrix;
	const { spots, shares } = line;
	const own = spots.length / PER_POINT;
	const all = new Float64Array(spots.length * parts);
	const allShares = shares && new Float64Array(shares.length * parts);

	for (let part = 0; part < parts; part++) {
		const angle = TAU * (turned + part / parts);
		const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
		const [ma, mb] = [a * cos + c * sin, b * cos + d * sin];
		const [mc, md] = [c * cos - a * sin, d * cos - b * sin];

		for (let i = 0; i < own; i++) {
			const [from, to] = [i * PER_POINT, (part * own + i) * PER_POINT];

			for (let k = 0; k < PER_POINT; k += 2) {
				const [x, y] = [spots[from + k], spots[from + k + 1]];
				all[to + k] = ma * x + mc * y + (k === 0 ? e : 0);
				all[to + k + 1] = mb * x + md * y + (k === 0 ? f : 0);
			}

			if (shares && allShares) {
				allShares[part * own + i] = shares[i];
			}
		}
	}

	return { ...line, spots: all, shares: allShares };
};

/** A weave's lines on the page. */
export const laidLines = ({ lines, parts, turned }: IWoven, { matrix }: ILay): ITracedLine[] =>
	lines.map((line) => laid(line, parts, turned, matrix));

/** How many points weaves take in all. */
export const pointCountOf = (woven: IWoven[]) =>
	woven.reduce(
		(sum, { lines, parts }) =>
			sum + lines.reduce((all, { spots }) => all + spots.length / PER_POINT, 0) * parts,
		0,
	);

/** The outline of what a ring reaches to at one of its edges, a little further out by `grown` across. */
export const edgeLine = (
	ring: TRing,
	side: "inner" | "outer",
	lay: ILay,
	{ gone, relief }: { gone: number; relief: number },
	grown: number,
): ITracedLine => {
	const turned = lay.matrix ? 0 : gone;
	const edge = ring[side];
	const counts = edge.waves.map(({ count }) => count);
	const parts = lay.matrix ? (counts.length > 0 ? counts.reduce(gcd) : 4) : 1;
	const line: ILine = {
		turn: 0,
		isClosed: lay.isClosed,
		waves: Math.max(4, ...counts),
		from: 0.25,
		at: (t, spot) => lay.at(t, edgeAt(edge, t - turned, relief) + grown, spot),
	};
	line.waves = lcm(line.waves, parts);

	return laid(traced(line, pointsNeeded(line, parts), parts), parts, gone, lay.matrix);
};

/**
 * In thousandths. A hair more than it is, since a place on a round page falls on the very middle
 * between two of them, where a last digit, which browsers differ in, would say which it becomes.
 */
const kept = (value: number) => Math.round(value * 1000 + 1e-6) / 1000 + 0;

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
	const reaches = (spots: Float64Array, a: number, b: number) => {
		if (!seenIn) {
			return true;
		}

		const [x, toX] = [spots[a], spots[b]];
		const [y, toY] = [spots[a + 1], spots[b + 1]];

		return (
			Math.max(x, x + spots[a + 4], toX, toX + spots[b + 2]) >= seenIn.minX - past &&
			Math.min(x, x + spots[a + 4], toX, toX + spots[b + 2]) <= seenIn.maxX + past &&
			Math.max(y, y + spots[a + 5], toY, toY + spots[b + 3]) >= seenIn.minY - past &&
			Math.min(y, y + spots[a + 5], toY, toY + spots[b + 3]) <= seenIn.maxY + past
		);
	};

	for (const { spots, shares, isClosed, isStraight } of lines) {
		const total = spots.length / PER_POINT;
		const ids: string[] = [];
		const pointAt = (i: number) => {
			if (ids[i]) {
				return ids[i];
			}

			const [x, y] = [kept(spots[i * PER_POINT]), kept(spots[i * PER_POINT + 1])];
			const id = idOf();
			ids[i] = id;
			points.push(
				shares
					? { id, x, y, isDot: false, cornerRadius: null, widthShare: kept(shares[i]) }
					: { id, x, y, isDot: false, cornerRadius: null },
			);
			bounds.minX = Math.min(bounds.minX, x);
			bounds.minY = Math.min(bounds.minY, y);
			bounds.maxX = Math.max(bounds.maxX, x);
			bounds.maxY = Math.max(bounds.maxY, y);

			return id;
		};

		for (let i = 0; i < (isClosed ? total : total - 1); i++) {
			const next = (i + 1) % total;
			const [from, to] = [i * PER_POINT, next * PER_POINT];

			if (!reaches(spots, from, to)) {
				continue;
			}

			edges.push({
				id: idOf(),
				a: pointAt(i),
				b: pointAt(next),
				handleA: isStraight ? null : [kept(spots[from + 4]), kept(spots[from + 5])],
				handleB: isStraight ? null : [kept(spots[to + 2]), kept(spots[to + 3])],
				color: null,
				width: null,
				isHidden: false,
			});
		}
	}

	return { points, edges, bounds };
};
