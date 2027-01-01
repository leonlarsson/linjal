import { clamp, lerp, TAU } from "#/lib/math";

import { RIPPLE } from "./gradientBends";
import { playedSecondsOf } from "./gradientLoop";
import { BEND_KINDS, type TGradient } from "./gradientSchema";

/** How a gradient moves to sound: what's heard in a song, and what each part of a sound does. */

/** How many times a second a sound is listened to. */
export const HEARD_RATE = 100;

/**
 * What the beats are taken from: how much of a beat a rise in the low, middle and high parts is.
 * High ones come closer together than low ones, so their waves are smaller and `apart` is longer, in steps.
 */
export const BEAT_SOURCES = [
	{ id: "all", label: "All", hears: [0.8, 0.35, 0], size: 1, apart: 16 },
	{ id: "bass", label: "Bass", hears: [1, 0, 0], size: 1.2, apart: 16 },
	{ id: "mids", label: "Mids", hears: [0, 1, 0], size: 0.85, apart: 20 },
	{ id: "treble", label: "Treble", hears: [0, 0, 1], size: 0.6, apart: 24 },
] as const;

export type TBeatSource = (typeof BEAT_SOURCES)[number]["id"];

/** How strongly a sound is followed, 0 for not at all to 1, and what its beats are taken from. */
export interface IFollowed {
	strength: number;
	beats: TBeatSource;
}

export interface IBeat {
	/** In seconds from the start of the song. */
	at: number;
	/** How hard it hits, 0 to 1. */
	force: number;
}

/** What's heard in a song, each part from 0 to about 1, `HEARD_RATE` times a second. */
export interface ISound {
	seconds: number;
	/** Drums and bass, voices and tunes, and what hisses and rings. */
	low: Float32Array;
	mid: Float32Array;
	high: Float32Array;
	/** How far the picture has flowed by then: farther where it's loud. */
	flow: Float32Array;
	beats: Record<TBeatSource, IBeat[]>;
}

/** What's heard at one moment, whatever it's heard in. */
export interface ISoundNow {
	low: number;
	mid: number;
	high: number;
	/** The beats still seen: how long ago each was, in seconds, and which one it is from the first. */
	beats: { age: number; force: number; turn: number }[];
}

/** Lets through what's above a pitch or below it, in Hz, one sample after another. */
const filterOf = (kind: "above" | "below", pitch: number, sampleRate: number) => {
	const angle = (TAU * Math.min(pitch, sampleRate * 0.45)) / sampleRate;
	const cos = Math.cos(angle);
	const spread = Math.sin(angle) / Math.SQRT2;
	const whole = 1 + spread;
	const middle = (kind === "below" ? 1 - cos : -(1 + cos)) / whole;
	const side = Math.abs(middle) / 2;
	const [back1, back2] = [(-2 * cos) / whole, (1 - spread) / whole];
	let in1 = 0;
	let in2 = 0;
	let out1 = 0;
	let out2 = 0;

	return (sample: number) => {
		const out = side * (sample + in2) + middle * in1 - back1 * out1 - back2 * out2;
		in2 = in1;
		in1 = sample;
		out2 = out1;
		out1 = out;

		return out;
	};
};

/** What the low, middle and high parts of a sound are, one sample after another. */
export const partsHeard = (sampleRate: number) => {
	const isAboveLow = filterOf("above", 260, sampleRate);
	const isBelowHigh = filterOf("below", 3600, sampleRate);

	return [
		filterOf("below", 140, sampleRate),
		(sample: number) => isBelowHigh(isAboveLow(sample)),
		filterOf("above", 6200, sampleRate),
	];
};

/** The level that all but the loudest few of them stay under. */
const loudOf = (levels: Float32Array) =>
	levels.slice().sort()[Math.floor((levels.length - 1) * 0.96)] ?? 0;

/** The most a part is ever heard as: a little over what's loud. */
export const MOST_HEARD = 1.25;
/** How fast each part rises to what's heard, and how much of it is left a step later. */
export const RISES = 0.6;
export const FALLS = [0.93, 0.965, 0.9];

/** Up at once and down slowly, as a needle on a dial. */
export const easedTo = (now: number, wanted: number, rises: number, falls: number) =>
	wanted > now ? lerp(now, wanted, rises) : Math.max(wanted, now * falls);

const eased = (levels: Float32Array, loud: number, falls: number) => {
	let now = 0;

	return levels.map((level) => {
		now = easedTo(now, Math.min(level / loud, MOST_HEARD), RISES, falls);

		return now;
	});
};

/** How many steps back a rise is measured from. */
export const RISE_STEPS = 5;
/** How much louder than just before something has to be, to be a beat. */
const LEAST_FORCE = 0.22;

const beatsIn = (parts: Float32Array[], { hears, apart }: (typeof BEAT_SOURCES)[number]) => {
	const riseIn = (levels: Float32Array, i: number) =>
		Math.max(levels[i] - (levels[i - RISE_STEPS] ?? 0), 0);
	const rises = parts[0].map((_, i) =>
		parts.reduce((sum, levels, part) => sum + riseIn(levels, i) * hears[part], 0),
	);
	const beats: IBeat[] = [];
	let last = -apart;

	for (let i = 0; i < rises.length; i++) {
		const isPeak = rises[i] >= (rises[i - 1] ?? 0) && rises[i] > (rises[i + 1] ?? 0);

		if (isPeak && rises[i] > LEAST_FORCE && i - last >= apart) {
			beats.push({ at: i / HEARD_RATE, force: Math.min(rises[i], 1) });
			last = i;
		}
	}

	return beats;
};

/** How much faster a sound makes the picture flow, each part as loud as it is. */
export const flowIn = (low: number, mid: number, high: number) =>
	(low * 0.45 + mid * 0.4 + high * 0.15) ** 2;

/** Listens to a song, given as the samples of one channel. */
export const soundOf = (samples: Float32Array, sampleRate: number): ISound => {
	const step = sampleRate / HEARD_RATE;
	const count = Math.max(Math.ceil(samples.length / step), 1);
	const levels = Array.from({ length: 3 }, () => new Float32Array(count));
	const [isLow, isMid, isHigh] = partsHeard(sampleRate);

	for (let i = 0; i < samples.length; i++) {
		const at = Math.min(Math.floor(i / step), count - 1);
		const sample = samples[i];
		levels[0][at] += isLow(sample) ** 2;
		levels[1][at] += isMid(sample) ** 2;
		levels[2][at] += isHigh(sample) ** 2;
	}

	const heard = levels.map((level) => level.map((sum) => Math.sqrt(sum / step)));
	const louds = heard.map(loudOf);
	// A part that's hardly there stays quiet, rather than being turned up until it hisses.
	const least = Math.max(...louds) * 0.04 + 1e-4;
	const parts = heard.map((level, i) => eased(level, Math.max(louds[i], least), FALLS[i]));
	const [low, mid, high] = parts;
	const flow = new Float32Array(count);

	for (let i = 1; i < count; i++) {
		flow[i] = flow[i - 1] + flowIn(low[i], mid[i], high[i]) / HEARD_RATE;
	}

	return {
		seconds: samples.length / sampleRate,
		low,
		mid,
		high,
		flow,
		beats: {
			all: beatsIn(parts, BEAT_SOURCES[0]),
			bass: beatsIn(parts, BEAT_SOURCES[1]),
			mids: beatsIn(parts, BEAT_SOURCES[2]),
			treble: beatsIn(parts, BEAT_SOURCES[3]),
		},
	};
};

const levelAt = (levels: Float32Array, seconds: number) => {
	const at = clamp(seconds * HEARD_RATE, 0, levels.length - 1);
	const before = Math.floor(at);

	return lerp(levels[before], levels[Math.min(before + 1, levels.length - 1)], at - before);
};

/** How long a beat is seen, in seconds. */
export const BEAT_LASTS = 1.4;
/** How far round from one beat the next one is, in radians: never twice in one place. */
const BEAT_TURN = 2.39996;

/** How far a beat's wave moves the picture, and how wide it is: softer for a room, which goes on for hours. */
const SONG_WAVE = { deep: 0.2, wide: 0.24 };
export const ROOM_WAVE = { deep: 0.15, wide: 0.36 };

/** Each beat lately heard, as steps of a bend: the picture swells there, and a wave goes out from it. */
const swellsOf = (
	beats: ISoundNow["beats"],
	strength: number,
	size: number,
	{ deep, wide }: typeof SONG_WAVE,
) =>
	beats.flatMap(({ age, force, turn }) => {
		const rise = Math.min(age / 0.06, 1);
		const hard = strength * force * rise * (1 - age / BEAT_LASTS) * Math.min(size, 1);
		const far = 0.2 + 0.5 * ((turn * 0.618) % 1);
		const [x, y] = [Math.cos(turn * BEAT_TURN) * far * 1.4, Math.sin(turn * BEAT_TURN) * far];
		const swell = 0.95 * hard * Math.exp(-age * 4);
		const wave = deep * hard * Math.exp(-age * 1.1);

		return [
			[x, y, x, y, (0.6 + age) * size, 0, swell, BEND_KINDS.indexOf("pull")],
			[x, y, 0.12 + age * 1.9 * size, wave, (wide + age * 0.12) * size, 0, 0, RIPPLE],
		].flat();
	});

export interface IHeard {
	gradient: TGradient;
	/** What the beats do to it after all that hands did, as `bendSteps()` has it. */
	swells: number[];
	/** How far round its loop it is, 0 to 1, for a song, which has a place for each second. */
	time?: number;
	/** How fast its loop goes on, against its own speed, for a room. */
	speed?: number;
	/** How hard a beat is that just began, 0 to 1, for a room. */
	beat?: number;
	/** Whether it's still on its way back to how it is without a sound. */
	isSettling?: boolean;
}

/** A gradient as a sound has it at a moment. */
export const movedBy = (
	gradient: TGradient,
	now: ISoundNow,
	{ strength, beats }: IFollowed,
	wave = SONG_WAVE,
): IHeard => {
	const [low, mid, high] = [now.low, now.mid, now.high].map((level) => level * strength);
	const louder = (one: Omit<TGradient["others"][number], "id">) => ({
		size: clamp(one.size * (1 + low * 0.09), 0.25, 4),
		light: clamp(one.light + high * 0.4, 0, 1),
		film: clamp(one.film + high * 0.16, 0, 1),
		exposure: clamp(one.exposure + low * 0.15 + high * 0.07 - strength * 0.06, -1, 1),
		saturation: clamp(one.saturation + mid * 0.12, -1, 1),
		// Lamps dim between the beats and flare up on them, and so do rays.
		effects: one.effects.map((effect) => ({
			...effect,
			amount:
				effect.kind === "rays"
					? clamp(effect.amount * (1 - strength * 0.4 + low * 1.1), 0, 1)
					: effect.amount,
			lamps: effect.lamps.map((lamp) => ({
				...lamp,
				brightness: lamp.brightness * (1 - strength * 0.4 + low * 1.1),
			})),
		})),
	});
	const { size } = BEAT_SOURCES.find(({ id }) => id === beats) ?? BEAT_SOURCES[0];

	return {
		gradient: {
			...gradient,
			...louder(gradient),
			others: gradient.others.map((one) => ({ ...one, ...louder(one) })),
		},
		swells: strength > 0 ? swellsOf(now.beats, strength, size, wave) : [],
	};
};

/** How far the picture has flowed by a second, in seconds of its own loop: farther where it was loud. */
export const flowedBy = (seconds: number, flow: number, strength: number) =>
	lerp(seconds, seconds * 0.35 + flow * 2.4, strength);

/** A gradient as a song has it at a second of it, and how far round its loop that is, 0 to 1. */
export const heardBy = (
	gradient: TGradient,
	sound: ISound,
	seconds: number,
	followed: IFollowed,
): IHeard & { time: number } => {
	const [low, mid, high] = [sound.low, sound.mid, sound.high].map((levels) =>
		levelAt(levels, seconds),
	);
	const beats = sound.beats[followed.beats].flatMap(({ at, force }, turn) => {
		const age = seconds - at;

		return age > 0 && age <= BEAT_LASTS ? [{ age, force, turn }] : [];
	});
	const flowed = flowedBy(seconds, levelAt(sound.flow, seconds), followed.strength);

	return {
		...movedBy(gradient, { low, mid, high, beats }, followed),
		time: (flowed / playedSecondsOf(gradient)) % 1,
	};
};
