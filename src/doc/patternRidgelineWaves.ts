import { clamp, lerp, mod, seededRandom } from "#/lib/math";

import { boxOf, landViewOf, reachUpOf, type TPictureSize } from "./patternLandforms";
import type { TPatternOptions } from "./patternParts";
import { RidgelinesWaveSchema, type TPattern } from "./schema";

/**
 * Ridgelines' Waves: each line runs in a few waves that add up, each highest at a place of its own
 * (the middle of the land, unless it's moved) and rolling along the lines, or at an angle to them.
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
	const off = Math.sin(share * Math.PI);
	return 1 - lerp(off * off, Math.abs(off), sharpness);
};

/** What the waves a land starts with add up to: as high as that, they're as high as the land. */
export const USUAL_HEIGHT = 0.6 + 0.25 + 0.1;

export interface IWavedLine {
	/** Which line it is, and how far it lies from the back (0) to the front (1). */
	label: number;
	along: number;
	/** How far the land's middle is from its side there, in times the land's size. */
	half: number;
}

/** The places of a line, each by how far along the land it is from its middle. */
interface IWavePlaces {
	/** In times the land's size. */
	ats: Float64Array;
	/** How rough the line is there. */
	roughs: Float64Array;
	/** How much of each wave the land takes there (`sharesOf()`). */
	shares: Float64Array[];
}

const degrees = Math.PI / 180;

/**
 * A line's own waves. `fill()` gives them at its places from 0 to about 1: as they lie on the land
 * (`rises`, each as high as it is and where it is), and all through (`swells`, sharing out one
 * height), which what stands on the land can be made of wherever it is. `sharesOf()` is how much
 * the land takes of each at places given by how far they are from its middle in times its half:
 * most where the wave is highest, and less and less from there. Those shares stay as they are
 * while the waves run.
 */
export const lineWavesOf = (
	options: TPatternOptions,
	noise: TNoise,
	{ many, drift, deep }: { many: number; drift: [number, number]; deep: number },
) => {
	const { ridgelines: land, seed, stray, flowShift } = options;
	const whole = land.waves.reduce((sum, { height }) => sum + height, 0);
	const level = whole / USUAL_HEIGHT;
	// With all of them flat, what stands on the land still runs in them; with none, it stands still.
	const waves = whole > 0 ? land.waves.filter(({ height }) => height > 0) : land.waves;
	// How many lines are about alike: a few at least, or nearly all of them.
	const alike = 1.4 * (Math.max(many, 4) / 3) ** land.likeness;
	const sinceInStep = mod(flowShift, 1) - land.inStepAt;
	const reach = 0.26 + land.spread * 0.95;
	const [first] = waves;
	const isTogether = waves.every(
		({ x, y, width, depth }) =>
			x === first.x && y === first.y && width === first.width && depth === first.depth,
	);

	return ({ label, along, half }: IWavedLine) => {
		const strays = ownPaceOf(seed, label);
		const longer = noise(5.47, label / alike + 0.17, land.landShift * 2.3 + 8.4);
		const own = waves.map((wave) => {
			// Whole numbers of lengths, or the line wouldn't be back where it was after a turn.
			const turns = wave.turns + Math.round(wave.turns * MOST_PACE * land.waveDrift * strays);
			const angle = wave.angle * degrees;
			const far = many === 1 ? 0 : (along - wave.y) * deep;
			return {
				height: whole > 0 ? wave.height / whole : 1 / waves.length,
				length: wave.length * (1 + longer * MOST_LONGER * (1 - land.likeness * 0.6)),
				shift: wave.place - mod(turns * sinceInStep, 1),
				middle: (2 * wave.x - 1) * half,
				across: wave.angle === 0 ? 1 : Math.cos(angle),
				down: wave.angle === 0 ? 0 : Math.sin(angle) * far,
			};
		});
		const tall = noise(
			41.3 + drift[0],
			label / (alike * 1.8) + drift[1],
			land.landShift * 2.3 + 1.7,
		);
		const high = clamp(0.86 + tall * 0.75, 0.25, 1.25);
		return {
			fill: ({ ats, roughs, shares }: IWavePlaces, rises: Float64Array, swells: Float64Array) => {
				for (let i = 0; i < ats.length; i++) {
					let sum = 0;
					let taken = 0;
					let most = 0;
					for (let k = 0; k < own.length; k++) {
						const { height, length, shift, middle, across, down } = own[k];
						const crest =
							height *
							crestAt(((ats[i] - middle) * across + down) / length + shift, land.sharpness);
						const share = shares[k][i];
						sum += crest;
						taken += crest * share;
						most = Math.max(most, share);
					}
					const rough = (roughs[i] - 0.5) * 0.5 * stray;
					const swell = high * Math.max(sum * 1.15 + rough, 0);
					swells[i] = own.length > 0 ? swell : 1;
					rises[i] =
						(isTogether ? swell * most : high * Math.max(taken * 1.15 + rough * most, 0)) * level;
				}
			},
			sharesOf: (besides: Float64Array): Float64Array[] => {
				const kept: Float64Array[] = [];
				for (const { x, y, width, depth } of waves) {
					if (isTogether && kept.length > 0) {
						kept.push(kept[0]);
						continue;
					}
					const taken =
						many === 1
							? 1
							: smoothly(y - 0.44 * depth, y, along) * (1 - smoothly(y, y + 0.6 * depth, along));
					const middle = 2 * x - 1;
					kept.push(
						besides.map(
							(beside) => taken * Math.exp(-2.4 * ((beside - middle) / (reach * width)) ** 2),
						),
					);
				}
				return kept;
			},
		};
	};
};

type TSettings = Omit<TPattern, "box">;
type TLand = TSettings["ridgelines"];
export type TLineWave = TLand["waves"][number];

const kept = (value: number) => Math.round(value * 1000) / 1000;

/** How far the horizon's curve brings a place down, so far across the picture. */
const sagAt = (land: TLand, x: number) => land.horizonCurve * (2 * x - 1) ** 2 * 0.25;

/** Where a wave is highest, on the land and over it, as shares of a picture. */
export const waveStandOf = (
	wave: TLineWave,
	{ height, ridgelines: land }: Pick<TSettings, "height" | "ridgelines">,
	size: TPictureSize,
) => {
	const view = landViewOf({ box: boxOf(size), ridgelines: land });
	const down = view.downAt(wave.y);
	const across = (2 * wave.x - 1) * view.widthAt(down);
	const x =
		(lerp(view.left, view.right, 0.5) + (across * (view.right - view.left)) / 2) / view.width;
	const y = (view.top + down * (view.bottom - view.top)) / view.height + sagAt(land, x);
	const tall = (height * wave.height) / USUAL_HEIGHT;
	return { x, y, tip: y - tall * reachUpOf(land, down, size) };
};

/** Where on its land a place in the picture is: on its edge, put outside it. */
const landPlaceAt = (land: TLand, x: number, y: number) => {
	const view = landViewOf({ box: boxOf({ width: 1, height: 1 }), ridgelines: land });
	const down = clamp((y - sagAt(land, x) - view.top) / (view.bottom - view.top), 0, 1);
	const half = ((view.right - view.left) / 2) * view.widthAt(down);
	return {
		x: kept(clamp((x - (view.left + view.right) / 2) / half / 2 + 0.5, 0, 1)),
		y: kept(view.alongAt(down)),
	};
};

/**
 * The waves with one put at a place in the picture. Those that lie where it lay go along: they add
 * up to one swell, as the ones a land starts with do.
 */
export const withWaveAt = (land: TLand, id: string, x: number, y: number): TLineWave[] => {
	const moved = land.waves.find((one) => one.id === id);
	const place = landPlaceAt(land, x, y);
	return land.waves.map((one) =>
		moved && one.x === moved.x && one.y === moved.y ? { ...one, ...place, isPlaced: true } : one,
	);
};

/** A wave with its tip at a height in the picture. */
export const withWaveTip = (
	wave: TLineWave,
	settings: Pick<TSettings, "height" | "ridgelines">,
	size: TPictureSize,
	tip: number,
): TLineWave => {
	const { y } = waveStandOf(wave, settings, size);
	const view = landViewOf({ box: boxOf(size), ridgelines: settings.ridgelines });
	const whole = settings.height * reachUpOf(settings.ridgelines, view.downAt(wave.y), size);
	const high = whole > 0 ? ((y - tip) / whole) * USUAL_HEIGHT : wave.height;
	return { ...wave, height: Math.round(clamp(high, 0, 2) * 100) / 100, isPlaced: true };
};

/**
 * One more wave. Put nowhere, it's a finer, lower and quicker one on top of those there; put at a
 * place in the picture, it's one like the first, there alone, with a crest right there.
 */
export const newWave = (
	{ ridgelines: land, flowShift }: Pick<TSettings, "ridgelines" | "flowShift">,
	id: string,
	at?: { x: number; y: number },
): TLineWave => {
	const [first] = land.waves;
	if (at) {
		const { turns } = RidgelinesWaveSchema.parse({ ...first, id });
		return RidgelinesWaveSchema.parse({
			...first,
			id,
			...landPlaceAt(land, at.x, at.y),
			place: kept(mod(turns * (mod(flowShift, 1) - land.inStepAt), 1)),
			height: Math.max(first?.height ?? 0, 0.5),
			width: 0.6,
			depth: 0.6,
			isPlaced: true,
		});
	}
	const finest = land.waves.reduce<TLineWave | null>(
		(found, one) => (found && found.length <= one.length ? found : one),
		null,
	);
	return RidgelinesWaveSchema.parse({
		...(finest && {
			...finest,
			height: kept(Math.max(finest.height * 0.6, 0.05)),
			length: kept(Math.max(finest.length * 0.55, 0.05)),
			turns: clamp(Math.round(finest.turns * 1.4), -60, 60),
		}),
		id,
		isPlaced: true,
	});
};
