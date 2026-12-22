import { mixColors } from "#/lib/color";
import { clamp, lerp, seededRandom, TAU, type TVec } from "#/lib/math";
import { seedOfText } from "#/lib/seedText";

import { makeGroup, newShape } from "./makers";
import { contourLines, isInsideOutline, ownLinePaint } from "./patternMarks";
import {
	atShareOf,
	backdropOf,
	type IPatternMade,
	markColorsOf,
	middleOf,
	NO_STROKE,
	noiseField,
	numberedIds,
	outlinesParts,
	rampOf,
	regularOutline,
	type TPatternOptions,
	withGapsEmpty,
	withinBox,
} from "./patternParts";
import type { TEdge, TPoint, TShape } from "./schema";
import { surfaceKeyOf } from "./topology";

/**
 * A heat map: many paths between a few hotspots, each part of them coloured by how much else
 * passes near it, over the same heat as ground, with specks strewn round them. Every place is
 * worked out straight from the settings (none is found by trying), so as a setting moves the
 * picture moves with it and nothing jumps.
 */

/** How many steps of heat the paths and the specks are coloured in. */
const PATH_STEPS = 16;
const SPECK_STEPS = 8;
/** The most stretches all the paths together are drawn in. */
const MOST_STRETCHES = 13_000;
/** The most dashes or dots. */
const MOST_DASHES = 14_000;

interface ITrail {
	spots: TVec[];
	/** How far along a path the first pulse is, so paths don't pulse as one. */
	phase: number;
	/** How it pulses, when it's not as the paths are. */
	pulse?: { strength: number; count: number; speed: number };
}

/** The part of a line inside the box, or null when none is: lines end at its very edge. */
const withinSides = (a: TVec, b: TVec, box: TPatternOptions["box"]): [TVec, TVec] | null => {
	const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
	let [from, to] = [0, 1];
	for (const [by, room] of [
		[-dx, a[0] - box.minX],
		[dx, box.maxX - a[0]],
		[-dy, a[1] - box.minY],
		[dy, box.maxY - a[1]],
	]) {
		if (by === 0 ? room < 0 : by < 0 && room / by > to) {
			return null;
		}
		if (by < 0) {
			from = Math.max(from, room / by);
		} else if (by > 0) {
			to = Math.min(to, room / by);
		}
	}
	return from < to
		? [
				[a[0] + dx * from, a[1] + dy * from],
				[a[0] + dx * to, a[1] + dy * to],
			]
		: null;
};

/** A number from about -1 to 1, most often near 0. */
const near = (random: () => number) => (random() + random() + random()) / 1.5 - 1;

const hotspotsOf = ({ box, count, height, center, seed, heat }: TPatternOptions) => {
	const random = seededRandom(seed * 6151 + 5);
	const [cx, cy] = atShareOf(box, center);
	const [width, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const spots: { at: TVec; weight: number }[] = [];
	// The placed ones are the first of the count. One is thrown even so: where a path would go
	// that no placed hotspot draws.
	const wanted = clamp(Math.round(count) - heat.points.length, 1, 24);
	for (let i = 0; i < wanted; i++) {
		// The place farthest from the hotspots so far, of a few thrown: they keep apart, and one
		// more hotspot leaves the others where they were.
		let best: TVec = [0, 0];
		let farthest = -1;
		for (let tries = 0; tries < 8; tries++) {
			const at: TVec = [random() - 0.5, random() - 0.5];
			const far = Math.min(
				1,
				...spots.map((one) => Math.hypot(at[0] - one.at[0], at[1] - one.at[1])),
			);
			if (far > farthest) {
				farthest = far;
				best = at;
			}
		}
		spots.push({ at: best, weight: 0.35 + random() ** 1.5 });
	}
	return spots.map(({ at, weight }) => ({
		at: [cx + at[0] * width * height * 1.1, cy + at[1] * tall * height * 1.1] as TVec,
		weight,
	}));
};

/** How much of a pull of 1 there is beside a thrown hotspot's weight, which is mostly under 1. */
const PULL_WEIGHT = 3;
/** The share of paths on their way over from one hotspot to another as a pull changes. */
const CHANGING_OVER = 0.03;

/**
 * What the hotspots someone placed do to the paths: which end at them, and how those passing by
 * bend towards them. Both go smoothly with a hotspot's place and pull, so either can be keyframed.
 */
const placedOf = ({ box, count, heat }: TPatternOptions, thrownWeight: number) => {
	const [width, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const reach = Math.max(width, tall) * 0.24;
	const spots = heat.points.map(({ x, y, pull }) => ({
		at: [box.minX + x * width, box.minY + y * tall] as TVec,
		pull,
	}));
	const leavesNone = spots.length >= Math.round(count);
	const weights = spots.map(({ pull }) => pull * PULL_WEIGHT + (leavesNone ? 1e-6 : 0));
	const whole = weights.reduce((sum, one) => sum + one, leavesNone ? 0 : thrownWeight);
	let sum = 0;
	const edges = weights.map((weight) => {
		sum += weight;
		return sum / whole;
	});
	/** How much a path that drew `share` ends at each of them, from 0 to 1; what's left, elsewhere. */
	const drawnTo = (share: number) => {
		const isPast = (edge: number) => {
			if (edge <= 0) {
				return 0;
			}
			const t = clamp((edge - share) / CHANGING_OVER + 0.5, 0, 1);
			return t * t * (3 - 2 * t);
		};
		return edges.map((edge, i) => {
			const isLast = leavesNone && i === edges.length - 1;
			return (isLast ? 1 : isPast(edge)) - (i > 0 ? isPast(edges[i - 1]) : 0);
		});
	};
	/** A path's end: its own, moved to the hotspots it's drawn to. */
	const endOf = (own: TVec, drawn: number[]): TVec =>
		spots.reduce<TVec>(
			(at, spot, i) => [
				at[0] + (spot.at[0] - own[0]) * drawn[i],
				at[1] + (spot.at[1] - own[1]) * drawn[i],
			],
			own,
		);
	/** How much a place so far from a hotspot is its own: all of it there, a little a way off. */
	const nearnessOf = (dx: number, dy: number, within: number) =>
		Math.exp(-(dx * dx + dy * dy) / (within * within));
	/**
	 * A place on a path, drawn towards the hotspots near it. What's at one hotspot is left to it,
	 * so two close together each keep their heat where they are.
	 */
	const bent = (at: TVec): TVec => {
		const near = spots.map((spot) => {
			const [dx, dy] = [spot.at[0] - at[0], spot.at[1] - at[1]];
			const holds = clamp(spot.pull / 0.15, 0, 1) * nearnessOf(dx, dy, reach * 0.45);
			return { dx, dy, holds, draws: spot.pull * 0.6 * nearnessOf(dx, dy, reach) };
		});
		let [x, y, whole] = [0, 0, 0];
		near.forEach(({ dx, dy, draws }, i) => {
			const much = near.reduce(
				(left, { holds }, j) => (i === j ? left : left * (1 - holds)),
				draws,
			);
			x += dx * much;
			y += dy * much;
			whole += much;
		});
		// Several on one side never draw it past them.
		const fits = Math.max(whole / 0.75, 1);
		return [at[0] + x / fits, at[1] + y / fits];
	};
	return { spots, drawnTo, endOf, bent };
};

/** The paths, each as places close along it. */
const trailsOf = (options: TPatternOptions): ITrail[] => {
	const { box, size, stray, variant, seed, heat } = options;
	const [width, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const longest = Math.max(width, tall);
	const hotspots = hotspotsOf(options);
	const whole = hotspots.reduce((sum, one) => sum + one.weight, 0);
	const placed = placedOf(options, whole);
	const pick = (share: number) => {
		let left = share * whole;
		return Math.max(
			hotspots.findIndex(({ weight }) => {
				left -= weight;
				return left <= 0;
			}),
			0,
		);
	};
	const drift = options.fieldShift - Math.round(options.fieldShift);
	const land = noiseField(seed + 31, longest / 4, 0.12, drift, options.fieldShiftReach);
	// Two readings of the same land far apart are a push across and one down.
	const pushAt = (px: number, py: number): TVec => {
		// From the box's corner, so the same settings draw the same wherever the pattern is.
		const [x, y] = [px - box.minX, py - box.minY];
		return [land(x, y) - 0.5, land(x + longest * 7.3, y + longest * 3.1) - 0.5];
	};
	const paths = Math.round(heat.pathCount);
	const steps = clamp(Math.floor(MOST_STRETCHES / Math.max(paths, 1)), 32, 130);
	const trails = Array.from({ length: paths }, (_, path): ITrail => {
		const random = seededRandom(seed * 7717 + path * 131 + 1);
		const from = pick(random());
		const [r1, r2, r3] = [random(), random(), random()];
		const strays = random() < heat.strayShare;
		const other =
			hotspots.length > 1
				? (from + 1 + Math.floor(r1 * (hotspots.length - 1))) % hotspots.length
				: from;
		const open: TVec = [box.minX + r2 * width, box.minY + r3 * tall];
		let start = hotspots[from].at;
		let end = strays || other === from ? open : hotspots[other].at;
		if (placed.spots.length > 0) {
			// Their own numbers, so the paths no placed hotspot draws stay as they were.
			const draws = seededRandom(seed * 3571 + path * 197 + 3);
			const [first, last] = [placed.drawnTo(draws()), placed.drawnTo(draws())];
			// From a hotspot and back to the same one, it sets out for open ground instead.
			const back = first.reduce((sum, much, i) => sum + much * last[i], 0);
			start = placed.endOf(start, first);
			const to = strays ? open : placed.endOf(end, last);
			end = [lerp(to[0], open[0], back), lerp(to[1], open[1], back)];
		}
		const jitter = (): TVec => [near(random) * size * 0.8, near(random) * size * 0.8];
		const [j1, j2] = [jitter(), jitter()];
		const a: TVec = [start[0] + j1[0], start[1] + j1[1]];
		const b: TVec = [end[0] + j2[0], end[1] + j2[1]];
		const phase = random();
		const own: TVec = [
			random() * longest * 1.4 * (1 - heat.bundling) ** 2,
			random() * longest * 1.4 * (1 - heat.bundling) ** 2,
		];
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
		if (variant === "orbits") {
			// Round and round one hotspot, a little further out each time.
			const turns = 1 + Math.floor(r1 * 3);
			const inner = size * (0.4 + r2 * 2.6);
			const flat = 0.45 + random() * 0.55;
			const lean = random() * TAU;
			const outer = inner * (1 + r3 * 0.9);
			const count = steps;
			return {
				phase,
				spots: Array.from({ length: count + 1 }, (_, i): TVec => {
					const t = i / count;
					const turn = t * turns * TAU + phase * TAU;
					const far = lerp(inner, outer, t);
					const [x, y] = [Math.cos(turn) * far, Math.sin(turn) * far * flat];
					const at: TVec = [
						start[0] + x * Math.cos(lean) - y * Math.sin(lean),
						start[1] + x * Math.sin(lean) + y * Math.cos(lean),
					];
					const push = pushAt(at[0] + own[0], at[1] + own[1]);
					return [at[0] + push[0] * stray * far * 1.8, at[1] + push[1] * stray * far * 1.8];
				}),
			};
		}
		if (variant === "arcs") {
			// One clean curve, leaning to a side: all alike when bundled, any way when not.
			const lean = lerp(near(random) * 0.9, 0.35, heat.bundling) * (0.3 + stray * 1.4);
			const push = pushAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
			const bend: TVec = [
				(a[0] + b[0]) / 2 - (b[1] - a[1]) * lean + push[0] * long * stray,
				(a[1] + b[1]) / 2 + (b[0] - a[0]) * lean + push[1] * long * stray,
			];
			return {
				phase,
				spots: Array.from({ length: 41 }, (_, i): TVec => {
					const t = i / 40;
					const [p, q, r] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
					return [a[0] * p + bend[0] * q + b[0] * r, a[1] * p + bend[1] * q + b[1] * r];
				}),
			};
		}
		if (variant === "streets") {
			// On a grid of streets, turning only at crossings, now and then cutting a corner.
			const pitch = Math.max(size * lerp(0.35, 0.8, heat.bundling), longest / 160);
			const onStreet = ([x, y]: TVec): TVec => [
				box.minX + Math.round((x - box.minX) / pitch) * pitch,
				box.minY + Math.round((y - box.minY) / pitch) * pitch,
			];
			const stops = 1 + Math.round(stray * 4);
			const spots: TVec[] = [];
			let at = onStreet(a);
			for (let stop = 1; stop <= stops; stop++) {
				const t = stop / stops;
				const off = stop < stops ? stray * long * 0.35 : 0;
				const to = onStreet([
					lerp(a[0], b[0], t) + near(random) * off,
					lerp(a[1], b[1], t) + near(random) * off,
				]);
				const acrossFirst = random() < 0.5;
				const [dx, dy] = [to[0] - at[0], to[1] - at[1]];
				const cut = Math.min(Math.abs(dx), Math.abs(dy), pitch * (random() < 0.4 ? 3 : 1));
				const corner: TVec[] = acrossFirst
					? [
							[to[0] - Math.sign(dx) * cut, at[1]],
							[to[0], at[1] + Math.sign(dy) * cut],
						]
					: [
							[at[0], to[1] - Math.sign(dy) * cut],
							[at[0] + Math.sign(dx) * cut, to[1]],
						];
				for (const next of [...corner, to]) {
					const far = Math.hypot(next[0] - at[0], next[1] - at[1]);
					const parts = Math.max(Math.ceil(far / pitch), 1);
					for (let i = 0; i < parts && far > 0.01; i++) {
						spots.push([lerp(at[0], next[0], i / parts), lerp(at[1], next[1], i / parts)]);
					}
					at = next;
				}
			}
			spots.push(at);
			return { spots, phase };
		}
		const milling = heat.linger > 0 ? Math.round(steps * 0.42) : 0;
		const going = steps - milling;
		// Milling about: smooth loops round the hotspot that come off where the path sets out.
		const [f1, f2] = [0.5 + random() * 1.1, 0.5 + random() * 1.1];
		const [p1, p2, wide] = [random(), random(), size * heat.linger * (0.9 + random() * 3.4)];
		const milledAt = (at: TVec, t: number): TVec => {
			const far = wide * Math.sin((Math.PI * (1 - t)) / 2) ** 0.8;
			const push = pushAt(at[0] + own[0] + t * size * 3, at[1] + own[1]);
			return [
				at[0] + (Math.sin(TAU * (f1 * t + p1)) + push[0] * stray * 2) * far,
				at[1] + (Math.sin(TAU * (f2 * t + p2)) + push[1] * stray * 2) * far,
			];
		};
		const spots: TVec[] = [];
		for (let i = 0; i < milling; i++) {
			spots.push(milledAt(a, i / milling));
		}
		for (let i = 0; i <= going; i++) {
			const t = i / going;
			const x = lerp(a[0], b[0], t);
			const y = lerp(a[1], b[1], t);
			const push = pushAt(x + own[0], y + own[1]);
			const off = Math.sin(Math.PI * t) ** 0.75 * stray * (long * 0.9 + size * 2) * 1.5;
			spots.push([x + push[0] * off, y + push[1] * off]);
		}
		return { spots, phase };
	});
	// Streets keep to their grid, so only where they lead is drawn.
	return placed.spots.length === 0 || variant === "streets"
		? trails
		: trails.map(({ spots, phase }) => ({ spots: spots.map(placed.bent), phase }));
};

/**
 * Which throw one of a list has: its own by its id, so taking another away or putting them in
 * another order leaves it as it was. The ids the panel gives (`c1`, `c2`) count from 0.
 */
const throwOfId = (id: string) => {
	const counted = /^[a-z]([1-9]\d{0,2})$/.exec(id);
	return counted ? Number(counted[1]) - 1 : (seedOfText(id, 997) ?? 0) + 1000;
};

/** The most paths all the connections have together, and how many pieces each is drawn in. */
const MOST_CONNECTED = 500;
const CONNECTION_STEPS = [28, 72];

/** The lines drawn from one placed hotspot on to the next, each a bundle of paths. */
const connectionsOf = ({
	box,
	size,
	seed,
	heat,
	fieldShift,
	fieldShiftReach,
	flowShift,
}: TPatternOptions): ITrail[] => {
	const [width, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const longest = Math.max(width, tall);
	const drift = fieldShift - Math.round(fieldShift);
	const field = noiseField(seed + 67, longest / 2.5, 0, drift, fieldShiftReach);
	// Three readings side by side level out its finest bumps, which would show as corners.
	const apart = longest * 0.022;
	const land = (x: number, y: number) =>
		(field(x - apart, y - apart) + field(x, y) + field(x + apart, y + apart)) / 3;
	const placeOf = (id: string): TVec | null => {
		const point = heat.points.find((one) => one.id === id);
		return point ? [box.minX + point.x * width, box.minY + point.y * tall] : null;
	};
	const wanted = heat.connections.reduce((sum, one) => sum + one.pathCount, 0);
	const kept = Math.min(1, MOST_CONNECTED / Math.max(wanted, 1));
	const steps = clamp(
		Math.floor(MOST_STRETCHES / Math.max(wanted * kept, 1)),
		CONNECTION_STEPS[0],
		CONNECTION_STEPS[1],
	);
	return heat.connections.flatMap((one): ITrail[] => {
		const place = throwOfId(one.id);
		const stops = one.pointIds.flatMap((id) => {
			const at = placeOf(id);
			return at ? [at] : [];
		});
		// From each hotspot it goes through to the next, all but those in the same place.
		const legs = stops.slice(1).flatMap((b, leg) => {
			const a = stops[leg];
			const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
			const across: TVec = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
			return long < 1 ? [] : [{ a, b, long, across, leg }];
		});
		if (legs.length === 0) {
			return [];
		}
		// Each swings in its own time, all where they are at rest at a whole turn.
		const rest = place * 0.37;
		const swing = one.sway * 0.22 * (Math.sin(TAU * (flowShift + rest)) - Math.sin(TAU * rest));
		const pulse = { strength: one.pulseStrength, count: one.pulseCount, speed: one.pulseSpeed };
		const waves = one.waveCount * TAU;
		const pieces = Math.max(Math.round(steps / legs.length), 12);
		return Array.from({ length: Math.max(Math.round(one.pathCount * kept), 1) }, (_, path) => {
			const random = seededRandom(seed * 5227 + place * 911 + path * 53 + 7);
			const [phase, side] = [random(), near(random)];
			// Paths that keep to one line start and end at one spot.
			const loose = size * 0.7 * Math.min(one.fan * 4, 1);
			const ends = stops.map((): TVec => [near(random) * loose, near(random) * loose]);
			const offAt = (t: number, long: number, x: number, y: number) => {
				const arch = Math.sin(Math.PI * t);
				const bent =
					one.route === "curved"
						? one.bend * long * 2 * t * (1 - t)
						: one.route === "wavy"
							? one.bend * long * 0.3 * Math.sin(waves * t) * arch ** 0.35
							: one.route === "wandering"
								? (land(x + longest * (place * 3.7 + side * one.fan * 0.2), y) - 0.5) *
									one.bend *
									long *
									2.2 *
									arch ** 1.3
								: 0;
				return bent + swing * long * arch + side * one.fan * long * 0.3 * arch ** 0.8;
			};
			const spots = legs.flatMap(({ a, b, long, across, leg }, nth) =>
				Array.from({ length: pieces + 1 }, (_, i): TVec => {
					const t = i / pieces;
					const [x, y] = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
					const off = offAt(t, long, x - box.minX, y - box.minY);
					const [from, to] = [ends[leg], ends[leg + 1]];
					return [
						x + across[0] * off + lerp(from[0], to[0], t),
						y + across[1] * off + lerp(from[1], to[1], t),
					];
				}).slice(nth === 0 ? 0 : 1),
			);
			return { spots, phase: one.isInStep ? 0 : phase, pulse };
		});
	});
};

interface IHeat {
	/** How hot a place is, from 0 to 1. */
	at: (x: number, y: number) => number;
}

/** How much passes near every place: the paths' lengths laid on a grid, spread out and levelled. */
const heatOf = ({ box, heat }: TPatternOptions, trails: ITrail[]): IHeat => {
	const [width, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const step = Math.max(width, tall) / 220;
	const pad = 12;
	const columns = Math.ceil(width / step) + pad * 2;
	const rows = Math.ceil(tall / step) + pad * 2;
	let values = new Float64Array(columns * rows);
	const place = (x: number, y: number) => [
		(x - box.minX) / step + pad - 0.5,
		(y - box.minY) / step + pad - 0.5,
	];
	for (const { spots } of trails) {
		for (let i = 1; i < spots.length; i++) {
			const [ax, ay] = spots[i - 1];
			const [bx, by] = spots[i];
			const long = Math.hypot(bx - ax, by - ay);
			const parts = Math.max(Math.ceil(long / step), 1);
			for (let part = 0; part < parts; part++) {
				const t = (part + 0.5) / parts;
				const [gx, gy] = place(lerp(ax, bx, t), lerp(ay, by, t));
				const [c, r] = [Math.floor(gx), Math.floor(gy)];
				if (c < 0 || r < 0 || c >= columns - 1 || r >= rows - 1) {
					continue;
				}
				// Shared among the four places round it, so it moves smoothly as the path does.
				const [u, v, much] = [gx - c, gy - r, long / parts / step];
				values[r * columns + c] += much * (1 - u) * (1 - v);
				values[r * columns + c + 1] += much * u * (1 - v);
				values[(r + 1) * columns + c] += much * (1 - u) * v;
				values[(r + 1) * columns + c + 1] += much * u * v;
			}
		}
	}
	const reach = (heat.reach * Math.min(width, tall)) / step;
	for (let pass = 0; pass < 3; pass++) {
		values = spreadOut(values, columns, rows, reach);
	}
	const read = (x: number, y: number) => {
		const [gx, gy] = place(x, y);
		const c = clamp(Math.floor(gx), 0, columns - 2);
		const r = clamp(Math.floor(gy), 0, rows - 2);
		const [u, v] = [clamp(gx - c, 0, 1), clamp(gy - r, 0, 1)];
		const at = r * columns + c;
		return lerp(
			lerp(values[at], values[at + 1], u),
			lerp(values[at + columns], values[at + columns + 1], u),
			v,
		);
	};
	// The hottest is what nearly all of the paths' own places are cooler than.
	const along = trails
		.flatMap(({ spots }) => spots.filter((_, i) => i % 3 === 0).map(([x, y]) => read(x, y)))
		.sort((one, other) => one - other);
	const hottest = Math.max(along[Math.floor(along.length * 0.97)] ?? 0, 1e-9);
	return {
		at: (x, y) => clamp((Math.max(read(x, y), 0) / hottest) ** heat.contrast * heat.exposure, 0, 1),
	};
};

/** Every value shared out over those within `reach` of it, across and then down. */
const spreadOut = (values: Float64Array, columns: number, rows: number, reach: number) => {
	const whole = Math.floor(reach);
	const part = reach - whole;
	const share = 1 / (whole * 2 + 1 + part * 2);
	const along = (from: Float64Array, lines: number, count: number, next: number, line: number) => {
		const to = new Float64Array(from.length);
		for (let l = 0; l < lines; l++) {
			const start = l * line;
			const at = (i: number) => (i < 0 || i >= count ? 0 : from[start + i * next]);
			let sum = 0;
			for (let i = -whole; i <= whole; i++) {
				sum += at(i);
			}
			for (let i = 0; i < count; i++) {
				to[start + i * next] = (sum + part * (at(i - whole - 1) + at(i + whole + 1))) * share;
				sum += at(i + whole + 1) - at(i - whole);
			}
		}
		return to;
	};
	return along(along(values, rows, columns, 1, columns), columns, rows, columns, 1);
};

/** What lies under the paths: their heat in bands, squares or hexagons, each step a shape. */
const groundOf = (
	options: TPatternOptions,
	ground: TPatternOptions["heat"]["grounds"][number],
	heat: IHeat,
	colorAt: (share: number) => string,
	groupId: string,
): TShape[] => {
	const { box, colors } = options;
	if (ground.style === "none" || ground.strength === 0) {
		return [];
	}
	const steps = Math.round(ground.steps);
	const [width, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const colorOf = (step: number) =>
		mixColors(
			colors[0],
			colorAt((step - 0.5) / steps),
			ground.strength * Math.min((step / steps) ** 0.95 * 1.25, 1),
		);
	const shapeOf = (
		step: number,
		parts: { points: TPoint[]; edges: TEdge[] },
		surfaces: Record<string, null> = {},
	) =>
		newShape({
			name: `Ground ${step}`,
			groupId,
			points: parts.points,
			edges: parts.edges,
			surfaces,
			origin: middleOf(box),
			fill: { kind: "solid", color: colorOf(step) },
			stroke: NO_STROKE,
		} as Partial<TShape>);
	if (ground.style === "bands") {
		const step = Math.max(width, tall) / 110;
		const columns = Math.ceil(width / step) + 2;
		const rows = Math.ceil(tall / step) + 2;
		const values = new Float64Array((columns + 1) * (rows + 1));
		const at = (column: number, row: number): TVec => [
			clamp(box.minX + ((column - 1) * width) / (columns - 2), box.minX, box.maxX),
			clamp(box.minY + ((row - 1) * tall) / (rows - 2), box.minY, box.maxY),
		];
		for (let row = 0; row <= rows; row++) {
			for (let column = 0; column <= columns; column++) {
				// Nothing past the box, so every band is a closed area.
				const isPast = row === 0 || column === 0 || row === rows || column === columns;
				values[row * (columns + 1) + column] = isPast ? -1 : heat.at(...at(column, row));
			}
		}
		return Array.from({ length: steps }, (_, i) => i + 1).flatMap((level) => {
			const lines = contourLines({ columns, rows, values, at }, (level - 0.7) / steps);
			const outlines = lines.filter((line) => line.isClosed).map((line) => line.spots);
			if (outlines.length === 0) {
				return [];
			}
			const parts = outlinesParts(outlines, numberedIds("g"));
			// Inside an even number of rings it's cooler again: a hollow, kept empty.
			const hollows = outlines.flatMap((outline, i) => {
				const around = outlines.filter(
					(other, j) => j !== i && isInsideOutline(other, outline[0]),
				).length;
				return around % 2 === 1 ? [[surfaceKeyOf(parts.edgesOfCells[i]), null] as const] : [];
			});
			return [shapeOf(level, parts, Object.fromEntries(hollows))];
		});
	}
	const across = Math.max(ground.cellSize, Math.sqrt((width * tall) / 3000), 4);
	const byStep = Array.from({ length: steps + 1 }, () => [] as TVec[][]);
	const add = (outline: TVec[], x: number, y: number) => {
		const step = Math.min(Math.ceil(heat.at(x, y) * steps - 0.3), steps);
		if (step > 0) {
			byStep[step].push(outline);
		}
	};
	const room = across * (1 - ground.cellGap);
	if (ground.style === "squares") {
		const [columns, rows] = [
			Math.max(Math.round(width / across), 1),
			Math.max(Math.round(tall / across), 1),
		];
		const [w, h] = [width / columns, tall / rows];
		const [gx, gy] = [(w * (1 - room / across)) / 2, (h * (1 - room / across)) / 2];
		for (let row = 0; row < rows; row++) {
			for (let column = 0; column < columns; column++) {
				const [x, y] = [box.minX + column * w, box.minY + row * h];
				add(
					[
						[x + gx, y + gy],
						[x + w - gx, y + gy],
						[x + w - gx, y + h - gy],
						[x + gx, y + h - gy],
					],
					x + w / 2,
					y + h / 2,
				);
			}
		}
	} else {
		const radius = across / Math.sqrt(3);
		for (let row = 0; row * radius * 1.5 - radius < tall; row++) {
			for (let column = 0; column * across - across / 2 < width; column++) {
				const x = box.minX + column * across + (row % 2 === 0 ? 0 : across / 2);
				const y = box.minY + row * radius * 1.5;
				const outline = withinBox(
					regularOutline([x, y], (radius * room) / across, 6, Math.PI / 6),
					box,
				);
				if (outline.length >= 3) {
					add(outline, clamp(x, box.minX, box.maxX), clamp(y, box.minY, box.maxY));
				}
			}
		}
	}
	return byStep.flatMap((outlines, step) => {
		if (outlines.length === 0) {
			return [];
		}
		const parts = outlinesParts(outlines, numberedIds("g"));
		return [withGapsEmpty(shapeOf(step, parts), parts.edgesOfCells)];
	});
};

/** Points and lines gathered for one shape, each line with its own colour and width. */
const gatherer = (prefix: string) => {
	const idOf = numberedIds(prefix);
	const points: TPoint[] = [];
	const lines: { step: number; edge: TEdge }[] = [];
	const pointAt = ([x, y]: TVec) => {
		const id = idOf();
		points.push({ id, x, y, isDot: false, cornerRadius: null });
		return id;
	};
	return {
		pointAt,
		join: (a: string, b: string, step: number, color: string, width: number) => {
			lines.push({
				step,
				edge: { id: idOf(), a, b, handleA: null, handleB: null, color, width, isHidden: false },
			});
		},
		/** The parts, the coolest first, so the hottest is drawn over the rest. */
		parts: () => ({
			points,
			edges: lines.sort((one, other) => one.step - other.step).map(({ edge }) => edge),
		}),
	};
};

export const heatmapIn = (options: TPatternOptions): IPatternMade => {
	const { box, colors, heat, flowShift, lineWidth, lineStyle } = options;
	const group = makeGroup("Heat map");
	const trails = [...trailsOf(options), ...connectionsOf(options)];
	const field = heatOf(options, trails);
	const marks = markColorsOf(colors);
	// The coolest is halfway to the backdrop, so paths come out of the dark.
	const ramp = [mixColors(colors[0], marks[0], 0.45), ...marks];
	const colorAt = (share: number) => rampOf(ramp, share);
	const own = options.lineColor;
	const isInside = ([x, y]: TVec) =>
		x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY;

	const drawn = gatherer("p");
	const lineScale = Math.max(lineWidth, 0.1);
	const [dashed, gapped] =
		lineStyle === "solid"
			? [0, 0]
			: lineStyle === "dashed"
				? [lineScale * 5 * options.lineDashScale, lineScale * 4 * options.lineGapScale]
				: [0.01, lineScale * 3 * options.lineGapScale];
	// All the paths together are miles long: dashes too fine to count are drawn further apart.
	const length = trails.reduce(
		(sum, { spots }) =>
			sum +
			spots.reduce(
				(all, [x, y], i) =>
					i === 0 ? 0 : all + Math.hypot(x - spots[i - 1][0], y - spots[i - 1][1]),
				0,
			),
		0,
	);
	const wider = Math.max(length / Math.max(dashed + gapped, 0.01) / MOST_DASHES, 1);
	const [dash, gap] =
		lineStyle === "dotted" ? [dashed, gapped * wider] : [dashed * wider, gapped * wider];
	const swellOf = (share: number) => 1 + heat.swell * share ** 1.5;
	const ownPulse = { strength: heat.pulseStrength, count: Math.round(heat.pulseCount), speed: 1 };
	for (const { spots, phase, pulse = ownPulse } of trails) {
		const heats = spots.map(([x, y], i) => {
			const base = field.at(x, y);
			if (pulse.strength === 0) {
				return base;
			}
			const share = i / (spots.length - 1);
			const along = (pulse.speed < 0 ? 1 - share : share) * Math.round(pulse.count);
			// A comet: brightest at its head, its tail trailing off behind.
			const behind = (((phase - along + flowShift * Math.abs(pulse.speed)) % 1) + 1) % 1;
			const beat = Math.exp(-behind * 7) * Math.min((1 - behind) * 12, 1);
			return clamp(base * (1 - pulse.strength * 0.75) + beat * pulse.strength, 0, 1);
		});
		const stepOf = (i: number) => Math.round(((heats[i - 1] + heats[i]) / 2) * (PATH_STEPS - 1));
		const line = (from: string, to: string, step: number) => {
			const share = step / (PATH_STEPS - 1);
			drawn.join(from, to, step, colorAt(share), lineScale * swellOf(share));
		};
		if (dash === 0) {
			let last: string | null = null;
			for (let i = 1; i < spots.length; i++) {
				const shown = withinSides(spots[i - 1], spots[i], box);
				if (!shown) {
					last = null;
					continue;
				}
				const from: string = last ?? drawn.pointAt(shown[0]);
				const to = drawn.pointAt(shown[1]);
				line(from, to, stepOf(i));
				last = isInside(spots[i]) ? to : null;
			}
			continue;
		}
		// Dashes are laid along the whole path, so they run on where its colour changes.
		const whole = dash + gap;
		let travelled = ((((phase - options.lineDashOffset) % 1) + 1) % 1) * whole;
		for (let i = 1; i < spots.length; i++) {
			const [a, b] = [spots[i - 1], spots[i]];
			const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
			const at = (far: number): TVec => [
				lerp(a[0], b[0], far / (long || 1)),
				lerp(a[1], b[1], far / (long || 1)),
			];
			for (let start = -travelled; start < long; start += whole) {
				const [from, to] = [Math.max(start, 0), Math.min(start + dash, long)];
				const shown = to > from ? withinSides(at(from), at(to), box) : null;
				if (shown) {
					line(drawn.pointAt(shown[0]), drawn.pointAt(shown[1]), stepOf(i));
				}
			}
			travelled = (travelled + long) % whole;
		}
	}

	const places = trails.flatMap(({ spots }) => spots);
	const speckParts = heat.specks.map((lot) => {
		const place = throwOfId(lot.id);
		const specks = gatherer("s");
		const spread = lot.spread * Math.min(box.maxX - box.minX, box.maxY - box.minY) * 0.45;
		for (let speck = 0; speck < Math.round(lot.count) && places.length > 0; speck++) {
			const random = seededRandom(options.seed * 9973 + place * 7349 + speck * 17 + 3);
			const from = places[Math.floor(random() * places.length)];
			// Most lie close by, a few far off.
			const [turn, far] = [random() * TAU, random() ** 2.2 * spread];
			const at: TVec = [from[0] + Math.cos(turn) * far, from[1] + Math.sin(turn) * far];
			const varies = 1 + near(random) * lot.variation;
			const pace = 1 + Math.floor(random() * 3);
			const flicker = 0.5 + 0.5 * Math.cos(TAU * (flowShift * pace + random()));
			if (!isInside(at)) {
				continue;
			}
			const share = clamp(field.at(...at) * 0.9 + near(random) * 0.12, 0, 1);
			const shown = lot.size * varies * (1 - lot.twinkle * flicker) * (0.7 + share * 0.6);
			const isStreak = options.markShape === "strip";
			// A streak is as much thinner as it's longer, so it weighs what a dot does.
			const width = Math.round(shown * (isStreak ? 0.5 : 1) * 4) / 4;
			if (width <= 0) {
				continue;
			}
			const step = Math.round(share * (SPECK_STEPS - 1));
			// A streak lies along the way out from its path; a dot is a line too short to see.
			const long = isStreak ? shown * 2.5 : 0.01;
			const end: TVec = [at[0] + Math.cos(turn) * long, at[1] + Math.sin(turn) * long];
			specks.join(
				specks.pointAt(at),
				specks.pointAt(end),
				step,
				colorAt(step / (SPECK_STEPS - 1)),
				width,
			);
		}
		return specks.parts();
	});

	const glow = {
		enabled: heat.glowStrength > 0 && heat.glowReach > 0,
		color: null,
		radius: heat.glowReach,
		strength: heat.glowStrength,
	};
	const ends =
		options.lineEnds === "flat" ? "butt" : options.lineEnds === "square" ? "square" : "round";
	const linesOf = (
		name: string,
		parts: { points: TPoint[]; edges: TEdge[] },
		cap: "butt" | "square" | "round",
		opacity: number,
		lineColor: string | null,
	) =>
		parts.edges.length > 0
			? [
					newShape({
						name,
						groupId: group.id,
						points: parts.points,
						edges: lineColor
							? parts.edges.map((edge) => ({ ...edge, color: lineColor }))
							: parts.edges,
						origin: middleOf(box),
						fill: null,
						stroke: {
							enabled: true,
							paint: ownLinePaint(options, { kind: "solid", color: marks[marks.length - 1] }),
							width: lineScale,
							cap,
							join: "round",
							dashLength: 0,
							dashGap: 0,
							dashOffset: 0,
							trimStart: 0,
							trimEnd: 1,
							widthProfile: [],
						},
						// The specks are too small for a glow of their own to show, and it costs as much as the paths'.
						...(name === "Paths" && { glow }),
						opacity,
					} as Partial<TShape>),
				]
			: [];
	return {
		shapes: [
			backdropOf(options, group.id),
			...heat.grounds.flatMap((one) => groundOf(options, one, field, colorAt, group.id)),
			...speckParts.flatMap((parts) =>
				linesOf("Specks", parts, options.markShape === "square" ? "square" : "round", 1, null),
			),
			...linesOf(
				"Paths",
				drawn.parts(),
				lineStyle === "dotted" ? "round" : ends,
				options.lineOpacity,
				own,
			),
		],
		groups: [group],
	};
};
