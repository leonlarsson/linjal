import { clamp, TAU } from "#/lib/math";

import {
	cutField,
	type ICut,
	type IField,
	type IHatch,
	isCrowdedOut,
	slopesOf,
	type THides,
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
) => number;

/** The line a tube runs along, at a share of its length: its middle there and how thick it is. */
type TCourse = (share: number) => { at: TPlace3; radius: number };

export interface IForm {
	/** Its balls, four numbers each: where the middle is and the radius. */
	balls: Float64Array;
	/** The box round it on the page. */
	reach: { minX: number; minY: number; maxX: number; maxY: number };
	/** Where an open tube is cut off flat: the middle of the cut, which way it faces, its radius. */
	mouth: { at: TPlace3; facing: TPlace3; radius: number } | null;
	/** The balls its shadow is thrown by: fewer, since a shadow's edge is soft. */
	shades: Float64Array;
	/** Whether it never shines, as cloud doesn't. */
	isMatte?: boolean;
	/** Its outline, wherever it turns out of sight, as places with how each faces. */
	edges: () => { places: TPlace3[]; facings: TPlace3[] }[];
	/** How far a place is outside it, where its balls alone don't say. */
	isOutside?: (x: number, y: number) => number;
	/** The lines of a hatch round it, at an angle to the way it's turned (radians). */
	cut: (hatch: IHatch, angle: number, darkAt: TDarkAt) => ICut[];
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

/** How far apart the places are at which a form's darkness is asked for, in thicknesses. */
const SHADE_STEP = 0.13;

/**
 * Something that changes softly over a surface, asked for at the corners of a grid only where it's
 * needed and evened out between them. Kept by who's asked, so every hatch of a form shares it.
 */
const evenedOver = (
	[low, high]: [number, number],
	[left, right]: [number, number],
	ask: (darkAt: TDarkAt, a: number, b: number) => number,
) => {
	const wide = Math.max(Math.ceil((high - low) / SHADE_STEP), 2);
	const tall = Math.max(Math.ceil((right - left) / SHADE_STEP), 2);
	const [da, db] = [(high - low) / wide, (right - left) / tall];
	const kept = new WeakMap<TDarkAt, Float32Array>();
	return (darkAt: TDarkAt) => {
		const known = kept.get(darkAt) ?? new Float32Array((wide + 1) * (tall + 1)).fill(-1);
		kept.set(darkAt, known);
		const cornerAt = (i: number, j: number) => {
			const k = j * (wide + 1) + i;
			if (known[k] < 0) {
				known[k] = ask(darkAt, low + i * da, left + j * db);
			}
			return known[k];
		};
		return (a: number, b: number) => {
			const [ga, gb] = [clamp((a - low) / da, 0, wide), clamp((b - left) / db, 0, tall)];
			const [i, j] = [Math.min(Math.floor(ga), wide - 1), Math.min(Math.floor(gb), tall - 1)];
			const [ta, tb] = [ga - i, gb - j];
			const top = cornerAt(i, j) * (1 - ta) + cornerAt(i + 1, j) * ta;
			return top * (1 - tb) + (cornerAt(i, j + 1) * (1 - ta) + cornerAt(i + 1, j + 1) * ta) * tb;
		};
	};
};

/** A ball, its lines the circles that level cuts through it leave. */
export const ballForm = (x: number, y: number, z: number, radius: number, tilt: number): IForm => {
	// By how far from facing the viewer, each way.
	const shadedBy = evenedOver([-1.7, 1.7], [-1.7, 1.7], (darkAt, a, b) => {
		const off = Math.hypot(a, b);
		const out = off > 0 ? Math.sin(off) / off : 1;
		const n: TPlace3 = [a * out, b * out, Math.cos(off)];
		return darkAt(x + n[0] * radius, y + n[1] * radius, z + n[2] * radius, ...n);
	});
	return {
		balls: Float64Array.of(x, y, z, radius),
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
		cut: (hatch, angle, darkAt) => {
			// The axis the lines go round: square to them on the page, its top leant towards the viewer.
			const axis: TPlace3 = [
				-Math.sin(angle) * Math.cos(tilt),
				Math.cos(angle) * Math.cos(tilt),
				Math.sin(tilt),
			];
			const side: TPlace3 = [Math.cos(angle), Math.sin(angle), 0];
			const front = cross(side, axis);
			const darkBy = shadedBy(darkAt);
			const half = Math.max(Math.ceil((Math.PI * radius) / 2 / hatch.spacing), 3);
			const apart = Math.PI / 2 / half;
			const cuts: ICut[] = [];
			for (let line = -half + 1; line < half; line++) {
				const up = line * apart;
				const sin = Math.sin(up);
				const cos = Math.cos(up);
				const steps = Math.max(Math.ceil((TAU * radius * cos) / STEP), 12);
				const cut: ICut = { xs: [], ys: [], widths: [], depths: [] };
				// Started at the back, so the line isn't broken where it's seen.
				for (let i = 0; i <= steps; i++) {
					const turn = (TAU * i) / steps;
					const c = -Math.cos(turn);
					const s = Math.sin(turn);
					const facing = front[2] < 0 ? -1 : 1;
					const n: TPlace3 = [0, 0, 0];
					const along: TPlace3 = [0, 0, 0];
					const over: TPlace3 = [0, 0, 0];
					for (let k = 0; k < 3; k++) {
						const out = side[k] * s + front[k] * c * facing;
						n[k] = axis[k] * sin + out * cos;
						along[k] = side[k] * c * -1 - front[k] * s * -facing;
						over[k] = axis[k] * cos - out * sin;
					}
					if (n[2] < -0.05) {
						cut.xs.push(x + n[0] * radius);
						cut.ys.push(y + n[1] * radius);
						cut.depths?.push(z + n[2] * radius);
						cut.widths.push(0);
						continue;
					}
					const long = Math.hypot(along[0], along[1]) || 1e-6;
					const between =
						(Math.abs(along[0] * over[1] - along[1] * over[0]) / long) * apart * radius;
					const px = x + n[0] * radius;
					const py = y + n[1] * radius;
					const pz = z + n[2] * radius;
					const level = Math.hypot(n[0], n[1]);
					const off = level > 1e-6 ? Math.acos(clamp(n[2], -1, 1)) / level : 1;
					cut.xs.push(px);
					cut.ys.push(py);
					cut.depths?.push(pz);
					cut.widths.push(
						isCrowdedOut(hatch.spacing, line, between)
							? 0
							: widthAt(hatch, line, between, darkBy(n[0] * off, n[1] * off), turn * radius * cos),
					);
				}
				cuts.push(cut);
			}
			return cuts;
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
const cutMouth = (mouth: TMouth, hatch: IHatch, darkAt: TDarkAt): ICut[] => {
	const { at, facing, radius } = mouth;
	const [a, b] = acrossOf(mouth);
	const count = Math.max(Math.ceil((radius * 0.9) / hatch.spacing), 3);
	const steps = Math.max(Math.ceil((TAU * radius) / STEP), 24);
	return Array.from({ length: count }, (_, line) => {
		const deep = line / count;
		const cut: ICut = { xs: [], ys: [], widths: [], depths: [] };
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
			cut.xs.push(x);
			cut.ys.push(y);
			cut.depths?.push(z);
			cut.widths.push(widthAt(hatch, line, between, dark, turn * own));
		}
		return cut;
	});
};

/** A tube along a course, its lines going round it, along it or winding round it at an angle. */
export const tubeForm = (
	course: TCourse,
	{
		count,
		isClosed = false,
		isOpen = false,
	}: { count: number; isClosed?: boolean; isOpen?: boolean },
): IForm => {
	const places: { at: TPlace3; radius: number }[] = [];
	for (let i = 0; i <= count; i++) {
		places.push(course(i / count));
	}
	/** Which way it runs, how fast it thickens, and how far along it is in its own thickness. */
	const ways: TPlace3[] = [];
	const growths: number[] = [];
	const alongs: number[] = [0];
	for (let i = 0; i <= count; i++) {
		const before = places[isClosed && i === 0 ? count - 1 : Math.max(i - 1, 0)];
		const next = places[isClosed && i === count ? 1 : Math.min(i + 1, count)];
		const step: TPlace3 = [
			next.at[0] - before.at[0],
			next.at[1] - before.at[1],
			next.at[2] - before.at[2],
		];
		const long = Math.hypot(...step) || 1e-9;
		ways.push([step[0] / long, step[1] / long, step[2] / long]);
		growths.push(clamp((next.radius - before.radius) / long, -0.9, 0.9));
		if (i > 0) {
			const [a, b] = [places[i - 1], places[i]];
			const run = Math.hypot(b.at[0] - a.at[0], b.at[1] - a.at[1], b.at[2] - a.at[2]);
			alongs.push(alongs[i - 1] + (run * 2) / (a.radius + b.radius));
		}
	}
	const balls = new Float64Array((count + 1) * 4);
	places.forEach(({ at, radius }, i) => {
		balls.set([...at, radius], i * 4);
	});
	const last = places[count];
	const whole = alongs[count];
	/** Which stretch of the course a place along it is in. */
	const stretchAt = (along: number) => {
		let [low, high] = [0, count - 1];
		while (low < high) {
			const middle = (low + high + 1) >> 1;
			if (alongs[middle] <= along) {
				low = middle;
			} else {
				high = middle - 1;
			}
		}
		return low;
	};
	const [p, n] = [new Float64Array(3), new Float64Array(3)];
	/** The surface at a place along it and a turn round it: 0 faces the viewer. Put in `p` and `n`. */
	const surfaceAt = (along: number, turn: number) => {
		const i = stretchAt(clamp(along, 0, whole));
		const t = (along - alongs[i]) / (alongs[i + 1] - alongs[i] || 1);
		const [a, b] = [places[i], places[i + 1]];
		const radius = a.radius + (b.radius - a.radius) * t;
		// Written out rather than with `unit()` and `cross()`: it's asked for tens of thousands of times.
		const [from, to] = [ways[i], ways[i + 1]];
		let wx = from[0] + (to[0] - from[0]) * t;
		let wy = from[1] + (to[1] - from[1]) * t;
		let wz = from[2] + (to[2] - from[2]) * t;
		const long = Math.sqrt(wx * wx + wy * wy + wz * wz) || 1;
		wx /= long;
		wy /= long;
		wz /= long;
		const growth = growths[i] + (growths[i + 1] - growths[i]) * t;
		const level = Math.sqrt(wx * wx + wy * wy) || 1e-9;
		const ax = wy / level;
		const ay = -wx / level;
		// Square to both of those, towards the viewer.
		const fx = ay * wz;
		const fy = -ax * wz;
		const fz = ax * wy - ay * wx;
		const out = Math.sqrt(1 - growth * growth);
		const s = Math.sin(turn) * out;
		const c = Math.cos(turn) * (fz < 0 ? -out : out);
		n[0] = ax * s + fx * c - wx * growth;
		n[1] = ay * s + fy * c - wy * growth;
		n[2] = fz * c - wz * growth;
		p[0] = a.at[0] + (b.at[0] - a.at[0]) * t + n[0] * radius;
		p[1] = a.at[1] + (b.at[1] - a.at[1]) * t + n[1] * radius;
		p[2] = a.at[2] + (b.at[2] - a.at[2]) * t + n[2] * radius;
		return radius;
	};
	const shadedBy = evenedOver([0, whole], [-2, 2], (darkAt, along, turn) => {
		surfaceAt(along, turn);
		return darkAt(p[0], p[1], p[2], n[0], n[1], n[2]);
	});
	const mouth =
		isOpen && ways[count]
			? {
					at: last.at,
					facing: ways[count],
					radius: last.radius * Math.sqrt(1 - growths[count] ** 2),
				}
			: null;
	const thrown: number[] = [];
	let since = Number.POSITIVE_INFINITY;
	places.forEach(({ at, radius }, i) => {
		since += i > 0 ? alongs[i] - alongs[i - 1] : 0;
		if (since > 0.55) {
			thrown.push(...at, radius);
			since = 0;
		}
	});
	return {
		balls,
		reach: reachOf(balls),
		mouth,
		shades: Float64Array.from(thrown),
		edges: () => [
			...(mouth ? [lipOf(mouth)] : []),
			...[-1, 1].map((side) => {
				const found: { places: TPlace3[]; facings: TPlace3[] } = { places: [], facings: [] };
				const steps = count * 2;
				for (let i = 0; i <= steps; i++) {
					const along = (whole * i) / steps;
					const k = stretchAt(along);
					// Where it faces neither way: a little off its side where it thickens.
					const way = ways[k];
					const lean =
						(way[2] * growths[k]) /
						(Math.hypot(way[0], way[1]) * Math.sqrt(1 - growths[k] ** 2) || 1);
					surfaceAt(along, side * Math.acos(clamp(lean, -1, 1)));
					found.places.push([p[0], p[1], p[2]]);
					found.facings.push([n[0], n[1], n[2]]);
				}
				return found;
			}),
		],
		cut: (hatch, angle, darkAt) => {
			const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
			const darkBy = shadedBy(darkAt);
			const cuts: ICut[] = [];
			// Along `along * cos + turn * sin`, in thicknesses: so an angle on it is one on the page.
			let thickest = 0;
			for (const { radius } of places) {
				thickest = Math.max(thickest, radius);
			}
			let apart = hatch.spacing / thickest;
			const isRound = Math.abs(cos) > 0.35;
			if (isClosed && isRound) {
				// Where it closes, a line meets its own like.
				const rounds = Math.max(Math.round((whole * Math.abs(cos)) / apart / 16), 1) * 16;
				apart = (whole * Math.abs(cos)) / rounds;
			}
			const most = 1.9;
			const spread = Math.abs(sin) * most;
			const [low, high] =
				cos > 0 ? [-spread, whole * cos + spread] : [whole * cos - spread, spread];
			const cutAt = (line: number) => {
				const level = line * apart;
				const cut: ICut = { xs: [], ys: [], widths: [], depths: [] };
				const add = (along: number, turn: number, run: number) => {
					// The next line over, to see how far off it is.
					surfaceAt(along + cos * 0.02, turn + sin * 0.02);
					const [ox, oy] = [p[0], p[1]];
					surfaceAt(along - sin * 0.02, turn + cos * 0.02);
					const [ax, ay] = [p[0], p[1]];
					surfaceAt(along, turn);
					const [tx, ty] = [ax - p[0], ay - p[1]];
					const between =
						(Math.abs(tx * (oy - p[1]) - ty * (ox - p[0])) / (Math.hypot(tx, ty) || 1e-9) / 0.02) *
						apart;
					cut.xs.push(p[0]);
					cut.ys.push(p[1]);
					cut.depths?.push(p[2]);
					// Last, since asking how dark it is moves the place on.
					cut.widths.push(
						n[2] < -0.05 || isCrowdedOut(hatch.spacing, line, between)
							? 0
							: widthAt(hatch, line, between, darkBy(along, turn), run),
					);
				};
				if (isRound) {
					const here = clamp(level / cos, 0, whole);
					const { radius } = places[stretchAt(here)];
					const steps = Math.max(Math.ceil((most * 2 * radius) / STEP), 8);
					for (let i = 0; i <= steps; i++) {
						const turn = -most + (most * 2 * i) / steps;
						const along = (level - turn * sin) / cos;
						if (isClosed || (along >= 0 && along <= whole)) {
							add(isClosed ? ((along % whole) + whole) % whole : along, turn, turn * radius);
						}
					}
				} else {
					let run = 0;
					let along = 0;
					while (along < whole) {
						const { radius } = places[stretchAt(along)];
						const turn = (level - along * cos) / sin;
						if (Math.abs(turn) < most) {
							add(along, turn, run);
						} else if (cut.xs.length > 1) {
							cuts.push({ xs: cut.xs, ys: cut.ys, widths: cut.widths, depths: cut.depths });
							[cut.xs, cut.ys, cut.widths, cut.depths] = [[], [], [], []];
						}
						run += STEP;
						along += Math.max(STEP / radius, whole / 4000);
					}
				}
				if (cut.xs.length > 1) {
					cuts.push(cut);
				}
			};
			for (let line = Math.ceil(low / apart); line * apart <= high; line++) {
				cutAt(line);
			}
			if (mouth && mouth.facing[2] > 0.02) {
				cuts.push(...cutMouth(mouth, hatch, darkAt));
			}
			return cuts;
		},
	};
};

/** Into how many squares each way a form's box is parted, to find what's over a place. */
const PARTS = 24;

/** Which balls reach a place, or come within `spare` of their size of it: a list to look through. */
const nearIn = (balls: Float64Array, { minX, minY, maxX, maxY }: IForm["reach"], spare: number) => {
	const [wide, tall] = [(maxX - minX) / PARTS || 1, (maxY - minY) / PARTS || 1];
	const squares: number[][] = Array.from({ length: PARTS * PARTS }, () => []);
	const partOf = (at: number, size: number) => clamp(Math.floor(at / size), 0, PARTS - 1);
	for (let i = 0; i < balls.length; i += 4) {
		const [x, y, r] = [balls[i], balls[i + 1], balls[i + 3] * (1 + spare)];
		for (let row = partOf(y - r - minY, tall); row <= partOf(y + r - minY, tall); row++) {
			for (
				let column = partOf(x - r - minX, wide);
				column <= partOf(x + r - minX, wide);
				column++
			) {
				squares[row * PARTS + column].push(i);
			}
		}
	}
	return (x: number, y: number) => squares[partOf(y - minY, tall) * PARTS + partOf(x - minX, wide)];
};

/** How much of a billow's fall towards its foot its lines follow. */
const UNDER = 0.2;

/** What a heap of balls run together is like: how high it stands at each place, and its field. */
export const heapForm = (
	balls: Float64Array,
	shades: Float64Array,
	bend: number,
	size: number,
): IForm => {
	const reach = reachOf(balls);
	const ballsNear = nearIn(balls, reach, 0.28);
	const outside = (x: number, y: number) => {
		let most = -1e6;
		for (const i of ballsNear(x, y)) {
			const dx = x - balls[i];
			const dy = y - balls[i + 1];
			most = Math.max(most, balls[i + 3] - Math.sqrt(dx * dx + dy * dy));
		}
		return -most;
	};
	const frontAt = (x: number, y: number) => {
		let most = -1e6;
		for (const i of ballsNear(x, y)) {
			const left = balls[i + 3] ** 2 - (x - balls[i]) ** 2 - (y - balls[i + 1]) ** 2;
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
		for (let i = 0; i < balls.length; i += 4) {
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
			for (const i of ballsNear(x, y)) {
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
			courses[k] = soft * Math.log(laid + 1);
			// Down where two of them meet, less light comes in.
			creases[k] = clamp((heights[k] - highest) / soft, 0, 1);
		}
		const { across, down } = slopesOf(field, heights);
		const { down: falls } = slopesOf(field, courses);
		const darks = new Float32Array(count);
		for (let k = 0; k < count; k++) {
			const x = minXOf(k % columns, step);
			const y = reach.minY + Math.floor(k / columns) * step;
			if (outside(x, y) < step * 2) {
				const nz = 1 / Math.sqrt(across[k] * across[k] + down[k] * down[k] + 1);
				const dark = darkAt(x, y, heights[k], -across[k] * nz, -down[k] * nz, nz, creases[k]);
				// The graver's lifted where one billow's foot drops to the next, which leaves a light edge.
				const drop = -falls[k] * bend;
				darks[k] = dark * (1 - clamp((drop - 0.9) / 0.7, 0, 1));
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
		isMatte: true,
		reach,
		mouth: null,
		shades,
		isOutside: outside,
		edges: () => {
			const all: { places: TPlace3[]; facings: TPlace3[] }[] = [];
			for (let i = 0; i < balls.length; i += 4) {
				const x = balls[i];
				const y = balls[i + 1];
				const z = balls[i + 2];
				const r = balls[i + 3];
				const count = Math.max(Math.ceil((TAU * r) / STEP), 24);
				const facings = Array.from(
					{ length: count + 1 },
					(_, k): TPlace3 => [Math.cos((TAU * k) / count), Math.sin((TAU * k) / count), 0],
				);
				all.push({
					facings,
					places: facings.map(([nx, ny]): TPlace3 => [x + nx * r, y + ny * r, z]),
				});
			}
			return all;
		},
		cut: (hatch, angle, darkAt) => {
			const { field, courses, darks } = measured(darkAt);
			const { step, columns, minX, minY } = field;
			const cos = Math.cos(angle);
			const sin = Math.sin(angle);
			const us = new Float32Array(courses.length);
			const alongs = new Float32Array(courses.length);
			for (let k = 0; k < us.length; k++) {
				const x = minX + (k % columns) * step;
				const y = minY + Math.floor(k / columns) * step;
				us[k] = (y * cos - x * sin + courses[k] * bend) / hatch.spacing;
				alongs[k] = x * cos + y * sin;
			}
			const cuts = cutField(field, us, darks, alongs, hatch);
			// As near as its balls are there, which is what hides what's behind.
			for (const cut of cuts) {
				cut.depths = cut.xs.map((x, i) => (cut.widths[i] > 0 ? frontAt(x, cut.ys[i]) : 0));
			}
			return cuts;
		},
	};
};

/** What one form has in front of a place, or far below 0 where it isn't. */
const coverOf = ({ balls, reach, mouth }: IForm): THides => {
	const { minX, minY, maxX, maxY } = reach;
	const ballsNear = nearIn(balls, reach, 0);
	return (x, y, depth) => {
		if (x < minX || x > maxX || y < minY || y > maxY) {
			return -1e6;
		}
		let most = -1e6;
		for (const i of ballsNear(x, y)) {
			const dx = x - balls[i];
			const dy = y - balls[i + 1];
			const r = balls[i + 3];
			const left = r * r - dx * dx - dy * dy;
			if (left <= 0) {
				continue;
			}
			let front = balls[i + 2] + Math.sqrt(left);
			if (mouth) {
				const { at, facing, radius } = mouth;
				const past =
					(x - at[0]) * facing[0] + (y - at[1]) * facing[1] + (front - at[2]) * facing[2];
				if (
					past > 0 &&
					Math.hypot(balls[i] - at[0], balls[i + 1] - at[1], balls[i + 2] - at[2]) < radius * 1.3
				) {
					if (facing[2] < 0.02) {
						continue;
					}
					// Cut off flat: what's seen there is the cut.
					front = at[2] - ((x - at[0]) * facing[0] + (y - at[1]) * facing[1]) / facing[2];
					if (Math.hypot(x - at[0], y - at[1], front - at[2]) > radius) {
						continue;
					}
				}
			}
			most = Math.max(most, front - depth - Math.max(r * 0.02, 0.05));
		}
		return most;
	};
};

/** Everything that stands in front of a place, of all the forms there are, but for one if given. */
export const hidesOf = (forms: IForm[]) => {
	const covers = forms.map(coverOf);
	return (but: IForm | null = null): THides =>
		(x, y, depth) => {
			let most = -1e6;
			covers.forEach((cover, i) => {
				if (forms[i] !== but) {
					most = Math.max(most, cover(x, y, depth));
				}
			});
			return most;
		};
};
