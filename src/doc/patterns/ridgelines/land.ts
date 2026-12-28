import { clamp, hundredths, lerp, mod, seededRandom, smoothstep, TAU } from "#/lib/math";

import type { TPattern } from "../patternSchema";

import { isPlain, landformsOf, landViewOf, tallestOf } from "./landforms";
import {
	type IGround,
	type ILine,
	type IPlaces,
	type IRound,
	type ISeen,
	type ISpot,
	type IStillLine,
	LEAST_STEP,
	MOST_LINES,
	MOST_PLACES,
	spaceNoise,
	type TStretch,
} from "./ridgelineParts";
import { lineWavesOf } from "./ridgelineWaves";

/** The land's lines, from the farthest to the nearest, as `flowShift` has the view over it. */
export const landOf = (options: TPattern): { lines: ILine[]; places: IPlaces } => {
	const { box, ridgelines: land, flowShift } = options;
	const view = landViewOf(options);
	const { width, height, shorter, left, right, top, bottom, far } = view;
	// A power of two, so curves can be joined two by two. It goes by the box and nothing that moves.
	const across = Math.min(2 ** Math.ceil(Math.log2(Math.max(width / LEAST_STEP, 8))), MOST_PLACES);
	const step = (right - left) / across;
	const places: IPlaces = {
		xs: Array.from({ length: across + 1 }, (_, i) => hundredths(lerp(left, right, i / across))),
		step,
		finest: Math.max((width / across) * 2.2, width * 0.004),
	};

	const many = clamp(Math.round(options.count), 1, MOST_LINES);
	// One line more than show at rest: while the view moves on, one comes in as one goes out.
	const slots = many + 1;
	// How many lines the view has moved on; whatever is all but a whole line on counts as that.
	const travelled = isWaved(options) ? 0 : flowShift * slots;
	const nearest = Math.round(travelled);
	const moved = Math.abs(travelled - nearest) < 1e-6 ? nearest : travelled;
	const whole = Math.floor(moved);
	const part = moved - whole;

	// Where a line passes under the bottom edge: from there on it lies down unseen. Where the land
	// ends in the picture, it runs out little by little.
	const under = (box.maxY - top) / (bottom - top);
	const sinksFrom = under >= 1 ? 0.72 : clamp((under * far) / (1 + under * (far - 1)), 0.72, 0.96);
	const { heightAt, windAt } = heightsOf(options, { many, moved });
	const tallest = tallestOf(options);
	const trembleAt = tremblesOf(options);
	const isWhole = land.backWidth === 1;
	const lines: ILine[] = [];

	for (let slot = part === 0 ? 1 : 0; slot <= many; slot++) {
		// The farthest waits at the horizon while it comes in, and the nearest in front while it goes.
		const place = slot + part;
		const along = many === 1 ? 0.5 : clamp((place - 1) / (many - 1), 0, 1);
		const distance = view.distanceAt(along);
		const scale = view.scaleAt(along);
		const label = mod(slot - whole, slots);
		const shown = Math.min(place, slots - place, 1);
		const base = lerp(top, bottom, along / distance);
		const rise = tallest * 0.7 * shorter * scale;
		const gap = many === 1 ? shorter : ((bottom - top) * far) / distance ** 2 / (many - 1);
		// It comes up out of the flat at the back, from nothing while it comes in so the skyline never
		// jumps, and lies down again before it goes in front.
		const lifted =
			many === 1
				? 1
				: smoothstep(-2 / many, 0.1, along) *
					Math.min(place, 1) *
					(isWaved(options) ? 1 : 1 - smoothstep(sinksFrom, 1, along));
		const at = { turn: (label / slots) * TAU, front: (mod(-moved, slots) / slots) * TAU };
		const down = along / distance;
		const narrower = view.widthAt(down);
		const heights = heightAt(at, { label, along, down, scale, narrower, places });
		const swing = land.tremble * shorter * 0.014 * scale * shown;
		const trembles = swing === 0 ? null : trembleAt(label, scale, places);
		const ys = new Float64Array(heights.length);

		for (let i = 0; i < ys.length; i++) {
			heights[i] *= lifted;
			const off = (2 * i) / (ys.length - 1) - 1;
			const bowed = land.horizonCurve * off * off * height * 0.25;
			ys[i] = base + bowed - heights[i] * rise - (trembles ? trembles[i] * swing : 0);
		}

		const middle = box.minX + width * 0.5 - windAt(at) * options.size * scale;
		const apart = ((right - left) / Math.max(land.crossLineCount, 1)) * scale;
		const cut = isWhole ? 0 : ((1 - narrower) / 2) * across;
		const span: TStretch = [cut, across - cut];
		lines.push({ along, shown, base, rise, gap, heights, ys, span, crossings: { middle, apart } });
	}

	return { lines, places };
};

/** Where the land ends in the sky at a place across the page, both in px: the box's foot beside it. */
export const skylineOf = (options: TPattern) => {
	const { lines, places } = landOf(options);
	const tops = places.xs.map((_, i) =>
		Math.min(
			...lines.filter(({ span: [from, to] }) => i >= from && i <= to).map(({ ys }) => ys[i]),
		),
	);

	return (x: number) => {
		const top = tops[Math.round((x - places.xs[0]) / places.step)] ?? options.box.maxY;

		return Number.isFinite(top) ? top : options.box.maxY;
	};
};

/** Whether its lines stay where they are, each with waves running along it. */
const isWaved = ({ variant }: Pick<TPattern, "variant">) => variant === "waves";

/**
 * Each style's land: how high it is at a place, from 0 to about 1. Massif and Crater have none:
 * they're a plain, and what rises from it are their landforms. Waves have lines instead, each with
 * its own (`lineWavesOf()`).
 */
const LANDS: Partial<Record<string, (spot: ISpot, ground: IGround) => number>> = {
	// Mountains side by side from edge to edge, with passes and plains between.
	range: ({ rough, lieAt }, { spread }) => {
		const over = lieAt(0.34, 50) + lieAt(0.8, 20) * 0.4 - (0.35 - spread * 0.95);
		const high = 1 - Math.exp(-2.2 * Math.max(over, 0));

		return (0.1 + 1.05 * smoothstep(0, 0.3, over) * high) * rough;
	},
	// Whatever rises over the sea's level, highest far from its shore; the rest is sea, and flat.
	islands: ({ rough, lieAt }, { spread }) => {
		const over = lieAt(0.42, 80) * 1.3 - (0.6 - spread * 0.95);
		const inland = 1 - Math.exp(-2.6 * Math.max(over, 0));

		return smoothstep(0, 0.3, over) * (0.12 + inland * 0.85) * (0.12 + 1.05 * rough);
	},
	// Long waves, slow up one side and quick down the other, their crests running off to one side.
	dunes: ({ along, turn, rough, lieAt }, { spread, sharpness, stray, side }) => {
		const phase = along * 1.9 + side * turn * 2 + lieAt(0.35, 0) * 2.2;
		const wave = 0.5 + 0.5 * Math.sin(phase + 0.75 * Math.sin(phase + 0.4));
		const tall = 0.35 + 0.65 * smoothstep(0.25 - spread * 0.9, 0.7 - spread * 0.5, lieAt(0.3, 40));

		return tall * wave ** (1.1 + sharpness) * 0.62 + (rough - 0.5) * 0.16 * stray;
	},
	// A flat floor that winds between two heights.
	valley: ({ beside, rough }, { spread }) => {
		const floor = 0.05 + 0.5 * (1 - spread);

		return smoothstep(floor, floor + 0.75, Math.abs(beside)) * (0.3 + 0.8 * rough);
	},
};

let stillKept: { key: string; lines: Map<number, Partial<IStillLine>> } | null = null;

/**
 * What's kept of each line in waves, by its number, while nothing but the waves moves: all of a
 * land's settings but how far they've run, and its colors, are the same as last time. The lines of
 * any other land move on over it, so nothing of them is.
 */
const stillLinesOf = (options: TPattern) => {
	if (!isWaved(options)) {
		return null;
	}

	const key = JSON.stringify({ ...options, flowShift: 0, colors: null });

	if (stillKept?.key !== key) {
		stillKept = { key, lines: new Map() };
	}

	const { lines } = stillKept;

	return (label: number) => {
		const line = lines.get(label) ?? {};
		lines.set(label, line);

		return line;
	};
};

/** How many layers the land's roughness has at most, and how each goes round as the land drifts. */
const ROUGH_LAYERS = 6;

const DRIFT_PACES = [1, -1, 2, -3, 2, -1];

/** Gives the heights of a line's places, from 0 to about 1. */
const heightsOf = (options: TPattern, { many, moved }: { many: number; moved: number }) => {
	const { box, seed, ridgelines: land, stray } = options;
	const noise = spaceNoise(seed);
	const random = seededRandom(seed * 7919 + 5);
	const landAt = LANDS[options.variant];
	const cx = (box.minX + box.maxX) / 2;
	const { left, right } = landViewOf(options);
	const further = isPlain(options.variant) ? 0 : land.landShift;
	const half = (right - left) / 2;
	const size = Math.max(options.size, 2);
	// How far round the cylinder a turn goes: little for lines much alike, far for each its own.
	const round = 0.55 * 18 ** (1 - land.likeness);
	const wide = Math.min(round, 0.9);
	const gain = 0.62 * stray ** 0.8;

	// How the dunes run comes after sixteen others of a seed's throws.
	for (let i = 0; i < 16; i++) {
		random();
	}

	const ground: IGround = {
		spread: land.spread,
		sharpness: land.sharpness,
		stray,
		side: random() < 0.5 ? -1 : 1,
	};
	// Drifting, each layer goes round a circle of its own at a whole pace, back at a whole turn.
	const drift = mod(options.fieldShift, 1);
	const drifts = DRIFT_PACES.map((pace, layer) => {
		const start = layer * 1.9;
		const angle = start + TAU * pace * drift;
		const reach = drift === 0 ? 0 : options.fieldShiftReach;

		return [
			reach * (Math.cos(angle) - Math.cos(start)),
			reach * (Math.sin(angle) - Math.sin(start)),
		];
	});

	const soft = 0.09 * (1 - land.sharpness);

	/** The land's roughness at a place, from 0 to 1, without the layers too fine to draw there. */
	const roughAt = (x: number, y: number, z: number, fineness: number) => {
		let sum = 0;
		let whole = 0;
		let strength = 1;

		for (let layer = 0; layer < ROUGH_LAYERS; layer++) {
			const fine = 2 ** layer;
			const kept = layer === 0 ? 1 : smoothstep(1, 2.4, fineness / fine);

			if (kept <= 0 || strength < 0.004) {
				break;
			}

			const [dx, dy] = drifts[layer];
			const one = noise(
				x * fine + layer * 31.7 + dx,
				y * fine + layer * 17.3 + dy,
				z * fine + layer * 7.1,
			);
			// Rounded, or folded into a ridge, its edge the keener the sharper the land.
			const ridge = 0.62 - (Math.sqrt(one * one + soft * soft) - soft) * 2.1;
			sum += lerp(one * 1.25, ridge, land.sharpness) * strength * kept;
			whole += strength * kept;
			strength *= gain;
		}

		return clamp(0.5 + (sum / whole) * 0.85, 0, 1.15);
	};

	const windsAt = (turn: number) =>
		noise(3.3, Math.cos(turn) * 0.75 + 9, Math.sin(turn) * 0.75) * 2.4 * land.winding;
	const [slowX, slowY] = drifts[0];

	const windAt = (at: IRound) => windsAt(at.turn + further) - windsAt(at.front + further);
	const front = (mod(-moved, many + 1) / (many + 1)) * TAU;
	const raise = landformsOf(options, {
		many,
		moved,
		wound: windsAt(front + further) - windsAt(further),
	});
	const own = options.height / tallestOf(options);
	const stillOf = stillLinesOf(options);
	const wavesOf = isWaved(options)
		? lineWavesOf(options, noise, { many, drift: [slowX, slowY], deep: (2 * half) / size })
		: null;
	const heightAt = (at: IRound, seen: ISeen) => {
		const { label, down, scale, places } = seen;
		const { xs, finest } = places;
		const heights = new Float64Array(xs.length);
		const turn = at.turn + further;
		const cos = Math.cos(turn);
		const sin = Math.sin(turn);
		const apart = size * scale;
		const wind = windAt(at);

		for (let i = 0; landAt && i < xs.length; i++) {
			const along = (xs[i] - cx) / apart + wind;
			heights[i] =
				own *
				landAt(
					{
						beside: (xs[i] - cx) / (half * scale) + wind * 0.35,
						turn,
						along,
						rough: roughAt(along, cos * round, sin * round, apart / finest),
						lieAt: (wider, from) =>
							noise(
								(along + slowX * 0.7) * wider + from,
								cos * wide + slowY * 0.7 * wider,
								sin * wide,
							),
					},
					ground,
				);
		}

		const broad = half * seen.narrower;
		const waves = wavesOf?.({ label, along: seen.along, half: broad / apart });
		const still = stillOf?.(label);
		const swells = waves ? new Float64Array(xs.length) : null;

		if (waves && swells && still) {
			const ats = Float64Array.from(xs, (x) => (x - cx) / apart + wind);
			still.roughs ??= Float64Array.from(xs, (_, i) =>
				stray > 0 ? roughAt(ats[i], cos * round, sin * round + 5.3, apart / finest) : 0.5,
			);
			still.shares ??= waves.sharesOf(Float64Array.from(xs, (x) => (x - cx) / broad));
			const rises = new Float64Array(xs.length);
			waves.fill({ ats, roughs: still.roughs, shares: still.shares }, rises, swells);

			for (let i = 0; i < xs.length; i++) {
				heights[i] = own * rises[i];
			}
		}

		// It's asked at the same places in the same order each time, so what it was goes by that.
		const answers = still?.asked;
		const asked: number[] = [];
		let next = 0;
		raise(heights, {
			xs,
			down,
			apart,
			finest,
			wind,
			swells,
			// Its peaks stay as they are while the land is looked at farther on.
			roughAt: (along, fineness) => {
				if (answers) {
					return answers[next++];
				}

				const rough = roughAt(
					along,
					Math.cos(at.turn) * round,
					Math.sin(at.turn) * round,
					fineness,
				);

				if (still) {
					asked.push(rough);
				}

				return rough;
			},
		});

		if (still && !answers) {
			still.asked = asked;
		}

		return heights;
	};

	return { heightAt, windAt };
};

/** Gives how a line trembles at each place, about -1 to 1: a line's own, wherever it is. */
const tremblesOf = (options: TPattern) => {
	const { seed, box, size } = options;
	const noise = spaceNoise(seed + 977);
	const stillOf = stillLinesOf(options);
	const middle = (box.minX + box.maxX) / 2;
	const shorter = Math.min(box.maxX - box.minX, box.maxY - box.minY);

	return (label: number, scale: number, { xs, finest }: IPlaces) => {
		const still = stillOf?.(label);

		if (still?.trembles) {
			return still.trembles;
		}

		const apart = Math.max(clamp(size * 0.45, shorter * 0.015, shorter * 0.09) * scale, finest * 2);
		const trembles = Float64Array.from(xs, (x) => {
			const at = (x - middle) / apart;

			return noise(at, label * 5.37 + 0.5, 0.5) + 0.5 * noise(at * 2.3, label * 5.37 + 0.5, 9.5);
		});

		if (still) {
			still.trembles = trembles;
		}

		return trembles;
	};
};
