import { clamp, lerp, TAU } from "#/lib/math";

import {
	cutField,
	cutTo,
	FLICK_LENGTH,
	HAIR,
	type IField,
	type IHatch,
	isCrowdedOut,
	newCut,
	SURELY,
	slopesOf,
	smooth,
	startCut,
	type THides,
	type TOnCut,
	wholeAt,
	widthAt,
} from "./patternEngravingLines";

/**
 * The solid things in an engraving. Each is a run of balls: one for a ball, many close together
 * for whatever is a tube along a line (a ring, a shell, a knot). From them alone come its outline,
 * what it hides, the shadow it throws and which of its own turns lie in front, all of it exact.
 */

export type TPlace3 = [number, number, number];

/** How dark a place on a surface is, from 0 to 1, by where it is and which way it faces. */
export type TDarkAt = (
	x: number,
	y: number,
	z: number,
	nx: number,
	ny: number,
	nz: number,
	/** How shut in it is by the form itself, from 0 to 1, where it says. */
	shut?: number,
	/** Where to keep how open the place is, which no light changes: a row, and its place in that. */
	opens?: Float64Array | null,
	at?: number,
) => number;

/** The line a tube runs along, at a share of its length: its middle there and how thick it is. */
type TCourse = (share: number) => {
	at: TPlace3;
	radius: number;
	/** How much nearer than it lies it counts as, in px, for what's drawn over what. */
	over?: number;
	/** A way off that line which goes with the thing as it turns, for its lines to be told from. */
	out: TPlace3;
};

interface ITube {
	/** Into how many stretches its course is parted. */
	count: number;
	/** The angle its lines have before a hatch turns them (radians). */
	turn?: number;
	isClosed?: boolean;
	/** Whether its far end is cut off flat, and seen into. */
	isOpen?: boolean;
	/** How many times over its course is the same, as a knot of three lobes is three times. */
	repeats?: number;
	/** Whether its course run the other way is the same too, as a ring's is. */
	isMirrored?: boolean;
}

/** Lines are kept to whole lots of so many along a tube and round it, to meet others that thin alike. */
const KEPT = 16;
const KEPT_ROUND = 8;

export interface IForm {
	/** Its balls, four numbers each: where the middle is and the radius. */
	balls: Float64Array;
	/** The angle its lines have on it before a hatch turns them (radians). */
	turn: number;
	/** The box round it on the page. */
	reach: { minX: number; minY: number; maxX: number; maxY: number };
	/** Where an open tube is cut off flat: the middle of the cut, which way it faces, its radius. */
	mouth: { at: TPlace3; facing: TPlace3; radius: number } | null;
	/** The balls its shadow is thrown by: fewer, since a shadow's edge is soft. */
	shades: Float64Array;
	/** Whether it never shines, as cloud doesn't. */
	isMatte?: boolean;
	/** Its outline, wherever it turns out of sight, as places with how each faces. */
	edges: () => {
		places: TPlace3[];
		facings: TPlace3[];
		/** How much of its width it has at each, if not all of it. */
		swells?: number[];
	}[];
	/** How far a place is outside it, where its balls alone don't say. */
	isOutside?: (x: number, y: number) => number;
	/** The lines of a hatch round it, at an angle to the way it's turned (radians). */
	cut: (hatch: IHatch, angle: number, darkAt: TDarkAt, onCut: TOnCut) => void;
}

const cross = (a: TPlace3, b: TPlace3): TPlace3 => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];
const unit = (a: TPlace3): TPlace3 => {
	const long = Math.hypot(a[0], a[1], a[2]) || 1;

	return [a[0] / long, a[1] / long, a[2] / long];
};

const reachOf = (balls: Float64Array) => {
	const reach = {
		minX: Number.POSITIVE_INFINITY,
		minY: Number.POSITIVE_INFINITY,
		maxX: Number.NEGATIVE_INFINITY,
		maxY: Number.NEGATIVE_INFINITY,
	};

	for (let i = 0; i < balls.length; i += 4) {
		const [x, y, r] = [balls[i], balls[i + 1], balls[i + 3]];
		reach.minX = Math.min(reach.minX, x - r);
		reach.minY = Math.min(reach.minY, y - r);
		reach.maxX = Math.max(reach.maxX, x + r);
		reach.maxY = Math.max(reach.maxY, y + r);
	}

	return reach;
};

/** How finely a line is walked, in px. */
const STEP = 6;

/** The line of a form that's being cut, one after another. */
const cut = newCut();

/** How far apart the places are at which a form's darkness is asked for, in thicknesses. */
const SHADE_STEP = 0.13;

/**
 * Something that changes softly over a surface, asked for at the corners of a grid only where it's
 * needed and evened out between them. Kept by who's asked, so every hatch of a form shares it.
 */
const evenedOver = (
	[low, high]: [number, number],
	[left, right]: [number, number],
	ask: (darkAt: TDarkAt, a: number, b: number, opens: Float64Array, at: number) => number,
	/** Into so many alike the first way is parted, each asked for at the same places. */
	repeats = 1,
) => {
	const wide = Math.max(Math.ceil((high - low) / SHADE_STEP / repeats), 2) * repeats;
	const tall = Math.max(Math.ceil((right - left) / SHADE_STEP), 2);
	const [da, db] = [(high - low) / wide, (right - left) / tall];
	const kept = new WeakMap<TDarkAt, Float32Array>();
	const opens = new Float64Array((wide + 1) * (tall + 1)).fill(-1);

	return (darkAt: TDarkAt) => {
		const known = kept.get(darkAt) ?? new Float32Array((wide + 1) * (tall + 1)).fill(-1);
		kept.set(darkAt, known);
		const cornerAt = (i: number, j: number) => {
			const k = j * (wide + 1) + i;

			if (known[k] < 0) {
				known[k] = ask(darkAt, low + i * da, left + j * db, opens, k);
			}

			return known[k];
		};

		return (a: number, b: number) => {
			const ga = clamp((a - low) / da, 0, wide);
			const gb = clamp((b - left) / db, 0, tall);
			const i = Math.min(Math.floor(ga), wide - 1);
			const j = Math.min(Math.floor(gb), tall - 1);
			const ta = ga - i;
			const tb = gb - j;
			const top = cornerAt(i, j) * (1 - ta) + cornerAt(i + 1, j) * ta;

			return top * (1 - tb) + (cornerAt(i, j + 1) * (1 - ta) + cornerAt(i + 1, j + 1) * ta) * tb;
		};
	};
};

/** A ball, its lines the circles that level cuts through it leave. */
export const ballForm = (
	[x, y, z]: TPlace3,
	radius: number,
	{ turn, tilt }: { turn: number; tilt: number },
): IForm => {
	// By how far from facing the viewer, each way.
	const shadedBy = evenedOver([-1.7, 1.7], [-1.7, 1.7], (darkAt, a, b, opens, corner) => {
		const off = Math.hypot(a, b);
		const out = off > 0 ? Math.sin(off) / off : 1;
		const n: TPlace3 = [a * out, b * out, Math.cos(off)];
		const [px, py, pz] = [x + n[0] * radius, y + n[1] * radius, z + n[2] * radius];

		return darkAt(px, py, pz, n[0], n[1], n[2], 0, opens, corner);
	});

	return {
		balls: Float64Array.of(x, y, z, radius),
		turn,
		reach: { minX: x - radius, minY: y - radius, maxX: x + radius, maxY: y + radius },
		mouth: null,
		shades: Float64Array.of(x, y, z, radius),
		edges: () => {
			const count = Math.max(Math.ceil((TAU * radius) / STEP), 24);
			const facings = Array.from(
				{ length: count + 1 },
				(_, i): TPlace3 => [Math.cos((TAU * i) / count), Math.sin((TAU * i) / count), 0],
			);

			return [
				{
					facings,
					places: facings.map(([nx, ny]): TPlace3 => [x + nx * radius, y + ny * radius, z]),
				},
			];
		},
		cut: (hatch, angle, darkAt, onCut) => {
			// The axis the lines go round: square to them on the page, its top leant towards the viewer.
			const axis: TPlace3 = [
				-Math.sin(angle) * Math.cos(tilt),
				Math.cos(angle) * Math.cos(tilt),
				Math.sin(tilt),
			];
			const side: TPlace3 = [Math.cos(angle), Math.sin(angle), 0];
			const front = cross(side, axis);
			const facing = front[2] < -HAIR ? -1 : 1;
			const darkBy = shadedBy(darkAt);
			const half = Math.max(Math.ceil((Math.PI * radius) / 2 / hatch.spacing), 3);
			const apart = Math.PI / 2 / half;

			for (let line = -half + 1; line < half; line++) {
				const up = line * apart;
				const sin = Math.sin(up);
				const cos = Math.cos(up);
				const steps = Math.max(Math.ceil((TAU * radius * cos) / STEP), 12);
				startCut(cut, line);

				// Started at the back, so the line isn't broken where it's seen.
				for (let i = 0; i <= steps; i++) {
					const turn = (TAU * i) / steps;
					const c = -Math.cos(turn);
					const s = Math.sin(turn);
					// A way out of the ball in the line's own plane, and which way it faces there.
					const ox = side[0] * s + front[0] * c * facing;
					const oy = side[1] * s + front[1] * c * facing;
					const oz = side[2] * s + front[2] * c * facing;
					const nx = axis[0] * sin + ox * cos;
					const ny = axis[1] * sin + oy * cos;
					const nz = axis[2] * sin + oz * cos;
					const px = x + nx * radius;
					const py = y + ny * radius;
					const pz = z + nz * radius;
					const along = turn * radius * cos;

					if (nz < -0.05) {
						cutTo(cut, px, py, 0, pz, along);
						continue;
					}

					// How the line runs on the page, and how the next one lies from it.
					const alongX = side[0] * c * -1 - front[0] * s * -facing;
					const alongY = side[1] * c * -1 - front[1] * s * -facing;
					const overX = axis[0] * cos - ox * sin;
					const overY = axis[1] * cos - oy * sin;
					const long = Math.hypot(alongX, alongY) || 1e-6;
					const between = (Math.abs(alongX * overY - alongY * overX) / long) * apart * radius;

					if (isCrowdedOut(hatch.spacing, line, between)) {
						cutTo(cut, px, py, 0, pz, along);
						continue;
					}

					const level = Math.hypot(nx, ny);
					const off = level > 1e-6 ? Math.acos(clamp(nz, -1, 1)) / level : 1;
					const dark = darkBy(nx * off, ny * off);
					const width = widthAt(hatch, line, between, dark);
					cutTo(cut, px, py, width, pz, along, wholeAt(hatch, dark));
				}

				onCut(cut);
			}
		},
	};
};

type TMouth = NonNullable<IForm["mouth"]>;

/** Two ways along a flat cut, square to each other. */
const acrossOf = ({ facing }: TMouth): [TPlace3, TPlace3] => {
	const aside = unit([facing[1], -facing[0], 1e-9]);

	return [aside, cross(aside, facing)];
};

const lipOf = (mouth: TMouth) => {
	const { at, radius } = mouth;
	const [a, b] = acrossOf(mouth);
	const count = Math.max(Math.ceil((TAU * radius) / STEP), 24);
	const facings = Array.from({ length: count + 1 }, (_, i): TPlace3 => {
		const [c, s] = [Math.cos((TAU * i) / count), Math.sin((TAU * i) / count)];

		return [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s];
	});

	return {
		facings,
		places: facings.map(
			([x, y, z]): TPlace3 => [at[0] + x * radius, at[1] + y * radius, at[2] + z * radius + 1],
		),
	};
};

/** The inside of an open end: rings that draw together into the dark. */
const cutMouth = (mouth: TMouth, hatch: IHatch, darkAt: TDarkAt, onCut: TOnCut) => {
	const { at, facing, radius } = mouth;
	const [a, b] = acrossOf(mouth);
	const count = Math.max(Math.ceil((radius * 0.9) / hatch.spacing), 3);
	const steps = Math.max(Math.ceil((TAU * radius) / STEP), 24);

	for (let line = 0; line < count; line++) {
		const deep = line / count;
		startCut(cut, line);
		const own = radius * (1 - deep * 0.94);

		for (let i = 0; i <= steps; i++) {
			const turn = (TAU * i) / steps;
			const [c, s] = [Math.cos(turn), Math.sin(turn)];
			const n: TPlace3 = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s];
			const [x, y] = [
				at[0] + n[0] * own - facing[0] * deep * radius * 0.5,
				at[1] + n[1] * own - facing[1] * deep * radius * 0.5,
			];
			// On the cut, as far as what's in front of it goes.
			const z = at[2] - ((x - at[0]) * facing[0] + (y - at[1]) * facing[1]) / facing[2];
			const wall = darkAt(x, y, z, -n[0], -n[1], -n[2]);
			const dark = clamp(wall * 0.55 + 0.25 + deep * 0.6, 0, 1);
			const between = (radius / count) * Math.hypot(n[0], n[1]);
			const width = widthAt(hatch, line, between, dark);
			cutTo(cut, x, y, width, z, turn * own, wholeAt(hatch, dark));
		}

		onCut(cut);
	}
};

/** How far to each side of where it faces the viewer a tube's lines are walked, in radians. */
const SEEN = 2;

/** The largest number that goes into both, or the other where one's 0. */
const sharedBy = (a: number, b: number): number => (b === 0 ? a : sharedBy(b, a % b));

const wrapped = (value: number, around: number) => {
	if (value > -around && value < around) {
		// What the rest does here, without a remainder, which takes its time.
		const on = value + around;

		if (on < 2 * around) {
			return on < around ? on : on - around;
		}
	}

	return ((value % around) + around) % around;
};

/**
 * How little a tube is still turned to the viewer where its lines end, thinned, at its outline: a
 * shell's sooner, since its turns lie against each other.
 */
const TURNED_AWAY = 0.07;
const TURNED_AWAY_ON_SHELL = 0.12;

/**
 * A tube along a course, its lines going round it, along it or winding round it at an angle. They
 * keep to their places on it however it's turned: each is told by how far along the tube it is and
 * how far round from where the thing itself says a turn begins (`out`).
 */
export const tubeForm = (
	course: TCourse,
	{ count, turn = 0, isClosed = false, isOpen = false, repeats = 1, isMirrored = false }: ITube,
): IForm => {
	const all = count + 1;
	const at = new Float64Array(all * 3);
	const radii = new Float64Array(all);
	/** Which way it runs, how fast it thickens, and how far along it is in its own thickness. */
	const ways = new Float64Array(all * 3);
	const growths = new Float64Array(all);
	const alongs = new Float64Array(all);
	/** What a way off its middle line is made of: so much of these by its cosine, its sine, always. */
	const cosines = new Float64Array(all * 3);
	const sines = new Float64Array(all * 3);
	const always = new Float64Array(all * 3);
	/** How far round it faces the viewer, never more than half a turn from the place before. */
	const faces = new Float64Array(all);
	const overs = new Float64Array(all);
	const facings: (number | null)[] = [];
	const outs: TPlace3[] = [];

	for (let i = 0; i < all; i++) {
		const one = course(i / count);
		at.set(one.at, i * 3);
		radii[i] = one.radius;
		overs[i] = one.over ?? 0;
		outs.push(one.out);
	}

	for (let i = 0; i < all; i++) {
		const before = isClosed && i === 0 ? count - 1 : Math.max(i - 1, 0);
		const next = isClosed && i === count ? 1 : Math.min(i + 1, count);
		const step: TPlace3 = [0, 1, 2].map((k) => at[next * 3 + k] - at[before * 3 + k]) as TPlace3;
		const way = unit(step);
		const growth = clamp((radii[next] - radii[before]) / (Math.hypot(...step) || 1e-9), -0.9, 0.9);
		const out = Math.sqrt(1 - growth * growth);
		const own = outs[i];
		const level = own[0] * way[0] + own[1] * way[1] + own[2] * way[2];
		const c = unit([own[0] - way[0] * level, own[1] - way[1] * level, own[2] - way[2] * level]);
		const s = cross(way, c);
		growths[i] = growth;

		for (let k = 0; k < 3; k++) {
			ways[i * 3 + k] = way[k];
			cosines[i * 3 + k] = c[k] * out;
			sines[i * 3 + k] = s[k] * out;
			always[i * 3 + k] = -way[k] * growth;
		}

		facings.push(Math.hypot(s[2], c[2]) > HAIR ? Math.atan2(s[2], c[2]) : null);

		if (i > 0) {
			const run = Math.hypot(
				at[i * 3] - at[i * 3 - 3],
				at[i * 3 + 1] - at[i * 3 - 2],
				at[i * 3 + 2] - at[i * 3 - 1],
			);
			alongs[i] = alongs[i - 1] + (run * 2) / (radii[i - 1] + radii[i]);
		}
	}

	// Where it runs straight at the viewer it faces them no way at all: there it's as beside it.
	let faced = facings.find((facing) => facing !== null) ?? 0;
	faced = wrapped(faced + HAIR, TAU) - HAIR;

	for (let i = 0; i < all; i++) {
		// Half a turn on is as far one way as the other: always the same one.
		faced += wrapped((facings[i] ?? faced) - faced + Math.PI + HAIR, TAU) - Math.PI - HAIR;
		faces[i] = faced;
	}

	const balls = new Float64Array(all * 4);

	for (let i = 0; i < all; i++) {
		balls.set([at[i * 3], at[i * 3 + 1], at[i * 3 + 2] + overs[i], radii[i]], i * 4);
	}

	const whole = alongs[count];
	let known = 0;
	/**
	 * Which stretch of the course a place along it is in: most often the one asked for last. One
	 * right where two meet is in the second, since the tube runs a little otherwise in each.
	 */
	const stretchAt = (place: number) => {
		const along = place + HAIR;

		if (alongs[known] <= along && along < alongs[known + 1]) {
			return known;
		}

		let [low, high] = [0, count - 1];

		while (low < high) {
			const middle = (low + high + 1) >> 1;

			if (alongs[middle] <= along) {
				low = middle;
			} else {
				high = middle - 1;
			}
		}

		known = low;

		return low;
	};
	const overAt = (along: number) => {
		const i = stretchAt(clamp(along, 0, whole));
		const t = (along - alongs[i]) / (alongs[i + 1] - alongs[i] || 1);

		return overs[i] + (overs[i + 1] - overs[i]) * t;
	};
	/** Where on it a place is: which stretch, how far over that, and how far round. */
	let there = { stretch: 0, share: 0, cos: 1, sin: 0 };
	/** How much it's turned to the viewer at a place: `surfaceAt()`'s sixth number alone. */
	const facingAt = (along: number, around: number) => {
		const i = stretchAt(clamp(along, 0, whole));
		const t = (along - alongs[i]) / (alongs[i + 1] - alongs[i] || 1);
		const cos = Math.cos(around);
		const sin = Math.sin(around);
		there.stretch = i;
		there.share = t;
		there.cos = cos;
		there.sin = sin;
		const a = i * 3 + 2;
		const c = cosines[a] + (cosines[a + 3] - cosines[a]) * t;
		const s = sines[a] + (sines[a + 3] - sines[a]) * t;

		return c * cos + s * sin + always[a] + (always[a + 3] - always[a]) * t;
	};
	/**
	 * A place on it, which way it faces, and how it moves over the page for a step along the tube
	 * and for one round it: three numbers, three, two and two. Says how thick the tube is there.
	 */
	const surfaceAt = (along: number, around: number, into: Float64Array) => {
		facingAt(along, around);

		return surfaceThere(into);
	};
	/** `surfaceAt()` for the place `facingAt()` was last asked about. */
	const surfaceThere = (into: Float64Array) => {
		const { stretch: i, share: t, cos, sin } = there;
		const long = alongs[i + 1] - alongs[i] || 1;
		const thicker = radii[i + 1] - radii[i];
		const radius = radii[i] + thicker * t;

		for (let k = 0; k < 3; k++) {
			const a = i * 3 + k;
			const byCos = cosines[a + 3] - cosines[a];
			const bySin = sines[a + 3] - sines[a];
			const c = cosines[a] + byCos * t;
			const s = sines[a] + bySin * t;
			const own = c * cos + s * sin + always[a] + (always[a + 3] - always[a]) * t;
			const step = at[a + 3] - at[a];
			into[k] = at[a] + step * t + own * radius;
			into[3 + k] = own;

			if (k < 2) {
				const turned = byCos * cos + bySin * sin + always[a + 3] - always[a];
				into[6 + k] = (step + turned * radius + own * thicker) / long;
				into[8 + k] = (s * cos - c * sin) * radius;
			}
		}

		return radius;
	};
	const place = new Float64Array(10);
	const shadedBy = evenedOver(
		[0, whole],
		[0, TAU],
		(darkAt, along, around, opens, corner) => {
			// Asked in the middle of cutting a line, which goes on from where it was.
			const before = there;
			there = { ...before };
			surfaceAt(along, around, place);
			there = before;
			const p = place;

			return darkAt(p[0], p[1], p[2], p[3], p[4], p[5], 0, opens, corner);
		},
		repeats,
	);
	const end = count * 3;
	const mouth: IForm["mouth"] = isOpen
		? {
				at: [at[end], at[end + 1], at[end + 2]],
				facing: [ways[end], ways[end + 1], ways[end + 2]],
				radius: radii[count] * Math.sqrt(1 - growths[count] * growths[count]),
			}
		: null;
	// Spread evenly, so each repeat of it throws the same shadow.
	const thrown: number[] = [];
	const shades = Math.ceil(whole / 0.6 / repeats) * repeats;

	for (let i = 0; i < shades + (isClosed ? 0 : 1); i++) {
		const along = (whole * i) / shades;
		const k = stretchAt(along);
		const t = (along - alongs[k]) / (alongs[k + 1] - alongs[k] || 1);

		for (let j = k * 3; j < k * 3 + 3; j++) {
			thrown.push(at[j] * (1 - t) + at[j + 3] * t);
		}

		thrown.push(radii[k] * (1 - t) + radii[k + 1] * t);
	}

	return {
		balls,
		turn,
		reach: reachOf(balls),
		mouth,
		shades: Float64Array.from(thrown),
		edges: () => [
			...(mouth ? [lipOf(mouth)] : []),
			...[-1, 1].map((side) => {
				const found: { places: TPlace3[]; facings: TPlace3[] } = { places: [], facings: [] };
				const steps = count * 2;

				// Where it closes it goes on a little, over its own beginning.
				for (let i = 0; i <= steps + (isClosed ? 1 : 0); i++) {
					const along = (whole * (i > steps ? i - steps : i)) / steps;
					const k = stretchAt(along);
					const t = (along - alongs[k]) / (alongs[k + 1] - alongs[k] || 1);
					const deepAt = (of: Float64Array) => of[k * 3 + 2] * (1 - t) + of[k * 3 + 5] * t;
					const [c, s] = [deepAt(cosines), deepAt(sines)];

					if (Math.hypot(c, s) < HAIR) {
						// Straight at the viewer it has no side: the line goes on past there.
						continue;
					}

					// Where it faces neither way: a little off its side where it thickens.
					const off = Math.acos(clamp(-deepAt(always) / Math.hypot(c, s), -1, 1));
					surfaceAt(along, Math.atan2(s, c) + side * off, place);
					found.places.push([place[0], place[1], place[2] + overAt(along)]);
					found.facings.push([place[3], place[4], place[5]]);
				}

				return found;
			}),
		],
		cut: (hatch, angle, darkAt, onCut) => {
			const darkBy = shadedBy(darkAt);
			let thickest = 0;

			for (const radius of radii) {
				thickest = Math.max(thickest, radius);
			}

			// Along `along * cos + around * sin`, in thicknesses: so an angle on it is one on the page.
			// Both are taken to whole numbers of lines, so where it closes a line meets its own like.
			let apart = hatch.spacing / thickest;
			let cos = Math.cos(angle);
			let sin = Math.sin(angle);
			const isRound = Math.abs(cos) > 0.35;
			const kept = KEPT * repeats;
			let lines = 0;

			if (isClosed && isRound) {
				lines = Math.max(Math.round((whole * Math.abs(cos)) / apart / kept), 1) * kept;
				apart = (whole * Math.abs(cos)) / lines;
			} else if (isClosed) {
				lines = Math.round((whole * Math.abs(cos)) / apart / kept) * kept;
				cos = (Math.sign(cos) * lines * apart) / whole;
			}

			const across = Math.round((TAU * sin) / apart / KEPT_ROUND) * KEPT_ROUND;
			sin = (across * apart) / TAU;
			const norm = cos * cos + sin * sin || 1;
			// What lines are told by comes back after so many, whichever way round it they're met: so
			// nothing changes as it turns, and it looks as it did where it comes to lie as it did.
			const names = sharedBy(lines / repeats, Math.abs(across));
			const isBack = (line: number) => isMirrored && wrapped(line, names) > names / 2;
			const nameOf = (line: number) => {
				const own = names > 0 ? wrapped(line, names) : line;

				return isBack(line) ? names - own : own;
			};
			const ends = isClosed ? TURNED_AWAY : TURNED_AWAY_ON_SHELL;
			const on = new Float64Array(10);
			/** Cuts the line where `facingAt()` was last asked about, `dark` there, or lifts it (-1). */
			const put = (line: number, run: number, dark: number) => {
				const radius = surfaceThere(on);
				const facing = on[5];
				const { stretch, share } = there;
				const over = overs[stretch] + (overs[stretch + 1] - overs[stretch]) * share;
				// Where it falls away steeply, a line a hair off its course isn't under what it's on.
				const steep = hatch.spacing * 0.3 * Math.sqrt(Math.max(1 - facing * facing, 0));
				const lift = Math.min(steep / Math.max(facing, 0.02), radius * (isClosed ? 0.35 : 0.2));
				const depth = on[2] + over + lift;

				if (dark >= 0) {
					const aheadX = on[6];
					const aheadY = on[7];
					const roundX = on[8];
					const roundY = on[9];
					const tx = roundX * cos - aheadX * sin;
					const ty = roundY * cos - aheadY * sin;
					const ox = aheadX * cos + roundX * sin;
					const oy = aheadY * cos + roundY * sin;
					const between =
						((Math.abs(tx * oy - ty * ox) / (Math.sqrt(tx * tx + ty * ty) || 1e-9)) * apart) / norm;

					if (!isCrowdedOut(hatch.spacing, line, between)) {
						// Where it's hardly thicker than its lines are apart, they'd be crumbs.
						const room = smooth((radius / hatch.spacing - 0.5) / 0.6);
						const rounded = (0.3 + 0.7 * smooth((facing - ends) / 0.2)) * room;
						const width = widthAt(hatch, line, between, dark) * rounded;
						cutTo(cut, on[0], on[1], width, depth, run, wholeAt(hatch, dark));

						return width > HAIR;
					}
				}

				cutTo(cut, on[0], on[1], 0, depth, run);

				return false;
			};
			// Of a stretch where a line's lifted only the ends say anything, so the others are only
			// remembered until the next is known: more than half of all places are lifted.
			let isDown = false;
			let hasLifted = false;
			const lifted = new Float64Array(4);
			const add = (line: number, along: number, around: number, run: number) => {
				const isAway = facingAt(along, around) < ends;
				const dark = isAway ? -1 : darkBy(along, wrapped(around, TAU));

				if (!isDown && dark <= hatch.startsAt) {
					hasLifted = true;
					lifted[0] = along;
					lifted[1] = around;
					lifted[2] = run;
					lifted[3] = dark;

					return;
				}

				if (hasLifted) {
					hasLifted = false;
					facingAt(lifted[0], lifted[1]);
					put(line, lifted[2], lifted[3]);
					facingAt(along, around);
				}

				isDown = put(line, run, dark);
			};
			const start = (line: number, flicksRound?: number) => {
				startCut(cut, line, flicksRound);
				isDown = false;
				hasLifted = false;
			};

			if (isRound) {
				// Each line is walked round from every place where it comes to face the viewer.
				const met = new Map<number, number[]>();
				// A hair on, so a line right where it closes is met once, however that's rounded.
				const levelAt = (i: number) => (alongs[i] * cos + faces[i] * sin) / apart + HAIR;

				for (let i = 0; i < count; i++) {
					const [from, to] = [levelAt(i), levelAt(i + 1)];
					const [low, high] = [Math.min(from, to), Math.max(from, to)];

					for (let line = Math.ceil(low); line < high; line++) {
						const t = (line - from) / (to - from);
						const facing = faces[i] + (faces[i + 1] - faces[i]) * t;
						const others = met.get(line) ?? [];

						if (others.some((other) => Math.abs(other - facing) < SEEN)) {
							continue;
						}

						met.set(line, [...others, facing]);
						const radius = radii[i] + (radii[i + 1] - radii[i]) * t;
						const steps = Math.max(Math.ceil((SEEN * 2 * radius) / STEP), 8);
						const name = nameOf(line);
						// Its flicks come out whole round it, so they stay where they are as it turns.
						const flick = FLICK_LENGTH * hatch.spacing;
						const flicksRound = Math.max(Math.round((TAU * radius) / flick), 1);
						start(name, flicksRound);
						const away = ((isBack(line) ? -flick : flick) * flicksRound) / TAU;

						for (let step = 0; step <= steps; step++) {
							const around = facing + SEEN * ((2 * step) / steps - 1);
							const along = (line * apart - around * sin) / cos;

							if (isClosed || (along >= 0 && along <= whole)) {
								// Right where it closes is where it begins, not where it ends.
								const onTube = isClosed ? wrapped(along + HAIR, whole) - HAIR : along;
								add(line, onTube, around, around * away);
							}
						}

						onCut(cut);
					}
				}
			} else {
				for (let line = 0; line < Math.abs(across); line++) {
					start(line);
					let run = 0;
					let along = 0;

					while (along < whole) {
						const radius = radii[stretchAt(along)];
						add(line, along, (line * apart - along * cos) / sin, run);
						run += STEP;
						along += Math.max(STEP / radius, whole / 4000);
					}

					add(line, whole, (line * apart - whole * cos) / sin, run);
					onCut(cut);
				}
			}

			if (mouth && mouth.facing[2] > 0.02) {
				cutMouth(mouth, hatch, darkAt, onCut);
			}
		},
	};
};

/** Several forms as one, linked or lying together. */
export const joinedForm = (parts: IForm[]): IForm => {
	const all = (of: (part: IForm) => Float64Array) =>
		Float64Array.from(parts.flatMap((part) => [...of(part)]));
	const balls = all((part) => part.balls);

	return {
		balls,
		turn: parts[0].turn,
		reach: reachOf(balls),
		mouth: null,
		shades: all((part) => part.shades),
		edges: () => parts.flatMap((part) => part.edges()),
		cut: (...hatched) => {
			for (const part of parts) {
				part.cut(...hatched);
			}
		},
	};
};

/** Into how many squares each way a form's box is parted, to find what's over a place. */
const PARTS = 36;

/** Which balls are near each square of a form's box: those of one square from `starts` on. */
interface INear {
	starts: Int32Array;
	list: Int32Array;
	/** Which square a place is in. */
	squareAt: (x: number, y: number) => number;
}

/** Which balls reach a place, or come within `spare` of their size or `about` px of it. */
const nearIn = (
	balls: Float64Array,
	{ minX, minY, maxX, maxY }: IForm["reach"],
	spare: number,
	about = 0,
): INear => {
	const [wide, tall] = [(maxX - minX) / PARTS || 1, (maxY - minY) / PARTS || 1];
	const partOf = (at: number, size: number) => clamp(Math.floor(at / size), 0, PARTS - 1);
	const starts = new Int32Array(PARTS * PARTS + 1);
	/** From which square to which each ball reaches, across and down. */
	const spans = new Int32Array(balls.length);

	for (let i = 0; i < balls.length; i += 4) {
		const [x, y, r] = [balls[i], balls[i + 1], balls[i + 3] * (1 + spare) + about];
		spans[i] = partOf(x - r - minX, wide);
		spans[i + 1] = partOf(x + r - minX, wide);
		spans[i + 2] = partOf(y - r - minY, tall);
		spans[i + 3] = partOf(y + r - minY, tall);

		for (let row = spans[i + 2]; row <= spans[i + 3]; row++) {
			for (let column = spans[i]; column <= spans[i + 1]; column++) {
				starts[row * PARTS + column + 1]++;
			}
		}
	}

	for (let square = 0; square < PARTS * PARTS; square++) {
		starts[square + 1] += starts[square];
	}

	const list = new Int32Array(starts[PARTS * PARTS]);
	const filled = starts.slice();

	for (let i = 0; i < balls.length; i += 4) {
		for (let row = spans[i + 2]; row <= spans[i + 3]; row++) {
			for (let column = spans[i]; column <= spans[i + 1]; column++) {
				list[filled[row * PARTS + column]++] = i;
			}
		}
	}

	return {
		starts,
		list,
		squareAt: (x, y) => partOf(y - minY, tall) * PARTS + partOf(x - minX, wide),
	};
};

/** How much of a billow's fall towards its foot its lines follow. */
const UNDER = 0.2;

/** The least a cloud's lines go on down the page for each px down it: under 1 they lie apart. */
const LEAST_FALL = 0.6;

/** Which stretches of a ball's edge on the page lie outside all the others, as turns from and to. */
const openArcs = (balls: Float64Array, own: number): [number, number][] => {
	const [x, y, , r] = balls.subarray(own, own + 4);
	const shut: [number, number][] = [];

	for (let i = 0; i < balls.length; i += 4) {
		const dx = balls[i] - x;
		const dy = balls[i + 1] - y;
		const other = balls[i + 3];
		const far = Math.hypot(dx, dy);

		if (i === own || far >= r + other || far + other <= r) {
			continue;
		}

		if (far + r <= other) {
			return [];
		}

		const half = Math.acos(clamp((far * far + r * r - other * other) / (2 * far * r), -1, 1));
		const from = wrapped(Math.atan2(dy, dx) - half, TAU);
		const to = from + half * 2;
		shut.push([from, Math.min(to, TAU)]);

		if (to > TAU) {
			shut.push([0, to - TAU]);
		}
	}

	if (shut.length === 0) {
		return [[0, TAU]];
	}

	shut.sort((a, b) => a[0] - b[0]);
	const open: [number, number][] = [];
	let at = 0;

	for (const [from, to] of shut) {
		if (from > at) {
			open.push([at, from]);
		}

		at = Math.max(at, to);
	}

	if (at < TAU) {
		// The last goes on into the first.
		if (open[0]?.[0] === 0) {
			open[0][0] = at - TAU;
		} else {
			open.push([at, TAU]);
		}
	}

	return open.filter(([from, to]) => (to - from) * r > 1);
};

/** Each corner of a grid with those round it, so nothing on it turns sharply. */
const evenOut = (values: Float32Array, columns: number) => {
	for (const by of [1, columns, 1]) {
		const before = Float32Array.from(values);

		for (let k = by; k < values.length - by; k++) {
			if (by > 1 || (k % columns > 0 && k % columns < columns - 1)) {
				values[k] = before[k] * 0.5 + (before[k - by] + before[k + by]) * 0.25;
			}
		}
	}
};

/** What a heap that lies flat rests on: a level line, some of its lines drawn level towards it. */
interface IFoot {
	from: number;
	to: number;
	y: number;
	z: number;
	/** How far up from the line it reaches, and how level lines are there, from 0 to 1. */
	reach: number;
	level: number;
}

/** A foot as balls so close together that they end in a line. */
const laidOn = ({ from, to, y, z, reach }: IFoot) => {
	const count = Math.max(Math.ceil((to - from) / (reach * 0.4) - HAIR), 1);

	return Array.from({ length: count + 1 }, (_, i) => {
		// Drawn in at its two ends.
		const own = reach * (0.35 + 0.65 * smooth(Math.min(i, count - i) / 4));

		return [from + ((to - from) * i) / count, y - own, z, own];
	}).flat();
};

/** What a heap of balls run together is like: how high it stands at each place, and its field. */
export const heapForm = (
	heap: Float64Array,
	shades: Float64Array,
	bend: number,
	size: number,
	foot: IFoot | null = null,
): IForm => {
	const balls = foot ? Float64Array.from([...heap, ...laidOn(foot)]) : heap;
	const reach = reachOf(balls);
	const { starts, list, squareAt } = nearIn(balls, reach, 0.28);
	const outside = (x: number, y: number) => {
		let most = -1e6;
		const square = squareAt(x, y);

		for (let near = starts[square]; near < starts[square + 1]; near++) {
			const i = list[near];
			const dx = x - balls[i];
			const dy = y - balls[i + 1];
			most = Math.max(most, balls[i + 3] - Math.sqrt(dx * dx + dy * dy));
		}

		return -most;
	};
	const frontAt = (x: number, y: number) => {
		let most = -1e6;
		const square = squareAt(x, y);

		for (let near = starts[square]; near < starts[square + 1]; near++) {
			const i = list[near];
			const [dx, dy, r] = [x - balls[i], y - balls[i + 1], balls[i + 3]];
			const left = r * r - dx * dx - dy * dy;

			if (left > 0) {
				most = Math.max(most, balls[i + 2] + Math.sqrt(left));
			}
		}

		return most;
	};
	/** Its heights, and how dark it is, over the page: the same for every hatch laid over it. */
	const measuredAnew = (darkAt: TDarkAt) => {
		const step = clamp(size * 0.75, 2, 40);
		const field: IField = {
			minX: reach.minX,
			minY: reach.minY,
			step,
			columns: Math.ceil((reach.maxX - reach.minX) / step) + 1,
			rows: Math.ceil((reach.maxY - reach.minY) / step) + 1,
		};
		const { columns } = field;
		const count = columns * field.rows;
		const heights = new Float32Array(count);
		const courses = new Float32Array(count);
		const creases = new Float32Array(count);
		let largest = 0;
		let ground = Number.POSITIVE_INFINITY;

		for (let i = 0; i < heap.length; i += 4) {
			largest = Math.max(largest, balls[i + 3]);
			ground = Math.min(ground, balls[i + 2]);
		}

		// How far one billow runs into the next.
		const soft = largest * 0.035;

		for (let k = 0; k < count; k++) {
			const x = minXOf(k % columns, step);
			const y = reach.minY + Math.floor(k / columns) * step;
			let sum = 0;
			let laid = 0;
			let highest = 0;
			const square = squareAt(x, y);

			for (let near = starts[square]; near < starts[square + 1]; near++) {
				const i = list[near];

				if (i >= heap.length) {
					continue;
				}

				const r = balls[i + 3];
				const dx = (x - balls[i]) / r;
				const dy = (y - balls[i + 1]) / r;
				const far = dx * dx + dy * dy;

				if (far < 1.6) {
					const own = balls[i + 2] - ground;
					const up = own + r * (1 - far * 0.9);
					highest = Math.max(highest, up);
					sum += Math.exp(up / soft);
					// Its lines run over the top of it and lie level below, or they'd close in rings there.
					const out = clamp((far - 0.98) / 0.5, 0, 1);
					const low = dy > 0 ? far - dy * dy * (1 - UNDER) * (1 - out * out * (3 - 2 * out)) : far;
					laid += Math.exp((own + r * (1 - low * 0.9)) / soft);
				}
			}

			heights[k] = soft * Math.log(sum + 1);
			const down = foot ? clamp((y - reach.minY) / (foot.y - reach.minY), 0, 1) : 0;
			courses[k] = soft * Math.log(laid + 1) * (1 - (foot?.level ?? 0) * down);
			// Down where two of them meet, less light comes in.
			creases[k] = clamp((heights[k] - highest) / soft, 0, 1);
		}

		// Behind a billow's foot the lines go on down the next one, never back up in rings.
		const least = (LEAST_FALL - 1) * step;

		for (let k = columns; k < count; k++) {
			courses[k] = Math.max(
				courses[k] * bend,
				courses[k - columns] * (k < columns * 2 ? bend : 1) + least,
			);
		}

		for (let k = 0; k < columns; k++) {
			courses[k] *= bend;
		}

		evenOut(courses, columns);
		const { across, down } = slopesOf(field, heights);
		const darks = new Float32Array(count);

		for (let k = 0; k < count; k++) {
			const x = minXOf(k % columns, step);
			const y = reach.minY + Math.floor(k / columns) * step;

			if (outside(x, y) < step * 2) {
				const nz = 1 / Math.sqrt(across[k] * across[k] + down[k] * down[k] + 1);
				darks[k] = darkAt(x, y, heights[k], -across[k] * nz, -down[k] * nz, nz, creases[k]);
			}
		}

		return { field, courses, darks };
	};
	const minXOf = (column: number, step: number) => reach.minX + column * step;
	const kept = new WeakMap<TDarkAt, ReturnType<typeof measuredAnew>>();
	const measured = (darkAt: TDarkAt) => {
		const known = kept.get(darkAt) ?? measuredAnew(darkAt);
		kept.set(darkAt, known);

		return known;
	};

	return {
		balls,
		turn: 0,
		isMatte: true,
		reach,
		mouth: null,
		shades,
		// Lines stop just short of a foot, which is drawn as one line.
		isOutside: foot ? (x, y) => Math.max(outside(x, y), y + size * 0.4 - foot.y) : outside,
		edges: () => {
			const all: ReturnType<IForm["edges"]> = [];

			if (foot) {
				const steps = Math.max(Math.ceil((foot.to - foot.from) / STEP - HAIR), 8);
				const shares = Array.from({ length: steps + 1 }, (_, k) => k / steps);
				all.push({
					facings: shares.map((): TPlace3 => [0, 1, 0]),
					places: shares.map((t): TPlace3 => [lerp(foot.from, foot.to, t), foot.y, foot.z]),
					swells: shares.map((t) => 0.6 * smooth(Math.min(t, 1 - t) * 6)),
				});
			}

			for (let i = 0; i < heap.length; i += 4) {
				const [x, y, z, r] = balls.subarray(i, i + 4);

				for (const [from, to] of openArcs(balls, i)) {
					const count = Math.max(Math.ceil(((to - from) * r) / STEP), 6);
					const facings: TPlace3[] = [];
					const swells: number[] = [];

					for (let k = 0; k <= count; k++) {
						const turn = from + ((to - from) * k) / count;
						facings.push([Math.cos(turn), Math.sin(turn), 0]);
						// Each billow's a stroke of its own, drawn in where it meets the next.
						const near = (Math.min(k, count - k) * (to - from) * r) / count / (size * 2.5);
						const own = to - from >= TAU ? 1 : 0.3 + 0.7 * Math.min(near, 1);
						swells.push(own * (foot ? smooth((foot.y - y - r * facings[k][1]) / foot.reach) : 1));
					}

					all.push({
						facings,
						swells,
						places: facings.map(([nx, ny]): TPlace3 => [x + nx * r, y + ny * r, z]),
					});
				}
			}

			return all;
		},
		cut: (hatch, angle, darkAt, onCut) => {
			const { field, courses, darks } = measured(darkAt);
			const { step, columns, minX, minY } = field;
			const cos = Math.cos(angle);
			const sin = Math.sin(angle);
			const us = new Float32Array(courses.length);
			const alongs = new Float32Array(courses.length);

			for (let k = 0; k < us.length; k++) {
				const x = minX + (k % columns) * step;
				const y = minY + Math.floor(k / columns) * step;
				us[k] = (y * cos - x * sin + courses[k]) / hatch.spacing + HAIR;
				alongs[k] = x * cos + y * sin;
			}

			// As near as its balls are there, which is what hides what's behind.
			cutField(field, us, slopesOf(field, us), darks, alongs, hatch, onCut, frontAt);
		},
	};
};

/** From how far off nothing draws in before an edge, in the `about` px it's asked for. */
const UNTOUCHED = 2.5;

/**
 * What one form has in front of a place, or how far its edge is, up to `about` px off. By how much
 * a place is hidden nobody asks, so the first ball that hides it is enough; nor how far off its
 * edge is once that's more than any line thins over (`thins` in `IStops`).
 */
const coverOf = ({ balls: given, reach, mouth }: IForm, about: number) => {
	// Those that come nearest to whoever looks first, so once one's behind a place all after it are.
	const balls = Float64Array.from(
		Array.from({ length: given.length / 4 }, (_, i) => given.subarray(i * 4, i * 4 + 4))
			.sort((a, b) => b[2] + b[3] - (a[2] + a[3]))
			.flatMap((ball) => [...ball]),
	);
	const minX = reach.minX - about;
	const minY = reach.minY - about;
	const maxX = reach.maxX + about;
	const maxY = reach.maxY + about;
	const { starts, list, squareAt } = nearIn(balls, { minX, minY, maxX, maxY }, 0, about);
	/** The balls cut into by the open end, whose own edge isn't the form's. */
	const byMouth = new Uint8Array(balls.length);

	for (let i = 0; mouth && i < balls.length; i += 4) {
		const [x, y, z] = mouth.at;
		const far = Math.hypot(balls[i] - x, balls[i + 1] - y, balls[i + 2] - z);
		byMouth[i] = far < mouth.radius * 1.3 ? 1 : 0;
	}

	/** `slack` is how much nearer a ball has to be to count as in front, in its own thickness. */
	return (x: number, y: number, depth: number, slack: number) => {
		if (x < minX || x > maxX || y < minY || y > maxY) {
			return -1e6;
		}

		let most = -UNTOUCHED * about;
		const square = squareAt(x, y);
		const end = starts[square + 1];

		for (let near = starts[square]; near < end; near++) {
			const i = list[near];
			const r = balls[i + 3];
			const z = balls[i + 2];

			if (z + r <= depth - HAIR) {
				break;
			}

			const dx = x - balls[i];
			const dy = y - balls[i + 1];
			const far = dx * dx + dy * dy;

			// Farther from this one's edge than from another's, and outside both.
			if (far > (r - most) * (r - most) * (1 + SURELY)) {
				continue;
			}

			const left = r * r - dx * dx - dy * dy;

			// An outline lies right on the edge of what it's the outline of, which isn't before it.
			if (left <= HAIR) {
				// Beside it, and behind where it turns out of sight.
				if (z > depth + r * (slack + 0.1) && byMouth[i] === 0) {
					most = Math.max(most, r - Math.sqrt(far));
				}

				continue;
			}

			const inside = r - Math.sqrt(far);
			let front = z + Math.sqrt(left);

			if (mouth) {
				const { at, facing, radius } = mouth;
				const past =
					(x - at[0]) * facing[0] + (y - at[1]) * facing[1] + (front - at[2]) * facing[2];

				if (past > 0 && byMouth[i] !== 0) {
					if (facing[2] < 0.02) {
						continue;
					}

					// Cut off flat: what's seen there is the cut.
					front = at[2] - ((x - at[0]) * facing[0] + (y - at[1]) * facing[1]) / facing[2];

					// The cut's own edge isn't under it.
					if (Math.hypot(x - at[0], y - at[1], front - at[2]) > radius - HAIR) {
						continue;
					}
				}
			}

			most = Math.max(most, Math.min(front - depth - Math.max(r * slack, 0.05), inside));

			if (most > 0) {
				return most;
			}
		}

		return most;
	};
};

/** How much nearer a turn of a form has to be to hide what's on it, and to hide its outline. */
const SLACK = 0.02;
const OUTLINE_SLACK = 0.5;

/**
 * Everything that stands in front of a place, of all the forms there are, but for one if given; of
 * `outlined`, whose outline it's asked for, only what's clearly another turn of it.
 */
export const hidesOf = (forms: IForm[], about: number) => {
	const covers = forms.map((form) => coverOf(form, about));

	return (but: IForm | null = null, outlined: IForm | null = null): THides =>
		(x, y, depth) => {
			let most = -1e6;

			for (let i = 0; i < covers.length && most <= 0; i++) {
				if (forms[i] !== but) {
					const slack = forms[i] === outlined ? OUTLINE_SLACK : SLACK;
					most = Math.max(most, covers[i](x, y, depth, slack));
				}
			}

			return most;
		};
};
