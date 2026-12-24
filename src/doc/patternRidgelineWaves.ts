import { clamp, lerp, mod, seededRandom, TAU } from "#/lib/math";

import type { TPatternOptions } from "./patternParts";

/**
 * Ridgelines' Waves: each line runs in a few waves that add up, highest in the middle of the land.
 *
 * As `flowShift` goes, every line's waves run along it at a pace of its own, a whole number of
 * lengths for each turn. All the waves of a line go by its one pace, so a crest slides along in one
 * piece, however they differ from line to line: with paces of their own they'd only shimmer where
 * they are. (Waves half as long that pass twice as often keep up with the long ones.) And no line
 * goes at the pace of the ones beside it, or they'd read as sheets moving together. So once a turn
 * all of them are in step, their crests in rows through the land, and between two such moments they
 * cross and tangle; and a whole turn on, each is back where it was.
 */

/** Smooth noise in space, about -1 to 1. */
type TNoise = (x: number, y: number, z: number) => number;

/** How far on each line's pace is from the last one's, as a share of all there are, give or take. */
const GOLDEN = (Math.sqrt(5) - 1) / 2;
/** How far the pace and the length of a line's waves are from the usual at the most, as a share. */
const MOST_PACE = 0.75;
const MOST_LONGER = 0.6;

/**
 * How far a line's pace is from the usual, from -1 to 1: spread evenly over the lines, and never
 * near that of the line beside it.
 */
export const ownPaceOf = (seed: number, label: number) => {
	const chance = seededRandom(seed * 131 + label * 7919 + 17)();
	return mod(label * GOLDEN + chance * 0.2, 1) * 2 - 1;
};

const smoothly = (from: number, to: number, value: number) => {
	const t = clamp((value - from) / (to - from), 0, 1);
	return t * t * (3 - 2 * t);
};

/** How high a wave is at a share of its length, 1 at its crest: rounded, or pointed when sharp. */
const crestAt = (share: number, sharpness: number) => {
	const round = 0.5 + 0.5 * Math.cos(share * TAU);
	return lerp(round, 1 - Math.abs(Math.sin(share * TAU * 0.5)), sharpness);
};

export interface IWavedLine {
	/** Which line it is, and how far it lies from the back (0) to the front (1). */
	label: number;
	along: number;
}

export interface IWavedSpot {
	/** How far along the land it is from its middle, in times the land's size, and in times its half. */
	along: number;
	beside: number;
	/** How rough it is there, from 0 to about 1. */
	rough: number;
}

/**
 * Gives a line's own waves at its places, from 0 to about 1 (`swell`), and how much of them the
 * land takes there (`share`): most in its middle, and none at its ends. What stands on the land can
 * be made of the same waves, wherever it is.
 */
export const lineWavesOf = (
	options: TPatternOptions,
	noise: TNoise,
	{ many, drift }: { many: number; drift: [number, number] },
) => {
	const { ridgelines: land, seed, stray, flowShift } = options;
	const waves = land.waves.filter(({ height }) => height > 0);
	const whole = waves.reduce((sum, { height }) => sum + height, 0) || 1;
	// How many lines are about alike: a few at least, or nearly all of them.
	const alike = 1.4 * (Math.max(many, 4) / 3) ** land.likeness;
	const sinceInStep = mod(flowShift, 1) - land.inStepAt;
	const reach = 0.26 + land.spread * 0.95;

	return ({ label, along }: IWavedLine) => {
		const strays = ownPaceOf(seed, label);
		const longer = noise(5.47, label / alike + 0.17, land.landShift * 2.3 + 8.4);
		const own = waves.map((wave) => {
			// Whole numbers of lengths, or the line wouldn't be back where it was after a turn.
			const turns = wave.turns + Math.round(wave.turns * MOST_PACE * land.waveDrift * strays);
			return {
				height: wave.height / whole,
				length: wave.length * (1 + longer * MOST_LONGER * (1 - land.likeness * 0.6)),
				shift: wave.place - mod(turns * sinceInStep, 1),
			};
		});
		const tall = noise(
			41.3 + drift[0],
			label / (alike * 1.8) + drift[1],
			land.landShift * 2.3 + 1.7,
		);
		const depth = many === 1 ? 1 : smoothly(-0.02, 0.42, along) * (1 - smoothly(0.42, 1.02, along));
		const high = clamp(0.86 + tall * 0.75, 0.25, 1.25);
		return ({ along: at, beside, rough }: IWavedSpot) => {
			let sum = 0;
			for (const { height, length, shift } of own) {
				sum += height * crestAt(at / length + shift, land.sharpness);
			}
			return {
				swell: high * Math.max(sum * 1.15 + (rough - 0.5) * 0.5 * stray, 0),
				share: depth * Math.exp(-2.4 * (beside / reach) ** 2),
			};
		};
	};
};
