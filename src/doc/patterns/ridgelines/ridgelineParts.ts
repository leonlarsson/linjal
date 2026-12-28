import type { TShape } from "#/doc/schema/shape";
import { parseColor, toHex } from "#/lib/color";
import { clamp, lerp, seededRandom, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { rampOf } from "../shared/parts";

/**
 * Ridgelines: a land seen from the side, drawn in level lines one in front of the other, each
 * rising where the land does and hiding what's behind it.
 *
 * Every line is one height for each place across, and all lines share those places, so where one
 * hides another is found by comparing heights. The land itself is noise on a cylinder: across the
 * picture is along it, and from back to front is round it. A view that travels on for as many
 * lines as there are is once round, back where it started, with no seam to hide.
 */

export type TSettings = TPattern["ridgelines"];

export type TOrb = TSettings["orbs"][number];

/** How many lines are drawn at most. */
export const MOST_LINES = 120;

/** How many places across a line is measured at, at most, and about how far apart in px at least. */
export const MOST_PLACES = 512;

export const LEAST_STEP = 2.5;

/** How many places one curve of a line can span at most. */
export const LONGEST_CURVE = 32;

/** How many times finer than the places it's asked what hides what. */
export const FINER = 4;

export const smoothly = (from: number, to: number, value: number) => {
	const t = clamp((value - from) / (to - from), 0, 1);

	return t * t * (3 - 2 * t);
};

/** To a hundredth of a px, and never a zero with a minus sign. */
export const rounded = (value: number) => Math.round(value * 100) / 100 + 0;

/** Smooth noise in space from a seed: about -1 to 1, 0 on average, its bumps 1 apart. */
export const spaceNoise = (seed: number) => {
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
export interface ILine {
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
export interface IPlaces {
	xs: number[];
	step: number;
	/** The finest thing worth drawing, in px: a finer one would only look like noise. */
	finest: number;
}

/** How far round the land a line lies, and how far the nearest does. */
export interface IRound {
	turn: number;
	front: number;
}

/** Where on the page a line is: how far down the land, and how large things are there. */
export interface ISeen {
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
export interface ISpot {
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
export interface IGround {
	spread: number;
	sharpness: number;
	stray: number;
	/** Whether its long waves run off to the left or the right. */
	side: number;
}

/** What of a line in waves stays as it is while they run: worked out once, not for every frame. */
export interface IStillLine {
	/** How rough the line is at each place, and how much of each of its waves the land takes there. */
	roughs: Float64Array;
	shares: Float64Array[];
	/** The roughness what stands on the land asked for, in the order it did. */
	asked: number[];
	trembles: Float64Array;
}

export type TRgb = [number, number, number];

export const rgbOf = (color: string): TRgb => {
	const { r, g, b } = parseColor(color);

	return [r, g, b];
};

export const hexOf = ([r, g, b]: TRgb) => toHex({ r, g, b, a: 1 });

export const mixed = (a: TRgb, b: TRgb, t: number): TRgb => [
	lerp(a[0], b[0], t),
	lerp(a[1], b[1], t),
	lerp(a[2], b[2], t),
];

/** How many colors a run through the pattern's colors is worked out in. */
const RAMP_STEPS = 64;

/** The colors along a run of them, worked out once, since a land asks for thousands. */
export const runOf = (colors: string[]) => {
	const ramp = Array.from({ length: RAMP_STEPS + 1 }, (_, i) =>
		rgbOf(rampOf(colors, i / RAMP_STEPS)),
	);

	return (share: number): TRgb => {
		const at = clamp(share, 0, 1) * RAMP_STEPS;
		const from = Math.min(Math.floor(at), RAMP_STEPS - 1);

		return mixed(ramp[from], ramp[from + 1], at - from);
	};
};

/** A sun, a moon or a planet as it's drawn: where it is, and what's nearer and may hide it. */
export interface IOrb {
	orb: TOrb;
	at: TVec;
	radius: number;
	color: string;
	/** Its number in the list, the farthest 1. */
	place: number;
}

/** A round hole in an orb, where a nearer one stands. */
export interface IHole {
	at: TVec;
	radius: number;
	/** How much of the orb is still seen in it: none at 0. */
	shows: number;
}

export type TOutline = Pick<TShape, "points" | "edges" | "surfaces">;

/** What colors the land, and the lines drawn over it. */
export interface ILooks {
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

/** One stretch of a line that shows, as places along it (3.5 is halfway from the 4th to the 5th). */
export type TStretch = [number, number];

/** A straight piece of a line that crosses the others: where it starts, and where it ends. */
export type TPiece = [TVec, TVec];

/** The edges of the land a rim right on it follows, and where the land ends in the sky. */
export interface IRimmed {
	sides: TPiece[];
	back: Pick<TShape, "points" | "edges">;
	skyline: Float64Array | null;
}

export const distance = (a: TVec, b: TVec) => Math.hypot(a[0] - b[0], a[1] - b[1]);
