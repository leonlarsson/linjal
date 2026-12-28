import { clamp, lerp, TAU, type TVec } from "#/lib/math";

import type { ILoop } from "../opArt/opArtFigures";

/**
 * The outlines Botanical draws its plants with: leaves of four builds, petals, and what's seen
 * inside them. Each is worked out along a rib that bends, as a few curves that are true at any
 * size, and comes out as closed outlines or open lines on the page.
 */

/** An open line on the page: where it goes, and its curves' handles. */
export type TLine = ILoop;

/** A place on an outline, with the handles of the curves that come in and go out there. */
interface ISpot {
	at: TVec;
	into?: TVec;
	out?: TVec;
}

const NONE: TVec = [0, 0];

const joinedUp = (spots: ISpot[], isClosed: boolean): ILoop => ({
	start: spots[0].at,
	pieces: (isClosed ? [...spots.slice(1), spots[0]] : spots.slice(1)).map((to, i) => {
		const from = spots[i];

		return {
			to: to.at,
			handles: from.out || to.into ? [from.out ?? NONE, to.into ?? NONE] : null,
		};
	}),
});

/** What runs up the middle of a leaf: a line that bends evenly all the way. */
export interface IRib {
	base: TVec;
	/** Which way it sets out, and how far it has turned at its end, in radians. */
	heading: number;
	bend: number;
	length: number;
}

const headingAt = ({ heading, bend }: IRib, t: number) => heading + bend * t;

export const ribAt = ({ base, heading, bend, length }: IRib, t: number): TVec => {
	// Straight and all but straight are one case, or a leaf would jump as it bends through it.
	const turn = bend * t;
	const chord = Math.abs(turn) < 1e-4 ? 1 : Math.sin(turn / 2) / (turn / 2);
	const way = heading + turn / 2;
	const reach = length * t * chord;

	return [base[0] + Math.cos(way) * reach, base[1] + Math.sin(way) * reach];
};

/** A place beside the rib: so far along, and so far to its right (left where it's below 0). */
const besideRib = (rib: IRib, t: number, off: number): TVec => {
	const [x, y] = ribAt(rib, t);
	const way = headingAt(rib, t);

	return [x - Math.sin(way) * off, y + Math.cos(way) * off];
};

/** How a leaf is cut, all of it in shares of its own length and width. */
export interface ILeafCut {
	form: "blade" | "lobed" | "palm" | "frond";
	/** Half its width at its widest, as a share of its length. */
	half: number;
	/** Where along it it's widest. */
	belly: number;
	/** From a round end at 0 to a drawn-out one at 1. */
	tip: number;
	/** Pairs of lobes or leaflets, or a palm's fingers. */
	parts: number;
	depth: number;
	sharpness: number;
	teeth: number;
}

/** How wide a leaf is along its length, as a share of its widest. */
export const widthsOf = (belly: number, tip: number) => {
	const end = lerp(0.42, 1.55, tip);
	const start = clamp((end * belly) / (1 - belly), 0.36, 3);
	const at = start / (start + end);
	const most = at ** start * (1 - at) ** end;

	return (t: number) => (t <= 0 || t >= 1 ? 0 : (t ** start * (1 - t) ** end) / most);
};

/** Places closer together towards both ends, where an outline turns the most. */
const eased = (u: number) => (1 - Math.cos(Math.PI * u)) / 2;

/** A smooth stretch of outline through `at(u)` from 0 to 1, in so many curves. */
const smoothRun = (at: (u: number) => TVec, count: number): ISpot[] =>
	Array.from({ length: count + 1 }, (_, i) => {
		const u = i / count;
		const step = 0.004;
		const [low, high] = [Math.max(u - step, 0), Math.min(u + step, 1)];
		const [a, b] = [at(low), at(high)];
		const by = 1 / ((high - low) * count * 3);
		const way: TVec = [(b[0] - a[0]) * by, (b[1] - a[1]) * by];

		return {
			at: at(u),
			...(i > 0 && { into: [-way[0], -way[1]] as TVec }),
			...(i < count && { out: way }),
		};
	});

/** Two runs that share their ends made one closed outline: out along the one, back along the other. */
const runsJoined = (out: ISpot[], back: ISpot[]): ILoop => {
	const turned = [...back].reverse().map(({ at, into, out: on }) => ({ at, into: on, out: into }));
	const last = out[out.length - 1];

	return joinedUp(
		[
			{ ...out[0], into: turned[turned.length - 1].into },
			...out.slice(1, -1),
			{ ...last, out: turned[0].out },
			...turned.slice(1, -1),
		],
		true,
	);
};

/** One edge of a leaf from its base to its tip, on the side `side` says, `wide` px at its widest. */
type TEdgeOf = (side: 1 | -1, wide: number) => ISpot[];

const bladeEdge = (rib: IRib, cut: ILeafCut, count: number): TEdgeOf => {
	const widths = widthsOf(cut.belly, cut.tip);

	return (side, wide) =>
		smoothRun((u) => {
			const t = eased(u);

			return besideRib(rib, t, side * wide * widths(t));
		}, count);
};

/** Where along a leaf each of its notches is, and the top of each lobe between them. */
const notchAt = (i: number, lobes: number) => lerp(0.04, 0.95, (i / lobes) ** 0.92);
const lobeTopAt = (i: number, lobes: number, sharp: number) =>
	Math.min(lerp(notchAt(i, lobes), notchAt(i + 1, lobes), lerp(0.62, 0.95, sharp)), 0.985);

/**
 * An edge cut into lobes that point forward, each from one notch to the next. Teeth are the
 * same thing, small, sharp and many.
 */
const lobedEdge = (
	rib: IRib,
	cut: ILeafCut,
	lobes: number,
	depth: number,
	sharp: number,
): TEdgeOf => {
	const widths = widthsOf(cut.belly, Math.min(cut.tip, 0.6));

	return (side, wide) => {
		const off = (t: number, share: number) =>
			besideRib(rib, t, side * wide * Math.max(widths(t), 0.02) * share);
		const spots: ISpot[] = [{ at: ribAt(rib, 0) }];

		for (let i = 0; i < lobes; i++) {
			const [a, b] = [notchAt(i, lobes), notchAt(i + 1, lobes)];
			const isLast = i === lobes - 1;
			// It leans forward, more the nearer the tip.
			const peak = lobeTopAt(i, lobes, sharp);
			const top = isLast ? ribAt(rib, 1) : off(peak, 1);
			const inner = off(b, 1 - depth);
			const way = headingAt(rib, peak) - side * lerp(0.1, 0.25, sharp);
			const span = (b - a) * rib.length;
			const outwards = headingAt(rib, a) + side * (Math.PI / 2) * lerp(0.75, 0.55, i / lobes);
			const before = spots[spots.length - 1];
			const reach = Math.hypot(top[0] - before.at[0], top[1] - before.at[1]);
			before.out = [Math.cos(outwards) * reach * 0.5, Math.sin(outwards) * reach * 0.5];
			const round = lerp(0.52, 0.08, sharp) * span;

			if (isLast) {
				const last = headingAt(rib, 1) - side * 0.5;
				spots.push({
					at: top,
					into: [-Math.cos(last) * reach * 0.3, -Math.sin(last) * reach * 0.3],
				});
				break;
			}

			const along: TVec = [Math.cos(way) * round, Math.sin(way) * round];
			const down = headingAt(rib, b) + side * (Math.PI / 2) * 0.72;
			const drop = Math.hypot(top[0] - inner[0], top[1] - inner[1]);
			spots.push(
				{ at: top, into: [-along[0], -along[1]], out: [along[0] * 0.75, along[1] * 0.75] },
				{ at: inner, into: [Math.cos(down) * drop * 0.45, Math.sin(down) * drop * 0.45] },
			);
		}

		return spots;
	};
};

/** What a leaf comes to: its outline, the half of it in shade, and its veins. */
export interface ILeafDrawn {
	bodies: ILoop[];
	halves: ILoop[];
	/** The rib as a thin wedge, from the stem to all but the tip. */
	ribs: ILoop[];
	veins: TLine[];
	/** Where an edge folds over and shows its back. */
	folds: ILoop[];
	/** The half nearer to us of a leaf seen edge on, over all of it. */
	near: ILoop[];
}

export const wedge = (rib: IRib, from: number, to: number, wide: number): ILoop => {
	const count = 2;
	const at = (side: number) => (u: number) => {
		const t = lerp(from, to, u);

		return besideRib(rib, t, (side * wide * (1 - u)) / 2);
	};

	return runsJoined(smoothRun(at(1), count), smoothRun(at(-1), count));
};

/** A line from one place to another, bowed towards a third. */
export const lineBetween = (from: TVec, bow: TVec, to: TVec): TLine => ({
	start: from,
	pieces: [
		{
			to,
			handles: [
				[((bow[0] - from[0]) * 2) / 3, ((bow[1] - from[1]) * 2) / 3],
				[((bow[0] - to[0]) * 2) / 3, ((bow[1] - to[1]) * 2) / 3],
			],
		},
	],
});

/** How a leaf lies: which way it's turned to the side, and how much of an edge folds over. */
export interface ILeafLie {
	/** From -1 to 1: seen from one side, that half is narrower. */
	turn: number;
	/** Which half is in shade. */
	shadeSide: 1 | -1;
	/** How much of an edge folds over, from 0. */
	fold: number;
	/** Seen edge on, its two halves folded up along the rib, both to the light's side. */
	isEdgeOn?: boolean;
	/** How many veins there are to a side; 0 for the rib alone, below 0 for not even that. */
	veins: number;
	/** How wide the rib is, in px. */
	ribWidth: number;
	/** What so long a leaf has room for, however large all of it is drawn. */
	roomIn: (length: number) => number;
}

/** How narrow half a leaf may be, as if at its usual size, and still show the veins in it. */
const VEINED_FROM = 15;

/** A leaf with a single surface, plain, toothed or cut into lobes. */
const bladeDrawn = (rib: IRib, cut: ILeafCut, lie: ILeafLie): ILeafDrawn => {
	const { shadeSide, turn, fold } = lie;
	const wide = rib.length * cut.half;
	const long = lie.roomIn(rib.length);
	const isLobed = cut.form === "lobed" && cut.parts > 0;
	const isPlain = !isLobed && cut.teeth <= 0.02;
	const edge = isLobed
		? lobedEdge(rib, cut, Math.max(Math.round(cut.parts), 2), cut.depth, cut.sharpness)
		: isPlain
			? bladeEdge(rib, cut, long > 46 ? 4 : long < 26 ? 2 : 3)
			: lobedEdge(rib, cut, Math.round(clamp(long / 11, 5, 11)), cut.teeth * 0.3, 0.85);
	const middle = smoothRun((u) => ribAt(rib, u), 2);
	const lit = shadeSide === 1 ? -1 : 1;
	// Half as wide as it is on one side, and nothing on the other, when it's seen edge on.
	const widthOn = (side: 1 | -1) =>
		lie.isEdgeOn ? (side === lit ? wide * 0.62 : 0) : wide * (1 - Math.max(side * turn, 0) * 0.72);
	const drawn: ILeafDrawn = {
		bodies: [],
		halves: [],
		ribs: [],
		veins: [],
		folds: [],
		near: [],
	};

	if (lie.isEdgeOn) {
		drawn.bodies.push(runsJoined(edge(lit, wide * 1.02), middle));
		drawn.near.push(runsJoined(edge(lit, widthOn(lit)), middle));
	} else {
		const [right, left] = [edge(1, widthOn(1)), edge(-1, widthOn(-1))];
		drawn.bodies.push(runsJoined(right, left));
		drawn.halves.push(runsJoined(middle, shadeSide === 1 ? right : left));

		if (fold > 0 && isPlain) {
			// The edge away from the shade lies over the leaf for a stretch, back to front.
			const widths = widthsOf(cut.belly, cut.tip);
			const [from, to] = [0.2, 0.93];
			const over = (u: number, share: number) => {
				const t = lerp(from, to, u);
				const swell = Math.sin(Math.PI * u) ** 0.9;

				return besideRib(rib, t, lit * widthOn(lit) * widths(t) * (1.02 - swell * share * fold));
			};
			drawn.folds.push(
				runsJoined(
					smoothRun((u) => over(u, 0), 3),
					smoothRun((u) => over(u, 0.72), 3),
				),
			);
		}
	}

	if (lie.veins > 0) {
		const widths = widthsOf(cut.belly, isLobed ? Math.min(cut.tip, 0.6) : cut.tip);
		// A lobed leaf's veins run out into its lobes, one to each.
		const lobes = Math.max(Math.round(cut.parts), 2);
		const count = isLobed ? lobes - 1 : lie.veins;

		for (const side of [1, -1] as const) {
			// A half that's slim or turned away has none: they'd stand out past its edge.
			if (lie.roomIn(widthOn(side)) < VEINED_FROM) {
				continue;
			}

			for (let i = 0; i < count; i++) {
				const t = isLobed
					? notchAt(i, lobes) + 0.02
					: lerp(0.12, 0.8, (i + (side === 1 ? 0.3 : 0)) / count);
				const to = isLobed
					? lobeTopAt(i, lobes, cut.sharpness) - 0.01
					: Math.min(t + lerp(0.2, 0.1, t), 0.96);
				const off = side * widthOn(side) * widths(to) * 0.74;

				if (lie.roomIn(Math.abs(off)) < 5) {
					continue;
				}

				drawn.veins.push(
					lineBetween(
						ribAt(rib, t),
						besideRib(rib, lerp(t, to, isLobed ? 0.3 : 0.42), off * 0.62),
						besideRib(rib, isLobed ? lerp(t, to, 0.82) : to, off),
					),
				);
			}
		}
	}

	if (lie.veins >= 0) {
		drawn.ribs.push(wedge(rib, 0, 0.9, lie.ribWidth));
	}

	return drawn;
};

/** A leaf of leaflets in pairs along a rib, with one at its end. */
const frondDrawn = (rib: IRib, cut: ILeafCut, lie: ILeafLie): ILeafDrawn => {
	const pairs = Math.max(Math.round(cut.parts), 2);
	const widths = widthsOf(clamp(cut.belly, 0.15, 0.6), 0.5);
	const wide = rib.length * cut.half;
	const step = (rib.length * 0.86) / pairs;
	const whole: ILeafDrawn = { bodies: [], halves: [], ribs: [], veins: [], folds: [], near: [] };
	const leaflet: ILeafCut = {
		...cut,
		form: "blade",
		belly: lerp(0.3, 0.6, 1 - cut.sharpness),
		tip: cut.sharpness,
		teeth: 0,
	};
	const add = (own: IRib, half: number, side: 1 | -1) => {
		const made = bladeDrawn(
			own,
			{ ...leaflet, half },
			{ ...lie, turn: 0, fold: 0, veins: -1, isEdgeOn: false },
		);
		whole.bodies.push(...made.bodies);

		if (lie.roomIn(own.length) > 26 && side === lie.shadeSide) {
			whole.halves.push(...made.bodies);
		}
	};
	// With only a few pairs they're all of a size, and stand clear of its foot.
	const few = clamp((8 - pairs) / 5, 0, 1);

	for (let i = 0; i < pairs; i++) {
		const t = lerp(lerp(0.1, 0.26, few), 0.94, i / pairs);

		for (const side of [1, -1] as const) {
			const length =
				wide *
				Math.max(widths(t), lerp(0.16, 0.72, few)) *
				(1 - Math.max(side * lie.turn, 0) * 0.5);
			const lean = lerp(1.15, 0.6, t);
			const heading = headingAt(rib, t) + side * lean;
			const own: IRib = { base: ribAt(rib, t), heading, bend: -side * 0.35, length };
			// As wide as leaves a gap to the next, however it leans.
			const room = (step * Math.sin(lean) * lerp(0.5, 0.92, 1 - cut.depth)) / 2;
			add(own, clamp(room / Math.max(length, 1), 0.05, 0.5), side);
		}
	}

	const last = Math.max(wide * 0.5, step * 1.1);
	add(
		{ base: ribAt(rib, 0.95), heading: headingAt(rib, 0.95), bend: rib.bend * 0.1, length: last },
		clamp(step / 2 / last, 0.1, 0.4),
		1,
	);
	whole.ribs.push(wedge(rib, 0, 0.98, lie.ribWidth));

	return whole;
};

/** A leaf whose fingers spread from where its stalk meets it. */
const palmDrawn = (rib: IRib, cut: ILeafCut, lie: ILeafLie): ILeafDrawn => {
	const fingers = Math.max(Math.round(cut.parts), 3) | 1;
	const spread = lerp(1.5, 2.5, clamp(cut.half * 1.6, 0, 1));
	const middle = ribAt(rib, 0.3);
	const reach = rib.length * 0.7;
	const heading = headingAt(rib, 0.3);
	const at = (angle: number, far: number, bow = 0): TVec => {
		const way = heading + angle + bow;
		const squash = 1 - Math.max(Math.sign(angle) * lie.turn, 0) * 0.5 * Math.abs(Math.sin(angle));

		return [middle[0] + Math.cos(way) * far * squash, middle[1] + Math.sin(way) * far * squash];
	};
	const step = (spread * 2) / (fingers - 1);
	const spots: ISpot[] = [{ at: ribAt(rib, 0.16) }];
	const veins: TLine[] = [];
	const halves: ISpot[] = [];
	const from = (a: TVec, b: TVec, by: number): TVec => [(a[0] - b[0]) * by, (a[1] - b[1]) * by];

	for (let i = 0; i < fingers; i++) {
		const angle = -spread + step * i;
		const far = reach * lerp(1, 0.5, (Math.abs(angle) / spread) ** 1.4);
		const top = at(angle, far);
		const belly = lerp(0.62, 0.45, cut.sharpness);
		const side = step * lerp(0.48, 0.4, cut.depth);
		const round = lerp(0.3, 0.02, cut.sharpness) * far * step;
		const across: TVec = [-Math.sin(heading + angle) * round, Math.cos(heading + angle) * round];
		const before = spots[spots.length - 1];
		before.out = from(at(angle - side, far * belly), before.at, 0.7);
		spots.push({
			at: top,
			into: [
				(at(angle - side * 0.7, far * 0.82)[0] - top[0]) * 0.5 - across[0],
				(at(angle - side * 0.7, far * 0.82)[1] - top[1]) * 0.5 - across[1],
			],
			out: [
				(at(angle + side * 0.7, far * 0.82)[0] - top[0]) * 0.5 + across[0],
				(at(angle + side * 0.7, far * 0.82)[1] - top[1]) * 0.5 + across[1],
			],
		});

		if (i < fingers - 1) {
			const next = reach * lerp(1, 0.5, (Math.abs(angle + step) / spread) ** 1.4);
			const inner = at(angle + step / 2, Math.min(far, next) * (1 - lerp(0.2, 0.82, cut.depth)));
			spots.push({ at: inner, into: from(at(angle + side, far * belly), inner, 0.7) });
		} else {
			spots[0].into = from(at(angle + side, far * belly), spots[0].at, 0.7);
		}

		if (i === (fingers - 1) / 2) {
			halves.push(...spots.slice(0, spots.findIndex((spot) => spot.at === top) + 1));
		}

		if (lie.veins >= 0 && lie.roomIn(far) > 14) {
			veins.push(lineBetween(ribAt(rib, 0.16), at(angle * 0.9, far * 0.42), at(angle, far * 0.8)));
		}
	}

	const start = halves[0];
	const end = halves[halves.length - 1];

	return {
		bodies: [joinedUp(spots, true)],
		halves: [
			joinedUp(
				[{ at: start.at, out: start.out }, ...halves.slice(1, -1), { at: end.at, into: end.into }],
				true,
			),
		],
		ribs: lie.veins >= 0 ? [wedge(rib, 0, 0.3, lie.ribWidth)] : [],
		veins,
		folds: [],
		near: [],
	};
};

export const leafDrawn = (rib: IRib, cut: ILeafCut, lie: ILeafLie): ILeafDrawn =>
	cut.form === "frond"
		? frondDrawn(rib, cut, lie)
		: cut.form === "palm"
			? palmDrawn(rib, cut, lie)
			: bladeDrawn(rib, cut, lie);

/** A stem's spots as a smooth open line. */
export const lineThrough = (spots: TVec[]): TLine => {
	const way = (i: number): TVec => {
		const [a, b] = [spots[Math.max(i - 1, 0)], spots[Math.min(i + 1, spots.length - 1)]];
		const by = (i === 0 || i === spots.length - 1 ? 1 : 0.5) / 3;

		return [(b[0] - a[0]) * by, (b[1] - a[1]) * by];
	};

	return {
		start: spots[0],
		pieces: spots.slice(1).map((to, i) => {
			const [out, into] = [way(i), way(i + 1)];

			return { to, handles: [out, [-into[0], -into[1]]] };
		}),
	};
};

export const straight = (from: TVec, to: TVec): TLine => ({
	start: from,
	pieces: [{ to, handles: null }],
});

/**
 * A tendril from its stem: out in an easy bow, then round faster and faster into a curl. Some fork,
 * with a smaller curl to the other side.
 */
export const tendrilSpots = (
	from: TVec,
	heading: number,
	side: 1 | -1,
	radius: number,
	turns: number,
	throws: number[],
): TVec[][] => {
	const curl = (at: TVec, way: number, to: 1 | -1, long: number, round: number): TVec[] => {
		const count = Math.ceil(7 + round * 8);
		const spots: TVec[] = [at];

		for (let i = 0; i < count; i++) {
			const t = (i + 0.5) / count;
			// It bows away first, as if to take a run at it.
			const on =
				way + to * (round * TAU * t ** 2.1 - 0.55 * Math.sin(Math.PI * Math.min(t * 1.7, 1)));
			const step = (long / count) * lerp(1.75, 0.3, t);
			const [x, y] = spots[i];
			spots.push([x + Math.cos(on) * step, y + Math.sin(on) * step]);
		}

		return spots;
	};
	const long = radius * lerp(3, 4.6, clamp(turns / 3, 0, 1));
	const main = curl(from, heading, side, long, turns);

	if (throws[2] > 0.4) {
		return [main];
	}

	const at = Math.round((main.length - 1) * 0.24);
	const way = Math.atan2(main[at][1] - main[at - 1][1], main[at][0] - main[at - 1][0]);

	return [main, curl(main[at], way, side === 1 ? -1 : 1, long * 0.52, turns * 0.8)];
};

/** A round outline, as a berry's, squashed along `way` where it's seen from the side. */
export const roundLoop = (at: TVec, radius: number, squash = 1, way = 0): ILoop => {
	const [cos, sin] = [Math.cos(way), Math.sin(way)];
	const put = (x: number, y: number): TVec => [
		x * squash * cos - y * sin,
		x * squash * sin + y * cos,
	];
	const k = 0.5522847498 * radius;
	const spots = (
		[
			[radius, 0, 0, k],
			[0, radius, -k, 0],
			[-radius, 0, 0, -k],
			[0, -radius, k, 0],
		] as const
	).map(([x, y, dx, dy]): ISpot => {
		const [px, py] = put(x, y);
		const out = put(dx, dy);

		return { at: [at[0] + px, at[1] + py], out, into: [-out[0], -out[1]] };
	});

	return joinedUp(spots, true);
};

/** How a ring's petals are cut. */
export interface IPetalCut {
	form: "round" | "pointed" | "notched" | "frilled" | "narrow";
	/** How much of the room between its neighbours each takes. */
	width: number;
}

/**
 * Where a flower is and how it's seen. It looks along `heading`, turned `view` away from us: 0 is
 * full face, a quarter turn is from the side, past that from behind. Its petals stand up from its
 * foot by `rise` and by `curl` more at their ends, `reach` px out, so a ring of them is a bowl.
 */
export interface IFacing {
	at: TVec;
	heading: number;
	view: number;
	rise: number;
	curl: number;
	reach: number;
}

export const facingAt = (
	{ at, heading, view, rise, curl, reach }: IFacing,
	angle: number,
	far: number,
): TVec => {
	const turn = (curl * far) / reach;
	const chord = Math.abs(turn) < 1e-4 ? 1 : Math.sin(turn / 2) / (turn / 2);
	const way = rise + turn / 2;
	const [out, up] = [Math.cos(way) * far * chord, Math.sin(way) * far * chord];
	const x = Math.cos(angle) * out * Math.cos(view) + up * Math.sin(view);
	const y = Math.sin(angle) * out;
	const [cos, sin] = [Math.cos(heading), Math.sin(heading)];

	return [at[0] + x * cos - y * sin, at[1] + x * sin + y * cos];
};

/** How squarely we see what stands at an angle of a flower, so far up it: its inside above 0. */
export const facesUs = ({ view, rise, curl }: IFacing, angle: number, t = 0.5) => {
	const up = rise + curl * t;

	return Math.cos(up) * Math.cos(view) + Math.sin(up) * Math.cos(angle) * Math.sin(view);
};

/** How far out a petal reaches across its end, from -1 at one side to 1 at the other. */
const PETAL_ENDS: Record<IPetalCut["form"], (v: number) => number> = {
	round: (v) => 1 - 0.3 * Math.abs(v) ** 2.6,
	pointed: (v) => 1 - 0.46 * Math.abs(v) ** 1.15,
	notched: (v) => 1 - 0.24 * Math.abs(v) ** 3 - 0.17 * Math.exp(-((v / 0.26) ** 2)),
	frilled: (v) => 0.97 - 0.2 * Math.abs(v) ** 2.4 + 0.03 * Math.cos(v * 8.2),
	narrow: (v) => 1 - 0.13 * v * v,
};

/**
 * One petal from its foot out to its end, `half` of a turn to either side of `angle`: its sides
 * swell out from the foot, and never past the room it has.
 */
export const petalLoop = (
	facing: IFacing,
	angle: number,
	half: number,
	foot: number,
	reach: number,
	form: IPetalCut["form"],
): ILoop => {
	const end = PETAL_ENDS[form];
	// Out along one side, over the end and back along the other, as one smooth way round.
	const side = (u: number, sign: number): TVec => {
		const far = lerp(foot, reach * end(1) * 0.98, u);
		const swell = form === "narrow" ? u ** 0.35 : Math.sin((Math.PI / 2) * u) ** 0.62;

		return facingAt(facing, angle + sign * half * swell * lerp(0.92, 1, u), Math.max(far, foot));
	};
	const over = (u: number): TVec => {
		const v = lerp(-1, 1, u);
		// Rounded over at the corners, where the sides come in.
		const round = form === "narrow" || form === "round" ? 0.02 : 0;

		return facingAt(facing, angle + half * v * (1 - round * v * v), reach * end(v));
	};
	const count = form === "frilled" ? 6 : form === "notched" ? 4 : form === "pointed" ? 2 : 3;
	const up = smoothRun((u) => side(u, -1), 2);
	const top = form === "pointed" ? pointedTop(over) : smoothRun(over, count);
	const down = smoothRun((u) => side(1 - u, 1), 2);
	const softened = (a: ISpot, b: ISpot): ISpot => {
		if (form === "pointed") {
			return { at: b.at, into: a.into, out: b.out };
		}

		// One way on through the corner, between the side's and the end's.
		const [into, out] = [a.into ?? NONE, b.out ?? NONE];
		const [inLength, outLength] = [Math.hypot(...into) || 1, Math.hypot(...out) || 1];
		const way: TVec = [
			out[0] / outLength - into[0] / inLength,
			out[1] / outLength - into[1] / inLength,
		];
		const long = Math.hypot(...way) || 1;

		return {
			at: b.at,
			into: [(-way[0] / long) * inLength, (-way[1] / long) * inLength],
			out: [(way[0] / long) * outLength, (way[1] / long) * outLength],
		};
	};
	const before = softened(up[up.length - 1], top[0]);
	const lastTop = top[top.length - 1];
	const after: ISpot =
		form === "pointed"
			? { at: lastTop.at, into: lastTop.into, out: down[0].out }
			: softened({ at: lastTop.at, into: lastTop.into }, { at: lastTop.at, out: down[0].out });

	return joinedUp([...up.slice(0, -1), before, ...top.slice(1, -1), after, ...down.slice(1)], true);
};

/** The end of a pointed petal: a corner in the middle, not a curve over it. */
const pointedTop = (over: (u: number) => TVec): ISpot[] => {
	const left = smoothRun((u) => over(u / 2), 1);
	const right = smoothRun((u) => over(0.5 + u / 2), 1);

	return [left[0], { at: left[1].at, into: left[1].into, out: right[0].out }, right[1]];
};

/** How many of a ring's petals there's room for a full turn to: half the room of one. */
export const petalRoom = (count: number) => TAU / count / 2;
