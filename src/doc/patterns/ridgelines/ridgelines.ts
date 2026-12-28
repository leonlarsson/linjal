import { combineShapes } from "#/doc/geometry/boolean";
import { edgeIdsOfSurfaceKey, freshTopologyOf, surfaceKeyOf } from "#/doc/geometry/topology";
import { newId } from "#/doc/ids";
import { makeGroup, newShapeOf, rectShape } from "#/doc/makers";
import { RidgelinesSchema } from "#/doc/patterns/ridgelines/ridgelineSchema";
import { type TStroke } from "#/doc/schema/look";
import { type TGradientStop, type TPaint } from "#/doc/schema/paint";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { lightnessOf, mixColors, parseColor, toHex, withAlpha } from "#/lib/color";
import { clamp, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { patternStrokeOf } from "../shared/marks";
import {
	alikeness,
	backdropOf,
	circlesOf,
	type IPatternMade,
	markColorsOf,
	middleOf,
	NO_STROKE,
	numberedIds,
	rampOf,
	type TPatternOptions,
} from "../shared/parts";

import { isPlain, landformsOf, landViewOf, tallestOf, widthAtSpread } from "./landforms";
import { newOrb } from "./ridgelineSettings";
import { lineWavesOf } from "./ridgelineWaves";

/**
 * Ridgelines: a land seen from the side, drawn in level lines one in front of the other, each
 * rising where the land does and hiding what's behind it.
 *
 * Every line is one height for each place across, and all lines share those places, so where one
 * hides another is found by comparing heights. The land itself is noise on a cylinder: across the
 * picture is along it, and from back to front is round it. A view that travels on for as many
 * lines as there are is once round, back where it started, with no seam to hide.
 */

type TSettings = TPatternOptions["ridgelines"];
type TOrb = TSettings["orbs"][number];

/** How many lines are drawn at most. */
const MOST_LINES = 120;
/** How many places across a line is measured at, at most, and about how far apart in px at least. */
const MOST_PLACES = 512;
const LEAST_STEP = 2.5;
/** How many places one curve of a line can span at most. */
const LONGEST_CURVE = 32;
/** How many times finer than the places it's asked what hides what. */
const FINER = 4;

const smoothly = (from: number, to: number, value: number) => {
	const t = clamp((value - from) / (to - from), 0, 1);

	return t * t * (3 - 2 * t);
};

/** To a hundredth of a px, and never a zero with a minus sign. */
const rounded = (value: number) => Math.round(value * 100) / 100 + 0;

/** Smooth noise in space from a seed: about -1 to 1, 0 on average, its bumps 1 apart. */
const spaceNoise = (seed: number) => {
	const random = seededRandom(seed * 48271 + 11);
	const SIDE = 256;
	const order = Array.from({ length: SIDE }, (_, i) => i);

	for (let i = SIDE - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[order[i], order[j]] = [order[j], order[i]];
	}

	const dealt = Uint8Array.from({ length: SIDE * 2 }, (_, i) => order[i % SIDE]);
	const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
	// How far a place lies along the way one of twelve corners leans.
	const lean = (corner: number, x: number, y: number, z: number) => {
		const way = corner % 12;
		const u = way < 8 ? x : y;
		const v = way < 4 ? y : way === 8 || way === 9 ? x : z;

		return ((way & 1) === 0 ? u : -u) + ((way & 2) === 0 ? v : -v);
	};

	return (x: number, y: number, z: number) => {
		const fx = Math.floor(x);
		const fy = Math.floor(y);
		const fz = Math.floor(z);
		const ix = fx & (SIDE - 1);
		const iy = fy & (SIDE - 1);
		const iz = fz & (SIDE - 1);
		const dx = x - fx;
		const dy = y - fy;
		const dz = z - fz;
		const tx = fade(dx);
		const ty = fade(dy);
		const a = dealt[ix] + iy;
		const b = dealt[ix + 1] + iy;
		const aa = dealt[a] + iz;
		const ab = dealt[a + 1] + iz;
		const ba = dealt[b] + iz;
		const bb = dealt[b + 1] + iz;
		const near = lerp(
			lerp(lean(dealt[aa], dx, dy, dz), lean(dealt[ba], dx - 1, dy, dz), tx),
			lerp(lean(dealt[ab], dx, dy - 1, dz), lean(dealt[bb], dx - 1, dy - 1, dz), tx),
			ty,
		);
		const far = lerp(
			lerp(lean(dealt[aa + 1], dx, dy, dz - 1), lean(dealt[ba + 1], dx - 1, dy, dz - 1), tx),
			lerp(
				lean(dealt[ab + 1], dx, dy - 1, dz - 1),
				lean(dealt[bb + 1], dx - 1, dy - 1, dz - 1),
				tx,
			),
			ty,
		);

		return lerp(near, far, fade(dz));
	};
};

/** One line: where it is between the back (0) and the front (1), and its height at each place. */
interface ILine {
	/** How far it is from the back: the farthest that's whole at 0, the nearest at 1. */
	along: number;
	/** How much of it shows: a line comes in at the back and goes out at the front. */
	shown: number;
	/** Where it lies where the land is flat, in px down the page, and how high its peaks can be. */
	base: number;
	rise: number;
	/** How far it is there to the next line, in px. */
	gap: number;
	/** Its height over the flat at each place, as a share of `rise`. */
	heights: Float64Array;
	/** Where that puts it, in px down the page. */
	ys: Float64Array;
	/** Where along the places it begins and ends: the back of the land may be narrower. */
	span: TStretch;
	/** Where the lines that cross it do: the one in the middle's place across, and how far apart. */
	crossings: { middle: number; apart: number };
}

/** The places across that every line is measured at. */
interface IPlaces {
	xs: number[];
	step: number;
	/** The finest thing worth drawing, in px: a finer one would only look like noise. */
	finest: number;
}

export const ridgelinesIn = (options: TPatternOptions): IPatternMade => {
	const { box } = options;
	const group = makeGroup("Ridgelines");
	const inside = makeGroup("Land", { parentId: group.id, isClipped: true });
	const { lines, places } = landOf(options);
	const edge = rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Edge",
		fill: null,
		stroke: { ...NO_STROKE },
	} as Partial<TShape>);
	const drawn = [...orbsOf(options), ...drawnLand(options, lines, places)];

	return {
		shapes: [
			skyOf(options, group.id),
			...[edge, ...drawn].map((shape) => ({ ...shape, groupId: inside.id })),
		],
		groups: [group, inside],
	};
};

/** The land's lines, from the farthest to the nearest, as `flowShift` has the view over it. */
const landOf = (options: TPatternOptions): { lines: ILine[]; places: IPlaces } => {
	const { box, ridgelines: land, flowShift } = options;
	const view = landViewOf(options);
	const { width, height, shorter, left, right, top, bottom, far } = view;
	// A power of two, so curves can be joined two by two. It goes by the box and nothing that moves.
	const across = Math.min(2 ** Math.ceil(Math.log2(Math.max(width / LEAST_STEP, 8))), MOST_PLACES);
	const step = (right - left) / across;
	const places: IPlaces = {
		xs: Array.from({ length: across + 1 }, (_, i) => rounded(lerp(left, right, i / across))),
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
				: smoothly(-2 / many, 0.1, along) *
					Math.min(place, 1) *
					(isWaved(options) ? 1 : 1 - smoothly(sinksFrom, 1, along));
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
export const skylineOf = (options: TPatternOptions) => {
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

/** How far round the land a line lies, and how far the nearest does. */
interface IRound {
	turn: number;
	front: number;
}

/** Where on the page a line is: how far down the land, and how large things are there. */
interface ISeen {
	/** Which line it is, and how far from the back. */
	label: number;
	along: number;
	down: number;
	scale: number;
	/** How wide the land is there, as a share of its front. */
	narrower: number;
	places: IPlaces;
}

/** A place on the land, as its style sees it. */
interface ISpot {
	/** Where on the land it is, from the middle: 1 is half the land's width as seen halfway down it. */
	beside: number;
	/** How far round the land it lies, and how far along it, in peaks. */
	turn: number;
	along: number;
	/** How rough it is there, from 0 to about 1. */
	rough: number;
	/** The lie of the land, about -1 to 1: how high it is over so many peaks, the same nearby. */
	lieAt: (wider: number, from: number) => number;
}

/** What a style's land is made with, thrown once for all of it. */
interface IGround {
	spread: number;
	sharpness: number;
	stray: number;
	/** Whether its long waves run off to the left or the right. */
	side: number;
}

/** Whether its lines stay where they are, each with waves running along it. */
const isWaved = ({ variant }: Pick<TPatternOptions, "variant">) => variant === "waves";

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

		return (0.1 + 1.05 * smoothly(0, 0.3, over) * high) * rough;
	},
	// Whatever rises over the sea's level, highest far from its shore; the rest is sea, and flat.
	islands: ({ rough, lieAt }, { spread }) => {
		const over = lieAt(0.42, 80) * 1.3 - (0.6 - spread * 0.95);
		const inland = 1 - Math.exp(-2.6 * Math.max(over, 0));

		return smoothly(0, 0.3, over) * (0.12 + inland * 0.85) * (0.12 + 1.05 * rough);
	},
	// Long waves, slow up one side and quick down the other, their crests running off to one side.
	dunes: ({ along, turn, rough, lieAt }, { spread, sharpness, stray, side }) => {
		const phase = along * 1.9 + side * turn * 2 + lieAt(0.35, 0) * 2.2;
		const wave = 0.5 + 0.5 * Math.sin(phase + 0.75 * Math.sin(phase + 0.4));
		const tall = 0.35 + 0.65 * smoothly(0.25 - spread * 0.9, 0.7 - spread * 0.5, lieAt(0.3, 40));

		return tall * wave ** (1.1 + sharpness) * 0.62 + (rough - 0.5) * 0.16 * stray;
	},
	// A flat floor that winds between two heights.
	valley: ({ beside, rough }, { spread }) => {
		const floor = 0.05 + 0.5 * (1 - spread);

		return smoothly(floor, floor + 0.75, Math.abs(beside)) * (0.3 + 0.8 * rough);
	},
};

/** What of a line in waves stays as it is while they run: worked out once, not for every frame. */
interface IStillLine {
	/** How rough the line is at each place, and how much of each of its waves the land takes there. */
	roughs: Float64Array;
	shares: Float64Array[];
	/** The roughness what stands on the land asked for, in the order it did. */
	asked: number[];
	trembles: Float64Array;
}

let stillKept: { key: string; lines: Map<number, Partial<IStillLine>> } | null = null;

/**
 * What's kept of each line in waves, by its number, while nothing but the waves moves: all of a
 * land's settings but how far they've run, and its colors, are the same as last time. The lines of
 * any other land move on over it, so nothing of them is.
 */
const stillLinesOf = (options: TPatternOptions) => {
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
const heightsOf = (options: TPatternOptions, { many, moved }: { many: number; moved: number }) => {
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
			const kept = layer === 0 ? 1 : smoothly(1, 2.4, fineness / fine);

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
const tremblesOf = (options: TPatternOptions) => {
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

type TRgb = [number, number, number];

const rgbOf = (color: string): TRgb => {
	const { r, g, b } = parseColor(color);

	return [r, g, b];
};
const hexOf = ([r, g, b]: TRgb) => toHex({ r, g, b, a: 1 });
const mixed = (a: TRgb, b: TRgb, t: number): TRgb => [
	lerp(a[0], b[0], t),
	lerp(a[1], b[1], t),
	lerp(a[2], b[2], t),
];

/** How many colors a run through the pattern's colors is worked out in. */
const RAMP_STEPS = 64;

/** The colors along a run of them, worked out once, since a land asks for thousands. */
const runOf = (colors: string[]) => {
	const ramp = Array.from({ length: RAMP_STEPS + 1 }, (_, i) =>
		rgbOf(rampOf(colors, i / RAMP_STEPS)),
	);

	return (share: number): TRgb => {
		const at = clamp(share, 0, 1) * RAMP_STEPS;
		const from = Math.min(Math.floor(at), RAMP_STEPS - 1);

		return mixed(ramp[from], ramp[from + 1], at - from);
	};
};

/** Whether the ground is lit towards the horizon: only one that runs from edge to edge has one. */
const hasSkyLight = ({ ridgelines: land }: TPatternOptions) =>
	land.skyLight > 0 && land.roomBeside < 0.005 && land.roomAbove > 0;

/** The ground's color at the horizon. */
const horizonOf = (options: TPatternOptions) => {
	const marks = markColorsOf(options.colors);

	return hasSkyLight(options)
		? mixColors(
				options.colors[0],
				rampOf(marks, options.ridgelines.skyLight * 0.5),
				options.ridgelines.skyLight,
			)
		: options.colors[0];
};

/** The ground, lit up towards the horizon when asked. */
const skyOf = (options: TPatternOptions, groupId: string): TShape => {
	const { colors, ridgelines: land } = options;
	const backdrop = backdropOf(options, groupId);

	if (!hasSkyLight(options)) {
		return backdrop;
	}

	return {
		...backdrop,
		fill: {
			kind: "linear",
			gradientAngle: 90,
			gradientLine: [
				[0, 0],
				[0, Math.min(land.roomAbove * 1.05, 1)],
			],
			span: "shape",
			perSurface: null,
			stops: [
				{ offset: 0, color: colors[0] },
				{ offset: 0.55, color: mixColors(colors[0], markColorsOf(colors)[0], land.skyLight * 0.6) },
				{ offset: 1, color: horizonOf(options) },
			],
		},
	};
};

/** How far the lit air round an orb reaches, in times the orb's own reach. */
const HALO_REACH = 3.4;

/** A sun, a moon or a planet as it's drawn: where it is, and what's nearer and may hide it. */
interface IOrb {
	orb: TOrb;
	at: TVec;
	radius: number;
	color: string;
	/** Its number in the list, the farthest 1. */
	place: number;
}

/** A round hole in an orb, where a nearer one stands. */
interface IHole {
	at: TVec;
	radius: number;
	/** How much of the orb is still seen in it: none at 0. */
	shows: number;
}

/** The orbs behind the land and the air round each, the farthest first. */
const orbsOf = (options: TPatternOptions): TShape[] => {
	const { box, colors, ridgelines: land } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const orbs = land.orbs.map(
		(orb, i): IOrb => ({
			orb,
			at: [box.minX + orb.x * width, box.minY + orb.y * height],
			radius: (orb.size * Math.min(width, height)) / 2,
			color: rampOf(markColorsOf(colors), orb.tone),
			place: i + 1,
		}),
	);
	const shades = shadesOf(orbs);

	return orbs.flatMap((one, i) => {
		const holes = orbs.slice(i + 1).flatMap((nearer) => holeOf(options, one, nearer));
		const shown = { ...one, color: mixColors(one.color, colors[0], shades[i]) };

		return [...haloOf(one), ...layersOf(options, shown, holes)];
	});
};

/**
 * An orb behind others that are partly seen through: once for each strength it shows at, faintest
 * first, each without the holes it shows less in. A fainter one goes on under the stronger, so
 * there's no seam between them, and where two holes meet it shows as in the one that hides more.
 */
const layersOf = (options: TPatternOptions, orb: IOrb, holes: IHole[]): TShape[] => {
	const partly = holes.map(({ shows }) => shows).filter((shows) => shows > 0 && shows < 1);
	const strengths = [...new Set(partly)].sort((a, b) => a - b);

	return [...strengths, 1].map((strength, i, all) =>
		orbOf(
			options,
			orb,
			holes.filter(({ shows }) => shows < strength),
			{ until: strength, from: all[i - 1] ?? 0 },
		),
	);
};

/** How strong a layer is that brings what's under it, seen at `from`, up to `until`. */
const layerStrength = ({ until, from }: { until: number; from: number }, alpha = 1) =>
	alpha * from >= 1 ? 1 : 1 - (1 - alpha * until) / (1 - alpha * from);

/** How far into each other two of them are, in px: below 0 they're that far apart. */
const overlapOf = (one: IOrb, other: IOrb) =>
	one.radius + other.radius - Math.hypot(one.at[0] - other.at[0], one.at[1] - other.at[1]);

/** How much of the sky's color the farther of two of one color takes on at the most. */
const MOST_SHADE = 0.36;

/**
 * How far towards the sky's color each of them goes, as things do that are far off, so a nearer
 * one of its color is seen in front of it with no line round it. It's one step off the shades of
 * those it stands behind, up or down, not a step past them all: or a row of them, each behind the
 * next, would fade to nothing. It goes by how far they're into each other, so nothing jumps when
 * two that move meet.
 */
const shadesOf = (orbs: IOrb[]): number[] => {
	const shades = orbs.map(() => 0);

	for (let i = orbs.length - 2; i >= 0; i--) {
		const one = orbs[i];
		const before = orbs.flatMap((nearer, k) => {
			const { style, separation, fillOpacity } = nearer.orb;
			// A ring or lines stand on what's behind them only as far as it's seen through them.
			const stands = style === "full" || style === "fading" ? 1 : 1 - fillOpacity;
			const overlap = overlapOf(one, nearer) / Math.min(one.radius, nearer.radius);

			if (k <= i || stands === 0 || overlap <= 0) {
				return [];
			}

			const weight = alikeness(one.color, nearer.color) * smoothly(0, 0.2, overlap) * stands;

			return [{ shade: shades[k], weight, separation }];
		});
		before.sort((a, b) => a.shade - b.shade);
		shades[i] = before.reduce((shade, { shade: taken, weight, separation }) => {
			const step = separation * MOST_SHADE;
			const isTooLike = 1 - smoothly(step * 0.5, step * 0.9 + 1e-6, Math.abs(shade - taken));
			// With next to no separation it takes the nearer one's very shade, and they melt together.
			const pull = Math.max(isTooLike, 1 - smoothly(0, 0.2, separation)) * weight;

			return lerp(shade, Math.min(taken + step, 0.8), pull);
		}, 0);
	}

	return shades;
};

/**
 * How far in under a nearer one's edge what it hides still goes, in px, so no sky shows between:
 * farther under one that fades, whose edge lets the most through where it's drawn small.
 */
const UNDER_EDGE = { full: 0.4, fading: 1.2 };

/**
 * What a nearer orb takes out of one behind it: all it covers, and round a ring or lines, whose
 * edge is none, a gap as well. What's filled hides what's filled behind it by itself.
 */
const holeOf = ({ box, lineWidth }: TPatternOptions, behind: IOrb, nearer: IOrb): IHole[] => {
	const { style, separation, fillOpacity } = nearer.orb;
	const shows = style === "full" ? 0 : 1 - fillOpacity;
	const isBehindLined = behind.orb.style === "ring" || behind.orb.style === "lines";

	if (style === "full" && !isBehindLined) {
		return [];
	}

	const shorter = Math.min(box.maxX - box.minX, box.maxY - box.minY);
	const hair = shorter * 0.007 * alikeness(behind.color, nearer.color);
	const gap = Math.min(Math.max(hair, lineWidth * 1.4), nearer.radius * 0.12);
	const out =
		style === "ring" || style === "lines"
			? gap * separation * 2
			: -Math.min(UNDER_EDGE[style], nearer.radius * 0.04);

	return overlapOf(behind, nearer) + out <= 0 || shows === 1
		? []
		: [{ at: nearer.at, radius: nearer.radius + out, shows }];
};

/** The air round an orb, lit by it. */
const haloOf = ({ orb, at, radius, color, place }: IOrb): TShape[] =>
	orb.halo > 0
		? [
				newShapeOf({
					name: `Halo ${place}`,
					origin: at,
					...circlesOf([{ at, radius: radius * HALO_REACH }]),
					stroke: NO_STROKE,
					fill: {
						kind: "radial",
						gradientCenter: [0.5, 0.5],
						gradientRadius: 0.5,
						span: "shape",
						perSurface: null,
						// Quick to fade at first, then slowly to nothing, as light does in haze.
						stops: Array.from({ length: 9 }, (_, i) => ({
							offset: i / 8,
							color: withAlpha(color, orb.halo * 0.62 * (1 - i / 8) ** 2.2),
						})),
					},
				} as Partial<TShape>),
			]
		: [];

/** An orb in its style, without what nearer ones hide of it, as one of its layers. */
const orbOf = (
	{ lineWidth }: TPatternOptions,
	{ orb, at, radius, color, place }: IOrb,
	holes: IHole[],
	layer: { until: number; from: number },
): TShape => {
	const isWhole = layer.until === 1 && layer.from === 0;
	const paint = {
		kind: "solid",
		color: isWhole ? color : withAlpha(color, layerStrength(layer)),
	} as const;
	const isLined = orb.style === "ring" || orb.style === "lines";
	const outline = {
		full: () => diskOf(at, radius, holes),
		fading: () => diskOf(at, radius, holes),
		ring: () => ringOf(at, radius, holes),
		lines: () => chordsOf(at, radius, orb.angle, lineWidth, holes),
	};
	const drawn = outline[orb.style]();
	const isSeen = drawn.edges.length > 0;

	return newShapeOf({
		name: `Sun or moon ${place}${layer.until < 1 ? " seen through" : ""}`,
		origin: at,
		// One that's all behind nearer ones is kept whole and hidden, so none comes and goes in the
		// list as they move.
		...(isSeen ? drawn : circlesOf([{ at, radius }])),
		isHidden: !isSeen,
		fill: isLined
			? null
			: orb.style === "fading"
				? fadingAway(color, { at, radius, angle: orb.angle, layer }, drawn)
				: paint,
		stroke: isLined
			? patternStrokeOf({ lineWidth: lineWidth * 1.4, lineStyle: "solid" }, paint)
			: NO_STROKE,
	} as Partial<TShape>);
};

type TOutline = Pick<TShape, "points" | "edges" | "surfaces">;

/** An angle's cosine and sine, exact where it's level or upright. */
const turnOf = (degrees: number): TVec => {
	const angle = (degrees / 360) * TAU;

	return [Math.round(Math.cos(angle) * 1e9) / 1e9, Math.round(Math.sin(angle) * 1e9) / 1e9];
};

/**
 * A color fading to nothing across an orb, from its top to its bottom or turned from there,
 * however much of it nearer ones hide.
 */
const fadingAway = (
	color: string,
	{
		at,
		radius,
		angle,
		layer,
	}: { at: TVec; radius: number; angle: number; layer: { until: number; from: number } },
	{ points, edges }: Pick<TShape, "points" | "edges">,
): TPaint => {
	const placeOf = new Map(points.map(({ id, x, y }): [string, TVec] => [id, [x, y]]));
	/** Where the box the paint is laid across begins and ends each way, as the display list has it. */
	const [across, down] = [0, 1].map((way) => {
		const ends = edges.flatMap(({ a, b, handleA, handleB }) => {
			const [from, to] = [placeOf.get(a)?.[way] ?? 0, placeOf.get(b)?.[way] ?? 0];

			return [from, to, from + (handleA?.[way] ?? 0) / 1.5, to + (handleB?.[way] ?? 0) / 1.5];
		});
		const [start, end] = [Math.min(...ends), Math.max(...ends)];

		return { start, end, shareOf: (place: number) => (place - start) / (end - start || 1) };
	});
	const [cos, sin] = turnOf(angle);
	const isWhole =
		cos === 1 &&
		Math.abs(down.start - at[1] + radius) < 0.01 &&
		Math.abs(down.end - at[1] - radius) < 0.01;
	/** An end of the way it fades, as shares of that box. */
	const endOf = (out: number): TVec =>
		cos === 1
			? [0, down.shareOf(at[1] + out)]
			: [across.shareOf(at[0] - sin * out), down.shareOf(at[1] + cos * out)];

	return {
		kind: "linear",
		gradientAngle: 90,
		...(!isWhole && {
			gradientLine: [endOf(-radius), endOf(radius)],
		}),
		span: "shape",
		perSurface: null,
		stops:
			layer.from === 0
				? [
						{ offset: 0.1, color: withAlpha(color, layer.until) },
						{ offset: 1, color: withAlpha(color, 0) },
					]
				: // Over a fainter layer that fades too, its strength bends on the way down.
					Array.from({ length: 13 }, (_, i) => ({
						offset: 0.1 + (0.9 * i) / 12,
						color: withAlpha(color, layerStrength(layer, 1 - i / 12)),
					})),
	};
};

/** A filled circle with its holes cut out, which is empty when they leave nothing of it. */
const diskOf = (at: TVec, radius: number, holes: IHole[]): TOutline => {
	const circle = (one: Omit<IHole, "shows">) => ({
		...circlesOf([one]),
		surfaces: {},
		fill: { kind: "solid", color: "#000000" } as const,
	});

	if (holes.length === 0) {
		return { ...circlesOf([{ at, radius }]), surfaces: {} };
	}

	const cut = combineShapes([circle({ at, radius }), ...holes.map(circle)], "subtract");

	if (!cut) {
		return { points: [], edges: [], surfaces: {} };
	}

	// Numbered, so a hole's name is the same each time the same settings are made.
	const idOf = numberedIds("o");
	const ids = new Map([...cut.points, ...cut.edges].map(({ id }) => [id, idOf()]));
	const numbered = (id: string) => ids.get(id) ?? id;
	const points = cut.points.map((point) => ({ ...point, id: numbered(point.id) }));
	const edges = cut.edges.map((edge) => ({
		...edge,
		id: numbered(edge.id),
		a: numbered(edge.a),
		b: numbered(edge.b),
	}));
	const filled = new Set(
		cut.filledKeys.map((key) => surfaceKeyOf(edgeIdsOfSurfaceKey(key).map(numbered))),
	);
	const surfaces = freshTopologyOf({ points, edges }).surfaces;

	return {
		points,
		edges,
		surfaces: Object.fromEntries(
			surfaces.filter(({ key }) => !filled.has(key)).map(({ key }) => [key, null]),
		),
	};
};

/** The parts of a way from 0 to `whole` that none of these stretches of it takes. */
const leftOf = (whole: number, taken: [number, number][]): [number, number][] => {
	const left: [number, number][] = [];
	let from = 0;

	for (const [start, end] of [...taken].sort((a, b) => a[0] - b[0])) {
		if (start > from) {
			left.push([from, Math.min(start, whole)]);
		}

		from = Math.max(from, end);
	}

	if (from < whole) {
		left.push([from, whole]);
	}

	return left.filter(([start, end]) => end - start > 1e-6);
};

/** A circle's line, but where the holes are. */
const ringOf = (at: TVec, radius: number, holes: IHole[]): TOutline => {
	const taken = holes.flatMap((hole): [number, number][] => {
		const [dx, dy] = [hole.at[0] - at[0], hole.at[1] - at[1]];
		const apart = Math.hypot(dx, dy);

		if (apart + hole.radius <= radius) {
			// It's inside, and doesn't reach the line.
			return [];
		}

		if (apart + radius <= hole.radius) {
			return [[0, TAU]];
		}

		const wide = Math.acos(
			clamp((radius ** 2 + apart ** 2 - hole.radius ** 2) / (2 * radius * apart), -1, 1),
		);
		const start = mod(Math.atan2(dy, dx) - wide, TAU);
		const end = start + wide * 2;

		return end > TAU
			? [
					[start, TAU],
					[0, end - TAU],
				]
			: [[start, end]];
	});
	const arcs = leftOf(TAU, taken);

	if (arcs.length === 1 && arcs[0][0] === 0 && arcs[0][1] === TAU) {
		return { ...circlesOf([{ at, radius }]), surfaces: {} };
	}

	const idOf = numberedIds("o");
	const points: TPoint[] = [];
	const edges: TEdge[] = [];

	for (const [from, to] of arcs) {
		// No more than a quarter of the circle to a curve.
		const many = Math.max(Math.ceil((to - from) / (TAU / 4) - 1e-9), 1);
		const reach = (4 / 3) * Math.tan((to - from) / many / 4) * radius;
		const spots = Array.from({ length: many + 1 }, (_, i) => {
			const angle = lerp(from, to, i / many);
			const point = pointOf(
				idOf(),
				at[0] + Math.cos(angle) * radius,
				at[1] + Math.sin(angle) * radius,
			);
			points.push(point);

			return { point, along: [-Math.sin(angle) * reach, Math.cos(angle) * reach] };
		});

		for (let i = 0; i < many; i++) {
			const [a, b] = [spots[i], spots[i + 1]];
			edges.push(
				edgeOf(idOf(), a.point.id, b.point.id, {
					handleA: [rounded(a.along[0]), rounded(a.along[1])],
					handleB: [rounded(-b.along[0]), rounded(-b.along[1])],
				}),
			);
		}
	}

	return { points, edges, surfaces: {} };
};

/** Lines across a circle, level at 0 degrees, evenly down it, cut off where the holes are. */
const chordsOf = (
	at: TVec,
	radius: number,
	angle: number,
	lineWidth: number,
	allHoles: IHole[],
): TOutline => {
	const [cos, sin] = turnOf(angle);
	// They're laid level with the holes turned back round its middle, then turned with them.
	const turned = ([x, y]: TVec, way: 1 | -1): TVec => {
		const [dx, dy] = [x - at[0], y - at[1]];

		return [at[0] + dx * cos - dy * sin * way, at[1] + dx * sin * way + dy * cos];
	};
	const holes =
		cos === 1 ? allHoles : allHoles.map((hole) => ({ ...hole, at: turned(hole.at, -1) }));
	const idOf = numberedIds("d");
	const many = clamp(Math.round((radius * 2) / Math.max(lineWidth * 3.6, radius / 13)), 3, 60);
	const points: TPoint[] = [];
	const edges: TEdge[] = [];

	for (let i = 0; i < many; i++) {
		const down = ((i + 0.5) / many) * 2 - 1;
		const y = at[1] + down * radius;
		const reach = Math.sqrt(1 - down * down) * radius;
		const left = at[0] - reach;
		const taken = holes.flatMap((hole): [number, number][] => {
			const off = Math.abs(hole.at[1] - y);
			const half = Math.sqrt(Math.max(hole.radius ** 2 - off ** 2, 0));

			return half > 0 ? [[hole.at[0] - half - left, hole.at[0] + half - left]] : [];
		});

		for (const [from, to] of leftOf(reach * 2, taken)) {
			const [a, b] = [idOf(), idOf()];
			const ends = [left + from, left + to].map(
				(x): TVec => (cos === 1 ? [x, y] : turned([x, y], 1)),
			);
			points.push(pointOf(a, ...ends[0]), pointOf(b, ...ends[1]));
			edges.push(edgeOf(idOf(), a, b));
		}
	}

	return { points, edges, surfaces: {} };
};

const pointOf = (id: string, x: number, y: number): TPoint => ({
	id,
	x: rounded(x),
	y: rounded(y),
	isDot: false,
	cornerRadius: null,
});

const edgeOf = (id: string, a: string, b: string, rest: Partial<TEdge> = {}): TEdge => ({
	id,
	a,
	b,
	handleA: null,
	handleB: null,
	color: null,
	width: null,
	isHidden: false,
	...rest,
});

/** What colors the land, and the lines drawn over it. */
interface ILooks {
	/** What shows through a line that's only partly there: the ground, or the sky at the back. */
	airAt: (line: ILine) => TRgb;
	/** The land's color at a height. */
	landAt: (line: ILine, height: number) => TRgb;
	/** The land's color at one of a line's places, the light there on it. */
	litLandAt: (line: ILine, at: number, height: number) => TRgb;
	/** The line's color at one of its places. */
	lineAt: (line: ILine, at: number, height: number) => TRgb;
	/** Whether each line, or each strip of land, is one color all along. */
	isLinePlain: boolean;
	isLandPlain: boolean;
}

const looksOf = (options: TPatternOptions, { xs, step, finest }: IPlaces): ILooks => {
	const { box, colors, ridgelines: land, lineColor } = options;
	const marks = markColorsOf(colors);
	const ground = rgbOf(colors[0]);
	const horizon = rgbOf(horizonOf(options));
	const all = runOf(marks);
	const below = runOf(marks.length > 1 ? marks.slice(0, -1) : marks);
	const last = rgbOf(marks[marks.length - 1]);
	// The highest is asked last, over those under it.
	const bands = [...land.peakBands]
		.sort((a, b) => a.from - b.from)
		.map(({ from, tone }) => ({ from, color: all(tone) }));
	const own = lineColor ? rgbOf(lineColor) : null;
	const shorter = Math.min(box.maxX - box.minX, box.maxY - box.minY);
	const isDark = lightnessOf(colors[0]) < 0.6;
	const lightest = marks.reduce((best, one) => (lightnessOf(one) > lightnessOf(best) ? one : best));
	// What the light makes of a color, and what's left where it doesn't reach.
	const lit = isDark ? rgbOf(mixColors(lightest, "#ffffff", 0.5)) : ground;
	const isFilled = land.landFill !== "none";
	const reach = Math.max(Math.round((finest * 2.5) / step), 1);

	const airAt = ({ along }: ILine) => mixed(horizon, ground, along);
	const hazed = (line: ILine, color: TRgb) =>
		land.haze > 0 ? mixed(color, airAt(line), land.haze * (1 - line.along) ** 1.3) : color;
	const bareLandAt = ({ along }: ILine, height: number): TRgb => {
		switch (land.colorsBy) {
			case "one":
				return last;
			case "height":
				return all(height / land.peakLine);
			case "peaks":
				// Snow on filled land thins out: with an edge, each strip's would be a step of its own.
				return bands.reduce(
					(under, { from, color }) =>
						isFilled
							? mixed(under, color, smoothly(from - 0.08, from + 0.08, height))
							: height > from
								? color
								: under,
					below(along),
				);
			default:
				return all(along);
		}
	};
	const bareLineAt = (line: ILine, height: number): TRgb => {
		if (own) {
			return own;
		}

		if (!isFilled) {
			return bareLandAt(line, height);
		}

		// Over filled land the line sets each strip off from the one behind it.
		if (land.landFill === "flat") {
			return ground;
		}

		// A lit edge, and a darker one where the land is about as light as the light itself.
		const color = bareLandAt(line, height);
		const off = Math.max(...color.map((value, i) => Math.abs(value - lit[i])));

		return mixed(mixed(color, ground, 0.45), mixed(color, lit, 0.4), smoothly(40, 110, off));
	};

	const [left, width] = [box.minX, box.maxX - box.minX];
	const orbs = land.orbs.map((orb) => ({ ...orb, at: left + orb.x * width, color: all(orb.tone) }));
	const shining = orbs.filter((orb) => orb.shine > 0);
	// What lights the slopes: from which way at a place (the right above 0) and how strongly, and
	// what color its light has.
	const lights = [
		...land.lights
			.filter(({ strength }) => strength !== 0)
			.map(({ strength, tint, tone }) => ({
				fromAt: (_x: number) => strength,
				color: tint > 0 ? mixed(lit, all(tone), tint) : lit,
			})),
		...orbs
			.filter(({ slopeLight }) => slopeLight > 0)
			.map(({ slopeLight, at, color }) => ({
				// Right under an orb neither side faces it.
				fromAt: (x: number) => slopeLight * clamp((at - x) / (shorter * 0.3), -1, 1),
				// Light can't shine on paper: there it's the paper that shows.
				color: isDark ? mixed(color, lit, 0.35) : lit,
			})),
	];
	const slopeAt = (line: ILine, at: number) => {
		// The land's own slope, over a little way: a line's trembling isn't lit.
		const i = Math.round(at);
		const [before, after] = [Math.max(i - reach, 0), Math.min(i + reach, xs.length - 1)];
		const climb = (line.heights[after] - line.heights[before]) * line.rise;

		return climb / ((after - before) * step);
	};
	const litAt = (line: ILine, at: number, height: number, color: TRgb): TRgb => {
		let seen = color;
		const x = xs[0] + at * step;

		if (lights.length > 0) {
			const slope = slopeAt(line, at);
			// What one light leaves in shade is lit as far as another reaches it.
			let shade = 0;

			for (const light of lights) {
				const from = light.fromAt(x);
				const towards = clamp(-slope * Math.sign(from) * 1.1, -1, 1) * Math.abs(from);
				shade -= towards;

				if (towards > 0) {
					seen = mixed(seen, light.color, towards * 0.75);
				}
			}

			if (shade > 0) {
				seen = mixed(seen, isDark ? ground : last, Math.min(shade, 1) * 0.8);
			}
		}

		for (const orb of shining) {
			const wide = orb.size * shorter * 0.5 * (0.35 + line.along * 0.9);
			const near = Math.exp(-(((x - orb.at) / wide) ** 2) * 1.6);
			const flat = 1 - clamp(height * 2.2, 0, 0.85);
			seen = mixed(seen, orb.color, near * flat * orb.shine);
		}

		return seen;
	};
	const isEven = land.colorsBy === "line" || land.colorsBy === "one";
	const isLit = lights.length > 0 || shining.length > 0;

	return {
		airAt,
		landAt: (line, height) => hazed(line, bareLandAt(line, height)),
		litLandAt: (line, at, height) => hazed(line, litAt(line, at, height, bareLandAt(line, height))),
		lineAt: (line, at, height) => hazed(line, litAt(line, at, height, bareLineAt(line, height))),
		isLinePlain: (isEven || own !== null || land.landFill === "flat") && !isLit,
		isLandPlain: isEven && !isLit,
	};
};

/** One stretch of a line that shows, as places along it (3.5 is halfway from the 4th to the 5th). */
type TStretch = [number, number];

/** Where a line lies between two of its places: a smooth curve through all of them. */
const yBetween = (ys: Float64Array, i: number, t: number) => {
	const last = ys.length - 1;
	const [a, b] = [ys[i], ys[Math.min(i + 1, last)]];

	return curveAt(a, leanOf(ys, i), b, leanOf(ys, Math.min(i + 1, last)), t);
};

/** How a line leans at one of its places: px down for each place across. */
const leanOf = (ys: Float64Array, i: number) => {
	const last = ys.length - 1;

	return (ys[Math.min(i + 1, last)] - ys[Math.max(i - 1, 0)]) / 2;
};

/** A curve from `a` to `b` that leaves and arrives leaning as given, a share of the way along. */
const curveAt = (a: number, leanA: number, b: number, leanB: number, t: number) => {
	const [t2, t3] = [t * t, t * t * t];

	return (
		a * (2 * t3 - 3 * t2 + 1) +
		leanA * (t3 - 2 * t2 + t) +
		b * (3 * t2 - 2 * t3) +
		leanB * (t3 - t2)
	);
};

/** How much `curveAt()` takes of each end and of how it leans there, at each of the finer places. */
const FINER_SHARES = Array.from({ length: FINER }, (_, k) => {
	const t = k / FINER;
	const [t2, t3] = [t * t, t * t * t];

	return [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2];
});

/** Where a line lies at every finer place between two of its places (`yBetween()`), put in `fine`. */
const finelyBetween = (ys: Float64Array, from: number, to: number, fine: Float64Array) => {
	const last = ys.length - 1;

	for (let k = 0; k < FINER; k++) {
		const [ofA, ofLeanA, ofB, ofLeanB] = FINER_SHARES[k];

		for (let i = from; i < to; i++) {
			const [a, b] = [ys[i], ys[i + 1]];
			const leanA = (b - ys[i === 0 ? 0 : i - 1]) / 2;
			const leanB = (ys[i + 2 > last ? last : i + 2] - a) / 2;
			fine[i * FINER + k] = a * ofA + leanA * ofLeanA + b * ofB + leanB * ofLeanB;
		}
	}

	fine[to * FINER] = ys[to];
};

/** A straight piece of a line that crosses the others: where it starts, and where it ends. */
type TPiece = [TVec, TVec];

/** The lines that cross the land between a line and the next, from the one to the other. */
const netBetween = (line: ILine, next: ILine | undefined, { xs, step }: IPlaces): TPiece[] => {
	if (!next) {
		return [];
	}

	const [left, right] = [xs[0], xs[xs.length - 1]];
	const sidesOf = ({ span }: ILine) => span.map((at) => xs[at] ?? xs[0] + at * step);
	const [[thisLeft, thisRight], [nextLeft, nextRight]] = [sidesOf(line), sidesOf(next)];
	const atOn = ({ crossings }: ILine, one: number) => crossings.middle + one * crossings.apart;
	const yOn = ({ ys }: ILine, x: number) => {
		const at = clamp((x - left) / step, 0, ys.length - 1);
		const i = Math.min(Math.floor(at), ys.length - 2);

		return yBetween(ys, i, at - i);
	};
	const reachOf = ({ crossings }: ILine) => [
		Math.ceil((left - crossings.middle) / crossings.apart),
		Math.floor((right - crossings.middle) / crossings.apart),
	];
	const [[from, to], [nextFrom, nextTo]] = [reachOf(line), reachOf(next)];
	const pieces: TPiece[] = [];

	for (let one = Math.min(from, nextFrom); one <= Math.max(to, nextTo); one++) {
		const [a, b] = [atOn(line, one), atOn(next, one)];
		const [ya, yb] = [yOn(line, a), yOn(next, b)];
		// Cut at the land's sides, where one of its ends is past them.
		const cutAt = (isLeft: boolean) => {
			const [from, to] = isLeft ? [thisLeft, nextLeft] : [thisRight, nextRight];
			const nears = b - a - (to - from);

			return Math.abs(nears) < 1e-9 ? 0 : (from - a) / nears;
		};
		const [start, end] = [
			a >= thisLeft && a <= thisRight ? 0 : cutAt(a < thisLeft),
			b >= nextLeft && b <= nextRight ? 1 : cutAt(b < nextLeft),
		];

		if (end - start > 1e-6) {
			pieces.push([
				[lerp(a, b, start), lerp(ya, yb, start)],
				[lerp(a, b, end), lerp(ya, yb, end)],
			]);
		}
	}

	return pieces;
};

/** Pieces of the lines that cross as points and edges, each with a look asked by its place across. */
const netOf = (
	pieces: TPiece[],
	{ xs, step }: IPlaces,
	idOf: () => string,
	lookOf?: (at: number) => Partial<TEdge>,
) => {
	const ends = pieces.map(([a, b]) => [pointOf(idOf(), a[0], a[1]), pointOf(idOf(), b[0], b[1])]);

	return {
		points: ends.flat(),
		edges: ends.map(([a, b]) =>
			edgeOf(
				idOf(),
				a.id,
				b.id,
				lookOf?.(clamp(((a.x + b.x) / 2 - xs[0]) / step, 0, xs.length - 1)),
			),
		),
	};
};

/** In how many places a crossing piece is asked whether nearer land hides it. */
const PIECE_CHECKS = 6;

/** What shows of each line, each hidden by all that's nearer, and where the land ends in the sky. */
const seenOf = (
	lines: ILine[],
	places: IPlaces,
	nets: TPiece[][],
	{ minY, maxY }: { minY: number; maxY: number },
	/** The land's own sides from each line to the next, for the rims round it. */
	sides: TPiece[][] = [],
) => {
	const count = (lines[0]?.ys.length ?? 1) - 1;
	const skyline = new Float64Array(count * FINER + 1).fill(maxY);
	const fine = new Float64Array(skyline.length);
	const stretches: TStretch[][] = lines.map(() => []);
	const nearerAt = (x: number) => {
		const at = clamp(((x - places.xs[0]) / places.step) * FINER, 0, count * FINER);
		const i = Math.min(Math.floor(at), count * FINER - 1);

		return lerp(skyline[i], skyline[i + 1], at - i);
	};
	/** The part of a crossing piece that nearer land leaves in sight. */
	const seenPiece = ([a, b]: TPiece): TPiece[] => {
		const spotAt = (t: number): TVec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
		const clearAt = (t: number) => {
			const [x, y] = spotAt(t);

			// Its own end lies on the next line, which mustn't count as hiding it.
			return Math.min(nearerAt(x) - y + 0.25, y - minY);
		};
		let [from, to]: (number | null)[] = [null, null];
		let before = clearAt(0);
		from = before > 0 ? 0 : null;

		for (let k = 1; k <= PIECE_CHECKS; k++) {
			const clear = clearAt(k / PIECE_CHECKS);
			const crossed = (k - 1 + before / (before - clear || 1)) / PIECE_CHECKS;

			if (clear > 0 && from === null) {
				from = crossed;
			} else if (clear <= 0 && from !== null) {
				to = crossed;
				break;
			}

			before = clear;
		}

		return from === null || (to ?? 1) - from < 0.02 ? [] : [[spotAt(from), spotAt(to ?? 1)]];
	};
	const seenNets = lines.map((): TPiece[] => []);
	const seenSides = lines.map((): TPiece[] => []);

	for (let one = lines.length - 1; one >= 0; one--) {
		const { ys, span } = lines[one];
		const [begins, ends] = [span[0] * FINER, span[1] * FINER];
		seenNets[one] = nets[one].flatMap(seenPiece);
		seenSides[one] = (sides[one] ?? []).flatMap(seenPiece);
		finelyBetween(ys, Math.floor(span[0]), Math.ceil(span[1]), fine);
		// How far in sight each place is: over the nearer land, and under the picture's top.
		const clearAt = (i: number) => Math.min(skyline[i] - fine[i], fine[i] - minY);
		const [first, last] = [Math.ceil(begins), Math.floor(ends)];
		let from: number | null = clearAt(first) > 0 ? begins : null;
		let clear = clearAt(first);

		for (let i = first + 1; i <= last; i++) {
			const before = clear;
			clear = clearAt(i);

			if (clear > 0 && from === null) {
				from = i - 1 + before / (before - clear);
			} else if (clear <= 0 && from !== null) {
				const to = i - 1 + before / (before - clear);

				if (to - from > 0.05) {
					stretches[one].push([from / FINER, to / FINER]);
				}

				from = null;
			}
		}

		if (from !== null) {
			stretches[one].push([from / FINER, span[1]]);
		}

		for (let i = first; i <= last; i++) {
			skyline[i] = Math.min(skyline[i], fine[i]);
		}
	}

	return {
		stretches,
		nets: seenNets,
		sides: seenSides,
		skyline: skyline.filter((_, i) => i % FINER === 0),
	};
};

/**
 * Which runs of a line's places one curve can take without being seen to differ, joined two by
 * two: 1 is the whole line, and each has its halves at twice its number and one more.
 */
const joinedRuns = (ys: Float64Array, tolerance: number, longest: number) => {
	const count = ys.length - 1;
	const joined = new Uint8Array(count * 2).fill(1, count);

	for (let length = 2; length <= Math.min(longest, count); length *= 2) {
		const first = count / length;

		for (let run = 0; run < first; run++) {
			const node = first + run;

			if (joined[node * 2] === 0 || joined[node * 2 + 1] === 0) {
				continue;
			}

			const from = run * length;
			const to = from + length;
			const [leanA, leanB] = [leanOf(ys, from) * length, leanOf(ys, to) * length];
			let isClose = true;

			for (let i = 1; i < length && isClose; i++) {
				const off = curveAt(ys[from], leanA, ys[to], leanB, i / length) - ys[from + i];
				isClose = Math.abs(off) <= tolerance;
			}

			joined[node] = isClose ? 1 : 0;
		}
	}

	return joined;
};

/** The points and edges of stretches of a line, each one run of curves. */
const curvesOf = (
	{ ys }: ILine,
	{ xs, step }: IPlaces,
	joined: Uint8Array,
	stretches: TStretch[],
	idOf: () => string,
	lookOf?: (at: number) => Partial<TEdge>,
) => {
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	const count = ys.length - 1;
	const pointAt = (at: number) => {
		const i = Math.min(Math.floor(at), count - 1);
		const y = at === i ? ys[i] : yBetween(ys, i, at - i);
		const point = pointOf(idOf(), at === i ? xs[i] : xs[0] + at * step, y);
		points.push(point);

		return point;
	};
	const leanAt = (at: number) => {
		const i = Math.min(Math.floor(at), count - 1);

		if (at === i || at === count) {
			return leanOf(ys, at);
		}

		const [before, after] = [Math.max(at - i - 1e-3, 0), Math.min(at - i + 1e-3, 1)];

		return (yBetween(ys, i, after) - yBetween(ys, i, before)) / (after - before);
	};

	for (const [from, to] of stretches) {
		let at = from;
		let point = pointAt(from);
		const curveTo = (next: number) => {
			const end = pointAt(next);
			const third = (next - at) / 3;
			edges.push(
				edgeOf(idOf(), point.id, end.id, {
					handleA: [rounded(third * step), rounded(leanAt(at) * third)],
					handleB: [rounded(-third * step), rounded(-leanAt(next) * third)],
					...lookOf?.((at + next) / 2),
				}),
			);
			at = next;
			point = end;
		};
		const walk = (node: number, start: number, length: number) => {
			const end = start + length;

			if (end <= from || start >= to) {
				return;
			}

			const isWhole = start >= from && end <= to;

			if (length === 1 || (isWhole && joined[node] === 1)) {
				// A piece too short to draw is left to the next, or to the line's end.
				const next = Math.min(end, to);

				if (next - at > 1e-6) {
					curveTo(next);
				}

				return;
			}

			walk(node * 2, start, length / 2);
			walk(node * 2 + 1, start + length / 2, length / 2);
		};
		walk(1, 0, count);
	}

	return { points, edges };
};

/** How much of the room from one line to the next a line can take, where the land is flat. */
const MOST_INK = 0.6;

/** How many heights the colors of land that sinks into mist are asked at. */
const MIST_STEPS = 24;

/** How far a color may be from the one there without its stop, in steps of 255, before it's kept. */
const STOP_TOLERANCE = 3;

/** Colors along a line from one end to the other, in as few stops as show every change of them. */
const paintAlong = (
	line: ILine,
	{ from, to, breaks }: { from: number; to: number; breaks: number[] },
	colorAt: (at: number, height: number) => TRgb,
): TPaint => {
	const { heights } = line;
	const heightAt = (at: number) => {
		const i = Math.min(Math.floor(at), heights.length - 2);

		return lerp(heights[i], heights[i + 1], at - i);
	};
	const spots: { at: number; color: TRgb }[] = [{ at: from, color: colorAt(from, heightAt(from)) }];

	for (let i = Math.floor(from) + 1; i < to; i++) {
		const start = Math.max(i - 1, from);
		const [a, b] = [heightAt(start), heights[i]];
		// The very places a peak's own colors begin, or end, in the order the line comes to them.
		const passed = breaks.filter((height) => a > height !== b > height);

		if (a > b) {
			passed.reverse();
		}

		passed.forEach((height, k) => {
			const at = lerp(start, i, clamp((height - a) / (b - a), 0, 1));
			const before = k === 0 ? a : (passed[k - 1] + height) / 2;
			const after = k === passed.length - 1 ? b : (height + passed[k + 1]) / 2;
			spots.push({ at, color: colorAt(at, before) }, { at, color: colorAt(at, after) });
		});

		if (i % 2 === 0 || breaks.length > 0) {
			spots.push({ at: i, color: colorAt(i, b) });
		}
	}

	spots.push({ at: to, color: colorAt(to, heightAt(to)) });

	return paintOf(
		spots.map(({ at, color }) => ({ share: (at - from) / (to - from || 1), color })),
		"across",
	);
};

/** A gradient of colors at shares of the way, without those that are on the way between others. */
const paintOf = (spots: { share: number; color: TRgb }[], way: "across" | "down"): TPaint => {
	const isKept = new Uint8Array(spots.length);
	isKept[0] = isKept[spots.length - 1] = 1;
	// The place that's furthest off a plain blend gets a stop, then each half is asked the same.
	const keep = (from: number, to: number) => {
		const [a, b] = [spots[from], spots[to]];
		const length = b.share - a.share || 1;
		let furthest = STOP_TOLERANCE;
		let at = 0;

		for (let i = from + 1; i < to; i++) {
			const t = (spots[i].share - a.share) / length;

			for (let k = 0; k < 3; k++) {
				const off = Math.abs(lerp(a.color[k], b.color[k], t) - spots[i].color[k]);

				if (off > furthest) {
					furthest = off;
					at = i;
				}
			}
		}

		if (at > 0) {
			isKept[at] = 1;
			keep(from, at);
			keep(at, to);
		}
	};
	// Where a color ends and the next begins there's a stop of each.
	let start = 0;

	for (let i = 1; i < spots.length; i++) {
		if (spots[i].share === spots[i - 1].share || i === spots.length - 1) {
			const end = spots[i].share === spots[i - 1].share ? i - 1 : i;
			isKept[start] = isKept[end] = isKept[i] = 1;
			keep(start, end);
			start = i;
		}
	}

	const kept = spots.filter((_, i) => isKept[i] === 1);
	const stops: TGradientStop[] = kept.map(({ share, color }) => ({
		offset: clamp(share, 0, 1),
		color: hexOf(color),
	}));

	if (stops.every((stop) => stop.color === stops[0].color)) {
		return { kind: "solid", color: stops[0].color };
	}

	return {
		kind: "linear",
		gradientAngle: way === "across" ? 0 : 90,
		gradientLine: [[0, 0], way === "across" ? [1, 0] : [0, 1]],
		span: "shape",
		perSurface: null,
		stops,
	};
};

/** The land as shapes, the farthest first. */
const drawnLand = (options: TPatternOptions, lines: ILine[], places: IPlaces): TShape[] => {
	const { box, colors, ridgelines: land, lineWidth } = options;
	const looks = looksOf(options, places);
	const xAt = (at: number) => places.xs[at] ?? places.xs[0] + at * places.step;
	const nearest = lines[lines.length - 1];
	const shorter = Math.min(box.maxX - box.minX, box.maxY - box.minY);
	const origin = middleOf(box);
	const glows = land.glowStrength > 0 && land.glowReach > 0;
	const isFilled = land.landFill !== "none";
	const hasBreak = land.colorsBy === "peaks" && !isFilled;
	const breaks =
		hasBreak && markColorsOf(colors).length > 1
			? [...new Set(land.peakBands.map((band) => band.from))].sort((a, b) => a - b)
			: [];
	// Made once, since making sure a shape holds what it should takes longer than drawing it.
	const plain = newShapeOf({
		name: "Line",
		origin,
		fill: null,
		stroke: NO_STROKE,
	} as Partial<TShape>);
	const shapeOf = (rest: Partial<TShape>): TShape => ({ ...plain, id: newId(), ...rest });
	const joined = lines.map(({ ys }) =>
		// A line colored bit by bit needs its bits.
		joinedRuns(ys, shorter * 0.00025, glows && !looks.isLinePlain ? 4 : LONGEST_CURVE),
	);

	// However many lines there are and however little room, there's ground to see between them.
	const widthOf = ({ along, gap }: ILine) =>
		Math.min(lineWidth * (1 + land.widthGrowth * along), gap * MOST_INK);
	const strokeOf = (line: ILine, paint: TPaint) =>
		patternStrokeOf({ ...options, lineWidth: widthOf(line) }, paint as TStroke["paint"]);
	/** A line's own paint over a stretch of it, as far as it's there. */
	const linePaintOf = (line: ILine, from: number, to: number, shown = 1): TPaint => {
		const air = looks.airAt(line);
		const colorAt = (at: number, height: number) => {
			const color = looks.lineAt(line, at, height);

			return shown < 1 ? mixed(air, color, shown) : color;
		};

		return looks.isLinePlain
			? { kind: "solid", color: hexOf(colorAt(0, 0)) }
			: paintAlong(line, { from, to, breaks: options.lineColor ? [] : breaks }, colorAt);
	};

	const landPaintOf = (line: ILine, top: number, floor: number): TPaint => {
		if (!isFilled) {
			return { kind: "solid", color: colors[0] };
		}

		if (land.landFill === "flat") {
			return looks.isLandPlain
				? { kind: "solid", color: hexOf(looks.landAt(line, 0)) }
				: paintAlong(line, { from: line.span[0], to: line.span[1], breaks: [] }, (at, height) =>
						looks.litLandAt(line, at, height),
					);
		}

		const air = looks.airAt(line);
		const colorAt = (height: number) =>
			mixed(looks.landAt(line, height), air, 0.88 * (1 - smoothly(0, 0.6, height)));
		const shareOf = (height: number) =>
			(line.base - height * line.rise - top) / Math.max(floor - top, 1e-6);
		const highest = Math.max((line.base - top) / Math.max(line.rise, 1e-6), 0);
		const spots = Array.from({ length: MIST_STEPS + 1 }, (_, i) => {
			const height = highest * (1 - i / MIST_STEPS);

			return { share: shareOf(height), color: colorAt(height) };
		});

		return paintOf([...spots, { share: 1, color: colorAt(0) }], "down");
	};

	const nets = lines.map((line, i) =>
		land.crossLineCount > 0 ? netBetween(line, lines[i + 1], places) : [],
	);

	const front = isFilled ? frontOf(options) : null;
	/** The front of filled land cut out as a slab, a little darker than what lies on it. */
	const faceOf = ({ top, foot }: NonNullable<typeof front>): TShape => {
		const idOf = numberedIds("f");
		const points = [top.right, top.left, foot.left, foot.right].map(([x, y]) =>
			pointOf(idOf(), x, y),
		);
		const [a, b, c, d] = points.map(({ id }) => id);
		const { handleA, handleB } = foot.edge;

		return shapeOf({
			name: "Front",
			points,
			edges: [
				edgeOf(idOf(), a, b, top.edge),
				edgeOf(idOf(), b, c),
				edgeOf(idOf(), c, d, handleA && handleB ? { handleA: handleB, handleB: handleA } : {}),
				edgeOf(idOf(), d, a),
			],
			fill: { kind: "solid", color: hexOf(mixed(looks.landAt(nearest, 0), rgbOf(colors[0]), 0.3)) },
		});
	};

	/** The land under a line, down to where the next one's covers it. */
	const areaOf = (i: number, hasLine: boolean): TShape => {
		const line = lines[i];
		const idOf = numberedIds("r");
		const { points, edges } = curvesOf(line, places, joined[i], [line.span], idOf);
		const next = lines[i + 1];
		const before = lines[i - 1];
		const gap = next ? next.base - line.base : before ? line.base - before.base : shorter * 0.05;
		const lowest = Math.max(...line.ys, ...(next?.ys ?? []));
		const floor = rounded(lowest + Math.max(gap, 0) * (next ? 0.2 : 1) + 1);
		// The nearest ends where the front of the slab begins, if it has one.
		const end = next ? null : front?.top;
		const right = pointOf(idOf(), ...(end?.right ?? [xAt(line.span[1]), floor]));
		const left = pointOf(idOf(), ...(end?.left ?? [xAt(line.span[0]), floor]));
		const hidden = { isHidden: true };
		const net = netOf(hasLine ? nets[i] : [], places, idOf);
		// The box its paint is laid across, as the display list has it.
		let top = Math.min(floor, ...net.points.map(({ y }) => y));
		points.forEach(({ y }, k) => {
			const [into, out] = [edges[k - 1]?.handleB, edges[k]?.handleA];
			top = Math.min(top, y, y + (into?.[1] ?? 0) / 1.5, y + (out?.[1] ?? 0) / 1.5);
		});

		return shapeOf({
			name: `Line ${i + 1}`,
			points: [...points, right, left, ...net.points],
			edges: [
				...edges,
				edgeOf(idOf(), points[points.length - 1].id, right.id, hidden),
				edgeOf(idOf(), right.id, left.id, { ...hidden, ...end?.edge }),
				edgeOf(idOf(), left.id, points[0].id, hidden),
				...net.edges,
			],
			fill: landPaintOf(line, top, floor),
			stroke: hasLine ? strokeOf(line, linePaintOf(line, ...line.span)) : plain.stroke,
			opacity: clamp(line.shown, 0, 1),
		});
	};

	const sides = land.rims.length > 0 ? sidesOfLand(options, lines, places) : [];
	/** The rims, over the land they run round. */
	const rimsOf = (seen: ReturnType<typeof seenOf> | null) => [
		...(front ? [faceOf(front)] : []),
		...land.rims.map((rim, i) =>
			shapeOf({
				name: `Rim ${i + 1}`,
				...rimOf(options, rim, places, {
					sides: (seen?.sides ?? sides).flat(),
					back: backOf(lines, places, seen?.skyline ?? null),
					skyline: seen?.skyline ?? null,
				}),
				stroke: patternStrokeOf(
					{
						lineWidth: rounded(options.lineWidth * (1 + land.widthGrowth) * rim.width),
						lineStyle: "solid",
					},
					{
						kind: "solid",
						color: withAlpha(
							options.lineColor ?? rampOf(markColorsOf(colors), rim.tone),
							rim.opacity,
						),
					},
				),
				...(glows && {
					glow: {
						...plain.glow,
						enabled: true,
						radius: land.glowReach,
						strength: land.glowStrength,
					},
				}),
			}),
		),
	];

	// Filled land hides what's behind it anyway, and one shape a line is half as many.
	if (!glows && (land.hiddenLines === "covered" || (isFilled && land.hiddenLines === "cut"))) {
		return [
			...lines.map((_, i) => areaOf(i, true)),
			...(sides.length > 0 ? rimsOf(seenOf(lines, places, nets, box, sides)) : []),
		];
	}

	const shapes: TShape[] = isFilled ? lines.map((_, i) => areaOf(i, false)) : [];
	const seen = land.hiddenLines === "shown" ? null : seenOf(lines, places, nets, box, sides);
	const hasBehind = hasSkyLight(options) || land.orbs.length > 0;

	if (seen && !isFilled && hasBehind) {
		shapes.push(silhouetteOf(seen.skyline, places, box.maxY, shapeOf, colors[0]));
	}

	/** What's drawn of a line, and of those that cross it on their way to the next. */
	const partsOf = (i: number, idOf: () => string, lookOf?: (at: number) => Partial<TEdge>) => {
		const stretches: TStretch[] = seen?.stretches[i] ?? [lines[i].span];
		const curves = curvesOf(lines[i], places, joined[i], stretches, idOf, lookOf);
		const net = netOf(seen?.nets[i] ?? nets[i], places, idOf, lookOf);

		return {
			points: [...curves.points, ...net.points],
			edges: [...curves.edges, ...net.edges],
		};
	};

	if (!glows) {
		for (const [i, line] of lines.entries()) {
			const cut = partsOf(i, numberedIds("r"));
			// All of it behind nearer land, or past the picture's edge: it's kept whole and hidden,
			// so every line has its shape and none comes and goes in the list as the view moves.
			const isHidden = cut.edges.length === 0;
			const parts = isHidden
				? curvesOf(line, places, joined[i], [line.span], numberedIds("r"))
				: cut;
			// Its colors are laid across what's drawn of it, however little that is.
			const across = parts.points.map(({ x }) => (x - places.xs[0]) / places.step);
			const [begins, ends] = line.span;
			const from = clamp(Math.min(...across), begins, ends);
			const to = clamp(Math.max(...across), begins, ends);
			const paint = linePaintOf(line, to > from ? from : begins, to > from ? to : ends, line.shown);
			shapes.push(
				shapeOf({ name: `Line ${i + 1}`, ...parts, stroke: strokeOf(line, paint), isHidden }),
			);
		}

		return [...shapes, ...rimsOf(seen)];
	}

	// All the lines in one shape, so they glow in one go however many there are.
	const idOf = numberedIds("r");
	const parts = lines.map((line, i) => {
		const width = rounded(widthOf(line));
		const air = looks.airAt(line);
		const lookAt = (at: number): Partial<TEdge> => {
			const height = line.heights[Math.round(at)];
			const color = mixed(air, looks.lineAt(line, at, height), line.shown);

			return { color: hexOf(color.map((value) => Math.round(value / 6) * 6) as TRgb), width };
		};
		const same = lookAt(0);
		const lookOf = looks.isLinePlain ? () => same : lookAt;

		return partsOf(i, idOf, lookOf);
	});
	shapes.push(
		shapeOf({
			name: "Lines",
			points: parts.flatMap((part) => part.points),
			edges: parts.flatMap((part) => part.edges),
			stroke: strokeOf(lines[lines.length - 1], { kind: "solid", color: colors[0] }),
			glow: { ...plain.glow, enabled: true, radius: land.glowReach, strength: land.glowStrength },
		}),
	);

	return [...shapes, ...rimsOf(seen)];
};

/**
 * The land's edge at the back, as far as it's in sight: along its farthest line, and the next
 * one with it, since a line that comes in at the back is flat there before it rises.
 */
const backOf = (lines: ILine[], places: IPlaces, skyline: Float64Array | null) => {
	const [farthest, next = farthest] = lines;
	const ys = farthest.ys.map((y, i) => Math.min(y, next.ys[i]));
	const [first, last] = [Math.ceil(farthest.span[0]), Math.floor(farthest.span[1])];
	const stretches: TStretch[] = [];
	let from: number | null = null;

	for (let i = first; i <= last; i++) {
		const isSeen = skyline === null || ys[i] <= skyline[i] + 0.4;

		if (isSeen && from === null) {
			from = i === first ? farthest.span[0] : i;
		}

		if (from !== null && (!isSeen || i === last)) {
			const to = isSeen ? farthest.span[1] : i - 1;

			if (to - from > 1) {
				stretches.push([from, to]);
			}

			from = null;
		}
	}

	const joined = joinedRuns(ys, places.step * 0.05, LONGEST_CURVE);

	return curvesOf({ ...farthest, ys }, places, joined, stretches, numberedIds("b"));
};

/** The land's two sides, from each line's ends to the next one's, and to its corners. */
const sidesOfLand = (options: TPatternOptions, lines: ILine[], { xs, step }: IPlaces) => {
	const { corners } = slabOf(options, 0);

	return lines.map((line, i): TPiece[] => {
		const next = lines[i + 1];
		const endsOf = ({ ys, span }: ILine) =>
			span.map((at): TVec => {
				const place = Math.min(Math.floor(at), ys.length - 2);

				return [xs[at] ?? xs[0] + at * step, yBetween(ys, place, at - place)];
			});
		const [here, there] = [endsOf(line), next ? endsOf(next) : [corners[3], corners[2]]];
		const pieces: TPiece[] = here.map((end, side) => [end, there[side]]);

		return i > 0 ? pieces : [...here.map((end, side): TPiece => [corners[side], end]), ...pieces];
	});
};

/**
 * The slab the land lies on as if it were flat, so far out from it: its corners from the back
 * left round to the front left, and how far its back and front bow down there.
 */
const slabOf = (options: TPatternOptions, out: number) => {
	const { box, ridgelines: land } = options;
	const { left, right, top, bottom, height } = landViewOf(options);
	const [middle, half] = [(left + right) / 2, (right - left) / 2];
	const cornerOf = (side: -1 | 1, isFront: boolean): TVec => {
		const wide = half * (isFront ? 1 : land.backWidth);
		const bowed = land.horizonCurve * (wide / half) ** 2 * height * 0.25;

		return [middle + side * (wide + out), (isFront ? bottom + out : top - out) + bowed];
	};
	const corners = [cornerOf(-1, false), cornerOf(1, false), cornerOf(1, true), cornerOf(-1, true)];

	return { corners, middle, half, bow: land.horizonCurve * height * 0.25, floor: box.maxY };
};

/** How much of the way the sides run together going back, the front's edges do going down. */
const FRONT_LEAN = 0.78;

/** How far in the front's foot is on either side, so far down: seen from above it's a little narrower. */
const frontLeanOf = (options: TPatternOptions, down: number) => {
	const { corners, half } = slabOf(options, 0);
	const [backLeft, , , frontLeft] = corners;
	const slant =
		(half * (1 - options.ridgelines.backWidth)) / Math.max(frontLeft[1] - backLeft[1], 1);

	return Math.min(slant * FRONT_LEAN * down, half * 0.9);
};

/** The front of the slab, for land that's filled: as deep as the deepest rim on its edge. */
const frontOf = (options: TPatternOptions) => {
	const { box, ridgelines: land } = options;
	const drop = Math.max(0, ...land.rims.map((rim) => (rim.offset === 0 ? rim.drop : 0)));

	if (drop === 0) {
		return null;
	}

	const { corners, bow } = slabOf(options, 0);
	const [, , right, left] = corners;
	const down = drop * (box.maxY - box.minY);
	const inward = frontLeanOf(options, down);
	const feet: [TVec, TVec] = [
		[left[0] + inward, left[1] + down],
		[right[0] - inward, right[1] + down],
	];
	/** An edge of it from right to left, bowed as the lines are. */
	const bowedOver = (wide: number): Partial<TEdge> =>
		bow > 0 ? { handleA: [-wide / 3, -bow * (4 / 3)], handleB: [wide / 3, -bow * (4 / 3)] } : {};

	return {
		top: { left, right, edge: bowedOver(right[0] - left[0]) },
		foot: { left: feet[0], right: feet[1], edge: bowedOver(feet[1][0] - feet[0][0]) },
	};
};

/** The edges of the land a rim right on it follows, and where the land ends in the sky. */
interface IRimmed {
	sides: TPiece[];
	back: Pick<TShape, "points" | "edges">;
	skyline: Float64Array | null;
}

/** A rim's points and edges, without what the land in front of it hides. */
const rimOf = (
	options: TPatternOptions,
	rim: TSettings["rims"][number],
	{ xs, step }: IPlaces,
	{ sides, back, skyline }: IRimmed,
): Pick<TShape, "points" | "edges"> => {
	const { box } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const out = rim.offset * Math.min(width, height);
	const { corners, middle, half, bow } = slabOf(options, out);
	const [backLeft, backRight, frontRight, frontLeft] = corners;
	const idOf = numberedIds("e");
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	/** The point at a place, one for all that end there. */
	const at = ([x, y]: TVec) => {
		const known = points.find((one) => Math.hypot(one.x - x, one.y - y) < 0.02);
		const point = known ?? pointOf(idOf(), x, y);

		if (!known) {
			points.push(point);
		}

		return point.id;
	};
	const join = (a: TVec, b: TVec, rest: Partial<TEdge> = {}) => {
		if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.02) {
			edges.push(edgeOf(idOf(), at(a), at(b), rest));
		}
	};
	/** An edge of the slab from side to side, bowed as the lines are, over a stretch of its way. */
	const across = ([a, b]: [TVec, TVec], [from, to]: [number, number]) => {
		const [start, end] = [lerp(a[0], b[0], from), lerp(a[0], b[0], to)];
		const flat = a[1] - bow * ((a[0] - middle) / half) ** 2;
		const yOf = (x: number) => flat + bow * ((x - middle) / half) ** 2;
		const leanOf = (x: number) => (2 * bow * (x - middle)) / half ** 2;
		const third = (end - start) / 3;
		join([start, yOf(start)], [end, yOf(end)], {
			...(bow > 0 && {
				handleA: [rounded(third), rounded(leanOf(start) * third)],
				handleB: [rounded(-third), rounded(-leanOf(end) * third)],
			}),
		});
	};

	if (out > 0) {
		// The back, where no land stands before it.
		const isHiddenAt = (share: number) => {
			const x = lerp(backLeft[0], backRight[0], share);
			const y =
				backLeft[1] - bow * (((backLeft[0] - middle) / half) ** 2 - ((x - middle) / half) ** 2);
			const place = Math.round((x - xs[0]) / step);

			return skyline !== null && place >= 0 && place < xs.length && skyline[place] < y - 0.8;
		};
		const CHECKS = 512;
		let from: number | null = null;

		for (let i = 0; i <= CHECKS; i++) {
			const isHidden = isHiddenAt(i / CHECKS);

			if (!isHidden && from === null) {
				from = i / CHECKS;
			}

			if (from !== null && (isHidden || i === CHECKS)) {
				across([backLeft, backRight], [from, isHidden ? (i - 1) / CHECKS : 1]);
				from = null;
			}
		}

		join(backRight, frontRight);
		join(frontLeft, backLeft);
	} else {
		const placeOf = new Map(back.points.map(({ id, x, y }): [string, TVec] => [id, [x, y]]));

		for (const { a, b, handleA, handleB } of back.edges) {
			join(placeOf.get(a) ?? backLeft, placeOf.get(b) ?? backRight, { handleA, handleB });
		}

		// A scrap of it in sight between two hills would only be a dot.
		for (const chain of chainsOf(straightened(sides))) {
			const long = chain.reduce((sum, run) => sum + distance(...run), 0);

			if (long > options.lineWidth * rim.width * 4) {
				chain.forEach((run) => {
					join(...run);
				});
			}
		}
	}

	across([frontLeft, frontRight], [0, 1]);

	if (rim.drop > 0) {
		// Seen from above, the front's own edges run together a little on their way down.
		const down = rim.drop * height;
		const inward = frontLeanOf(options, down);
		const feet: [TVec, TVec] = [
			[frontLeft[0] + inward, frontLeft[1] + down],
			[frontRight[0] - inward, frontRight[1] + down],
		];
		join(frontLeft, feet[0]);
		join(frontRight, feet[1]);
		across(feet, [0, 1]);
	}

	return { points, edges };
};

const distance = (a: TVec, b: TVec) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Pieces in the order they come, those that go on from each other together. */
const chainsOf = (pieces: TPiece[]): TPiece[][] => {
	const chains: TPiece[][] = [];

	for (const piece of pieces) {
		const chain = chains.find((one) => distance(one[one.length - 1][1], piece[0]) < 0.02);

		if (chain) {
			chain.push(piece);
		} else {
			chains.push([piece]);
		}
	}

	return chains;
};

/** Pieces that go on from each other in a straight line made one. */
const straightened = (pieces: TPiece[]): TPiece[] => {
	const made: TPiece[] = [];

	for (const [a, b] of pieces) {
		const i = made.findIndex(([, end]) => distance(end, a) < 0.02);
		const before = made[i];

		if (before) {
			const [start, end] = before;
			const [wayX, wayY] = [b[0] - start[0], b[1] - start[1]];
			const off = Math.abs((end[0] - start[0]) * wayY - (end[1] - start[1]) * wayX);

			if (off / (Math.hypot(wayX, wayY) || 1) < 0.15) {
				made[i] = [start, b];
				continue;
			}
		}

		made.push([a, b]);
	}

	return made;
};

/** All of the land as one shape in the ground's color, to hide what's in the sky behind it. */
const silhouetteOf = (
	skyline: Float64Array,
	{ xs }: IPlaces,
	floor: number,
	shapeOf: (rest: Partial<TShape>) => TShape,
	color: string,
): TShape => {
	const idOf = numberedIds("s");
	const points = [
		...xs.map((x, i) => pointOf(idOf(), x, Math.min(skyline[i], floor))),
		pointOf(idOf(), xs[xs.length - 1], floor + 1),
		pointOf(idOf(), xs[0], floor + 1),
	];
	const edges = points.map((point, i) =>
		edgeOf(idOf(), point.id, points[(i + 1) % points.length].id),
	);

	return shapeOf({ name: "Ground", points, edges, fill: { kind: "solid", color } });
};

type TThrown = Omit<TPatternOptions, "box">;

/** The looks a random land is thrown in: how it's seen and drawn, which only goes well together. */
type TLook = "pen" | "night" | "mist" | "relief" | "planet" | "flight";
const LOOKS: TLook[] = [
	...Array<TLook>(5).fill("pen"),
	...Array<TLook>(5).fill("night"),
	...Array<TLook>(4).fill("mist"),
	...Array<TLook>(4).fill("relief"),
	...Array<TLook>(2).fill("planet"),
	...Array<TLook>(3).fill("flight"),
];

interface IThrows {
	share: (low: number, high: number) => number;
	often: (chance: number) => boolean;
	pick: <TItem>(items: readonly TItem[]) => TItem;
}

/** Two or three orbs for a random land that has one: its own, and what goes well with it. */
const skyOfSeveral = (
	{ colors, ridgelines }: Pick<TThrown, "colors" | "ridgelines">,
	{ share, often, pick }: IThrows,
	isDark: boolean,
): TOrb[] => {
	const [own] = ridgelines.orbs;
	const { roomAbove } = ridgelines;
	const marks = markColorsOf(colors);
	// The colors that stand out from the ground, the clearest first.
	const clearOf = (color: string) => Math.abs(lightnessOf(color) - lightnessOf(colors[0]));
	const tones = marks
		.map((color, i) => ({ tone: i / Math.max(marks.length - 1, 1), clear: clearOf(color) }))
		.sort((a, b) => b.clear - a.clear)
		.filter(({ clear }, i) => i === 0 || clear > 0.3)
		.map(({ tone }) => Math.round(tone * 100) / 100);
	const [first, second = first] = tones;
	const side = often(0.5) ? 1 : -1;
	const middle = (out: number) => Math.round((0.5 + side * out) * 100) / 100;
	const down = (y: number) => Math.round(y * 100) / 100;
	const another = (orbs: TOrb[], changed: Partial<TOrb>): TOrb[] => [
		...orbs,
		{ ...own, id: `o${orbs.length + 1}`, ...changed },
	];
	// Land that ends in the picture has nothing to hide the lower half of a planet beside it.
	const isFramed = ridgelines.roomBeside > 0;

	switch (isFramed ? "row" : pick(["planet", "planet", "pair", "pair", "row"])) {
		case "planet": {
			// A large planet rising behind the land, and a small moon in front of its edge or beside it.
			const size = share(0.55, 0.85);
			const planet = {
				...own,
				style: pick(["full", "full", "fading", "lines"] as const),
				size,
				x: middle(share(0.12, 0.26)),
				y: down(roomAbove - size * share(0.12, 0.26)),
				tone: second,
				halo: isDark ? share(0, 0.35) : 0,
				shine: own.shine * 0.6,
			};
			const moon = share(0.09, 0.15);
			const isInFront = often(0.55);
			const orbs = another([planet], {
				style: "full",
				size: moon,
				x: isInFront ? planet.x : middle(-share(0.14, 0.28)),
				y: down(
					Math.max(
						isInFront ? planet.y - size * share(0.22, 0.3) : roomAbove * share(0.3, 0.55),
						moon * 0.8,
					),
				),
				tone: first,
			});

			return orbs;
		}
		case "pair": {
			// Two suns side by side, the lower one the smaller.
			const size = share(0.2, 0.3);
			const large = { ...own, size, x: middle(share(0.08, 0.16)), y: own.y, tone: first };
			const small = size * share(0.5, 0.72);

			return another([{ ...large, y: down(Math.max(roomAbove - share(0.1, 0.2), size * 0.6)) }], {
				size: Math.round(small * 100) / 100,
				x: middle(-share(0.16, 0.24)),
				y: down(Math.max(roomAbove - share(0.04, 0.12), small * 0.7)),
				tone: second,
			});
		}
		default:
			// Three, each where there's room for it. Nobody placed them, so the next throw may do as it likes.
			return [0, 1].reduce(
				(orbs) => [
					...orbs,
					{ ...newOrb({ colors, ridgelines: { ...ridgelines, orbs } }), isPlaced: false },
				],
				[own],
			);
	}
};

/** A random land's settings, composed: `thrown` is what each setting got by itself. */
export const ridgelinesLook = <T extends TThrown>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const between = (low: number, high: number, step = 0.01) =>
		Math.round((low + random() * (high - low)) / step) * step;
	const share = (low: number, high: number) => Math.round(between(low, high) * 100) / 100;
	const whole = (low: number, high: number) => Math.round(between(low, high, 1));
	const pick = <TItem>(items: readonly TItem[]) => items[Math.floor(random() * items.length)];
	const often = (chance: number) => random() < chance;
	const either = (value: number) => (often(0.5) ? -value : value);

	const look = pick(LOOKS);
	const isDarkOf = (colors: string[]) => lightnessOf(colors[0]) < 0.45;
	const wantsDark = look === "planet" || look === "flight";
	const fitting = sets.filter(({ colors }) => !wantsDark || isDarkOf(colors));
	// Any other set goes on its darkest color, where each of the rest can be read.
	const [ground] = [...thrown.colors].sort((a, b) => lightnessOf(a) - lightnessOf(b));
	const other = [ground, ...thrown.colors.filter((color) => color !== ground)];
	const colors = often(0.85) && fitting.length > 0 ? pick(fitting).colors : other;
	const isDark = isDarkOf(colors);
	const variant = pick(
		{
			pen: ["massif", "massif", "range", "islands", "crater", "crater", "dunes", "valley"],
			night: ["range", "range", "islands", "islands", "dunes", "valley", "massif"],
			mist: ["range", "range", "range", "dunes", "massif"],
			relief: ["range", "range", "massif", "dunes", "dunes", "islands", "crater"],
			planet: ["islands", "islands", "range", "crater", "dunes"],
			flight: ["valley", "valley", "range", "islands"],
		}[look],
	);
	const hasMiddle = variant === "massif" || variant === "crater";
	const land = { ...thrown.ridgelines, spread: share(0.25, 0.65), likeness: share(0.35, 0.65) };
	const [orb] = RidgelinesSchema.parse({}).orbs;
	const [light] = land.lights;
	const litFromBeside = (strength: number) => {
		land.lights = [{ ...light, strength }];
	};
	const sun = (chance: number, styles: TOrb["style"][], shine: number) => {
		const [has, style] = [often(chance), pick(styles)];
		const size = share(0.18, 0.42);
		// Over the horizon, or setting behind it.
		const y = Math.max(land.roomAbove - share(-0.03, 0.2), size * 0.35);
		const x = often(0.4) ? 0.5 : share(0.22, 0.78);
		const tone = often(0.75) ? 1 : 0.5;
		// Light can't shine on paper.
		const halo = isDark && often(0.6) ? share(0.3, 0.9) : 0;
		land.orbs = has
			? [{ ...orb, style, size, x, y: Math.round(y * 100) / 100, tone, shine, halo }]
			: [];
	};
	const seen: Partial<TThrown> = { lineStyle: "solid" };

	switch (look) {
		case "pen":
			seen.count = whole(26, 64);
			seen.size = whole(110, 240);
			seen.height = share(0.4, 0.7);
			seen.lineWidth = pick([1.5, 1.5, 2, 2.5]);
			land.roomBeside = share(0.1, 0.2);
			land.roomAbove = share(0.32, 0.42);
			land.roomBelow = share(0.1, 0.2);
			land.depth = share(0, 0.4);
			litFromBeside(often(0.25) ? either(share(0.4, 0.8)) : 0);
			land.colorsBy = pick(["line", "line", "height", "peaks"]);
			sun(0.15, ["full", "ring", "lines"], 0);
			break;
		case "mist":
			seen.count = whole(5, 9);
			seen.size = whole(240, 420);
			seen.height = share(0.35, 0.6);
			seen.stray = share(0.5, 0.9);
			seen.lineWidth = 1;
			seen.lineOpacity = often(0.5) ? 0 : 0.7;
			land.landFill = "mist";
			land.spread = share(0.8, 1);
			land.likeness = share(0.05, 0.3);
			land.roomBeside = 0;
			land.roomAbove = share(0.28, 0.42);
			land.roomBelow = share(-0.4, -0.28);
			land.depth = share(0.05, 0.35);
			land.tremble = 0;
			land.skyLight = isDark ? share(0.4, 1) : share(0, 0.4);
			sun(0.6, ["full", "full", "fading"], 0);
			break;
		case "relief":
			seen.count = whole(64, 100);
			seen.size = whole(200, 340);
			seen.height = share(0.35, 0.6);
			seen.stray = share(0.15, 0.5);
			seen.lineWidth = 0.5;
			seen.lineOpacity = pick([0, 0.4, 0.8]);
			land.landFill = "flat";
			land.likeness = share(0.72, 0.9);
			land.colorsBy = pick(["line", "height", "height", "peaks"]);
			litFromBeside(either(share(0.6, 1)));
			land.roomBeside = 0;
			land.roomAbove = share(0.32, 0.46);
			land.roomBelow = share(-0.2, -0.08);
			land.depth = share(0.3, 0.6);
			land.tremble = 0.05;
			land.skyLight = often(0.4) ? share(0.3, 0.8) : 0;
			sun(0.35, ["full", "fading"], 0);
			break;
		default: {
			const isPlanet = look === "planet";
			const isFlight = look === "flight";
			seen.count = whole(36, 72);
			seen.size = whole(150, 300);
			seen.height = share(0.32, 0.55);
			seen.lineWidth = pick([1.5, 1.5, 2, 2.5]);
			land.roomBeside = 0;
			land.roomAbove = share(0.34, 0.5);
			land.roomBelow = share(-0.25, -0.1);
			land.depth = isFlight ? share(0.6, 0.9) : share(0.3, 0.65);
			land.horizonCurve = isPlanet ? share(0.4, 1) : 0;
			land.winding = isFlight ? share(0.2, 0.6) : 0;
			land.crossLineCount = isFlight && often(0.5) ? whole(14, 34) : 0;
			litFromBeside(often(0.35) ? either(share(0.5, 0.9)) : 0);
			land.colorsBy = pick(["line", "line", "line", "height", "peaks"]);
			sun(
				isPlanet ? 0.5 : 0.65,
				["full", "full", "fading", "ring", "lines"],
				["islands", "valley"].includes(variant) ? share(0.4, 0.9) : 0,
			);
			const glows = often(isFlight ? 0.5 : 0.15);
			// Light can't shine on paper.
			land.glowStrength = glows && isDark ? share(0.5, 1.2) : 0;
			land.glowReach = whole(8, 24);
		}
	}

	if (seen.lineWidth && seen.lineWidth >= 2 && often(0.2)) {
		// Broken lines need to be wide, or they all but go.
		seen.lineStyle = pick(["dashed", "dotted"]);
	}

	if (land.colorsBy === "peaks") {
		land.peakBands = land.peakBands.map((band) => ({ ...band, from: land.peakLine }));
	}

	const [x, y] = hasMiddle ? [share(0.38, 0.62), share(0.45, 0.6)] : [0.5, share(0, 1)];
	land.landShift = hasMiddle ? 0 : Math.round((y - 0.5) * 200) / 100;
	const [landform] = RidgelinesSchema.parse({}).landforms;
	const shape = variant === "crater" ? "crater" : "mountain";
	const { height = thrown.height } = seen;
	// One mountain or crater where the land is a plain, and nothing on a land of its own: any more
	// is for someone to put there.
	land.landforms = hasMiddle
		? [{ ...landform, shape, x, y, height, width: widthAtSpread(shape, land.spread) }]
		: [];

	// Now and then there's more than one up, thrown last so that nothing else is thrown otherwise.
	if (land.orbs.length > 0 && often(0.2)) {
		land.orbs = skyOfSeveral({ colors, ridgelines: land }, { share, often, pick }, isDark);

		// Its light falls on the land from where each of them is.
		if (land.landFill !== "mist" && isDark && often(0.6)) {
			litFromBeside(0);
			land.orbs = land.orbs.map((one) => ({ ...one, slopeLight: share(0.4, 0.8) }));
		}
	}

	// Now and then a planet's lines are tilted, or it fades to a side.
	if (often(0.3)) {
		const tilt = Math.round(either(whole(12, 32)));
		const side = Math.round(either(whole(55, 110)));
		land.orbs = land.orbs.map((one) =>
			one.style === "lines"
				? { ...one, angle: tilt }
				: one.style === "fading"
					? { ...one, angle: side }
					: one,
		);
	}

	return {
		...thrown,
		...seen,
		colors,
		colorShares: [],
		variant,
		ridgelines: land,
	};
};
