import { clamp, lerp, TAU } from "#/lib/math";

import { RIPPLE } from "./gradientBends";
import { BEND_KINDS, type TGradient } from "./gradientSchema";

/** How a gradient moves to a song: what's heard in it, and what each part of that does. */

/** How many times a second a song is listened to. */
export const HEARD_RATE = 100;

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
	beats: IBeat[];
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
	let [in1, in2, out1, out2] = [0, 0, 0, 0];

	return (sample: number) => {
		const out = side * (sample + in2) + middle * in1 - back1 * out1 - back2 * out2;
		[in2, in1, out2, out1] = [in1, sample, out1, out];

		return out;
	};
};

/** The level that all but the loudest few of them stay under. */
const loudOf = (levels: Float32Array) =>
	levels.slice().sort()[Math.floor((levels.length - 1) * 0.96)] ?? 0;

/** Up at once and down slowly, as a needle on a dial. */
const eased = (levels: Float32Array, loud: number, falls: number) => {
	let now = 0;

	return levels.map((level) => {
		const wanted = Math.min(level / loud, 1.25);
		now = wanted > now ? lerp(now, wanted, 0.6) : Math.max(wanted, now * falls);

		return now;
	});
};

/** Two beats are never closer than this, in steps. */
const BEATS_APART = 16;
/** How much louder than just before something has to be, to be a beat. */
const LEAST_FORCE = 0.22;

const beatsIn = (low: Float32Array, mid: Float32Array): IBeat[] => {
	const riseIn = (levels: Float32Array, i: number) => Math.max(levels[i] - (levels[i - 5] ?? 0), 0);
	const rises = low.map((_, i) => riseIn(low, i) * 0.8 + riseIn(mid, i) * 0.35);
	const beats: IBeat[] = [];
	let last = -BEATS_APART;

	for (let i = 0; i < rises.length; i++) {
		const isPeak = rises[i] >= (rises[i - 1] ?? 0) && rises[i] > (rises[i + 1] ?? 0);

		if (isPeak && rises[i] > LEAST_FORCE && i - last >= BEATS_APART) {
			beats.push({ at: i / HEARD_RATE, force: Math.min(rises[i], 1) });
			last = i;
		}
	}

	return beats;
};

/** Listens to a song, given as the samples of one channel. */
export const soundOf = (samples: Float32Array, sampleRate: number): ISound => {
	const step = sampleRate / HEARD_RATE;
	const count = Math.max(Math.ceil(samples.length / step), 1);
	const levels = Array.from({ length: 3 }, () => new Float32Array(count));
	const isLow = filterOf("below", 140, sampleRate);
	const isAboveLow = filterOf("above", 260, sampleRate);
	const isBelowHigh = filterOf("below", 3600, sampleRate);
	const isHigh = filterOf("above", 6200, sampleRate);

	for (let i = 0; i < samples.length; i++) {
		const at = Math.min(Math.floor(i / step), count - 1);
		const sample = samples[i];
		levels[0][at] += isLow(sample) ** 2;
		levels[1][at] += isBelowHigh(isAboveLow(sample)) ** 2;
		levels[2][at] += isHigh(sample) ** 2;
	}

	const heard = levels.map((level) => level.map((sum) => Math.sqrt(sum / step)));
	const louds = heard.map(loudOf);
	// A part that's hardly there stays quiet, rather than being turned up until it hisses.
	const least = Math.max(...louds) * 0.04 + 1e-4;
	const [low, mid, high] = heard.map((level, i) =>
		eased(level, Math.max(louds[i], least), [0.93, 0.965, 0.9][i]),
	);
	const flow = new Float32Array(count);

	for (let i = 1; i < count; i++) {
		const loudness = low[i] * 0.45 + mid[i] * 0.4 + high[i] * 0.15;
		flow[i] = flow[i - 1] + (loudness * loudness) / HEARD_RATE;
	}

	return {
		seconds: samples.length / sampleRate,
		low,
		mid,
		high,
		flow,
		beats: beatsIn(low, mid),
	};
};

const levelAt = (levels: Float32Array, seconds: number) => {
	const at = clamp(seconds * HEARD_RATE, 0, levels.length - 1);
	const before = Math.floor(at);

	return lerp(levels[before], levels[Math.min(before + 1, levels.length - 1)], at - before);
};

/** How long a beat is seen, in seconds. */
const BEAT_LASTS = 1.4;
/** How far round from one beat the next one is, in radians: never twice in one place. */
const BEAT_TURN = 2.39996;

/** Each beat lately heard, as steps of a bend: the picture swells there, and a wave goes out from it. */
const swellsAt = ({ beats }: ISound, seconds: number, strength: number) =>
	beats.flatMap(({ at, force }, i) => {
		const age = seconds - at;

		if (age <= 0 || age > BEAT_LASTS) {
			return [];
		}

		const rise = Math.min(age / 0.06, 1);
		const hard = strength * force * rise * (1 - age / BEAT_LASTS);
		const far = 0.2 + 0.5 * ((i * 0.618) % 1);
		const [x, y] = [Math.cos(i * BEAT_TURN) * far * 1.4, Math.sin(i * BEAT_TURN) * far];

		return [
			[x, y, x, y, 0.6 + age, 0, 0.95 * hard * Math.exp(-age * 4), BEND_KINDS.indexOf("pull")],
			[x, y, 0.12 + age * 1.9, 0.2 * hard * Math.exp(-age * 1.1), 0.24 + age * 0.12, 0, 0, RIPPLE],
		].flat();
	});

export interface IHeard {
	gradient: TGradient;
	/** How far round its loop, 0 to 1. */
	time: number;
	/** What the beats do to it after all that hands did, as `bendSteps()` has it. */
	swells: number[];
}

/** A gradient as a song has it at a moment, with `strength` from 0 for not at all to 1. */
export const heardBy = (
	gradient: TGradient,
	sound: ISound,
	seconds: number,
	strength: number,
): IHeard => {
	const [low, mid, high] = [sound.low, sound.mid, sound.high].map(
		(levels) => levelAt(levels, seconds) * strength,
	);
	const flowed = lerp(seconds, seconds * 0.35 + levelAt(sound.flow, seconds) * 2.4, strength);
	const louder = (one: Omit<TGradient["others"][number], "id">) => ({
		size: clamp(one.size * (1 + low * 0.09), 0.25, 4),
		light: clamp(one.light + high * 0.4, 0, 1),
		film: clamp(one.film + high * 0.16, 0, 1),
		exposure: clamp(one.exposure + low * 0.15 + high * 0.07 - strength * 0.06, -1, 1),
		saturation: clamp(one.saturation + mid * 0.12, -1, 1),
		// Lamps dim between the beats and flare up on them.
		effects: one.effects.map((effect) => ({
			...effect,
			lamps: effect.lamps.map((lamp) => ({
				...lamp,
				brightness: lamp.brightness * (1 - strength * 0.4 + low * 1.1),
			})),
		})),
	});

	return {
		gradient: {
			...gradient,
			...louder(gradient),
			others: gradient.others.map((one) => ({ ...one, ...louder(one) })),
		},
		time: (flowed / gradient.loopSeconds) % 1,
		swells: strength > 0 ? swellsAt(sound, seconds, strength) : [],
	};
};
