import { clamp, lerp, smoothstep } from "#/lib/math";

import {
	BEAT_LASTS,
	BEAT_SOURCES,
	easedTo,
	FALLS,
	flowIn,
	HEARD_RATE,
	type IBeat,
	type ISoundNow,
	MOST_HEARD,
	partsHeard,
	RISE_STEPS,
	RISES,
	type TBeatSource,
} from "./gradientSound";

/** What's heard in a room as it sounds: the same as in a song, without knowing what comes next. */

/** How loud a room is gets looked at in blocks of so many steps, and by the last so many of those. */
const BLOCK_STEPS = 5;
const BLOCKS = 160;

/**
 * How each part is heard: `least` is how loud it has to get to be all there, of the most there is.
 * `steady` is how far what's loud in an even noise, a fan's say, lies over what's quiet in it.
 * They rise and fall slower than a song's: a room is never as clean.
 */
const PARTS = [
	{ least: 0.003, steady: 2.6, rises: 0.32, falls: 0.95 },
	{ least: 0.004, steady: 1.35, rises: 0.27, falls: 0.972 },
	{ least: 0.0015, steady: 1.3, rises: 0.24, falls: 0.945 },
];
/** Louder than this no room is by itself, so there even what's steady is meant to be heard. */
const LOUD_ROOM = [0.012, 0.04] as const;

/** A beat rises by so much at least, and half as hard as the hardest lately, which fades with each step. */
const LEAST_FORCE = 0.3;
const AS_HARD = 0.5;
const HARDEST_FALLS = 0.996;
/** A beat is told as soon as it's sure, and grows for so many steps while it's still getting louder. */
const GROWS = 5;
/** How old one is the moment it's told, in seconds, so it's seen at once. */
const TOLD_LATE = 0.012;

/** The value that a share of the first `count` of them stay under. */
const shareOf = (values: Float32Array, count: number, share: number) =>
	values.slice(0, count).sort()[Math.floor((count - 1) * share)] ?? 0;

/** How loud and how quiet a part of a room has been lately, by which it's turned up or down. */
const createGauge = ({ steady, least }: (typeof PARTS)[number]) => {
	const tops = new Float32Array(BLOCKS);
	const means = new Float32Array(BLOCKS);
	let blocks = 0;
	let steps = 0;
	let top = 0;
	let sum = 0;
	let loud = 0;
	let quiet = 0;

	return {
		take: (level: number) => {
			top = Math.max(top, level);
			sum += level;
			steps++;

			if (steps < BLOCK_STEPS) {
				return;
			}

			tops[blocks % BLOCKS] = top;
			means[blocks % BLOCKS] = sum / steps;
			blocks++;
			const count = Math.min(blocks, BLOCKS);
			const [nowLoud, nowQuiet] = [shareOf(tops, count, 0.95), shareOf(means, count, 0.1)];
			loud = blocks === 1 ? nowLoud : lerp(loud, nowLoud, nowLoud > loud ? 0.35 : 0.1);
			quiet = blocks === 1 ? nowQuiet : lerp(quiet, nowQuiet, 0.2);
			[steps, top, sum] = [0, 0, 0];
		},
		quiet: () => quiet,
		/** From how quiet to how loud it goes: more of it for what's steady, which then hardly moves. */
		range: () => {
			const isMeant = smoothstep(...LOUD_ROOM, loud);
			const standsOut = smoothstep(steady, steady * 1.6, loud / Math.max(quiet, 1e-6));
			const clear = lerp(0.25, 1, Math.max(isMeant, standsOut));

			return Math.max((loud - quiet) / clear, quiet * 0.6, least);
		},
	};
};

/** Finds the beats of one source, each as it begins. */
const createBeatFinder = ({ hears, apart }: (typeof BEAT_SOURCES)[number]) => {
	let beats: IBeat[] = [];
	let count = 0;
	let since: number = apart;
	let hardest = 0;

	return {
		/** Is given how much each part rose just now. */
		take: (rises: number[], seconds: number) => {
			const rise = rises.reduce((sum, one, part) => sum + one * hears[part], 0);
			const last = beats[beats.length - 1];
			since++;

			if (since >= apart && rise > Math.max(LEAST_FORCE, hardest * AS_HARD)) {
				beats = [...beats, { at: seconds - TOLD_LATE, force: Math.min(rise, 1) }].slice(-12);
				count++;
				since = 0;
			} else if (last && since <= GROWS) {
				last.force = Math.max(last.force, Math.min(rise, 1));
			}

			hardest = Math.max(hardest * HARDEST_FALLS, rise);
		},
		now: (seconds: number): ISoundNow["beats"] =>
			beats.flatMap(({ at, force }, i) => {
				const age = seconds - at;

				return age <= BEAT_LASTS
					? [{ age: Math.max(age, 0), force, turn: count - beats.length + i }]
					: [];
			}),
	};
};

/** Listens to a room, a few samples at a time. */
export const createRoomEar = (sampleRate: number) => {
	const step = sampleRate / HEARD_RATE;
	const hearers = partsHeard(sampleRate);
	const gauges = PARTS.map(createGauge);
	const finders = BEAT_SOURCES.map((source) => ({ id: source.id, ...createBeatFinder(source) }));
	const sums = [0, 0, 0];
	/** How loud each part was in the last few steps, as beats are found in: quick to rise. */
	const quick = PARTS.map(() => new Float32Array(RISE_STEPS + 1));
	let steps = 0;
	let filled = 0;
	/** How loud each part is seen, and was a step before. */
	let shown = [0, 0, 0];
	let before = [0, 0, 0];

	const endStep = (seconds: number) => {
		const levels = sums.map((sum) => Math.sqrt(sum / step));
		sums.fill(0);

		for (const [part, level] of levels.entries()) {
			gauges[part].take(level);
		}

		const ranges = gauges.map((gauge) => gauge.range());
		// A part that's hardly there stays quiet, rather than being turned up until it hisses.
		const least = Math.max(...ranges) * 0.04;
		const wanted = levels.map((level, part) =>
			clamp((level - gauges[part].quiet()) / Math.max(ranges[part], least), 0, MOST_HEARD),
		);
		const [at, past] = [steps % (RISE_STEPS + 1), (steps + 1) % (RISE_STEPS + 1)];
		const last = (steps + RISE_STEPS) % (RISE_STEPS + 1);
		const rises = quick.map((row, part) => {
			const from = row[past];
			row[at] = easedTo(row[last], wanted[part], RISES, FALLS[part]);

			return Math.max(row[at] - from, 0);
		});

		for (const finder of finders) {
			finder.take(rises, seconds);
		}

		before = shown;
		shown = wanted.map((level, part) =>
			easedTo(before[part], level, PARTS[part].rises, PARTS[part].falls),
		);
		steps++;
	};

	return {
		/** Hears the next samples, at a second by any clock that goes on. */
		hear: (samples: Float32Array, seconds: number) => {
			for (const sample of samples) {
				for (let part = 0; part < sums.length; part++) {
					sums[part] += hearers[part](sample) ** 2;
				}

				filled++;

				if (filled >= step) {
					filled -= step;
					endStep(seconds);
				}
			}
		},
		/** What's heard at a second by the same clock. */
		now: (seconds: number, beats: TBeatSource): ISoundNow => {
			const [low, mid, high] = shown.map((level, part) =>
				lerp(before[part], level, clamp(filled / step, 0, 1)),
			);

			return {
				low,
				mid,
				high,
				beats: finders.find(({ id }) => id === beats)?.now(seconds) ?? [],
			};
		},
	};
};

export type TRoomEar = ReturnType<typeof createRoomEar>;

/** How long the picture takes to pick up speed when it gets louder, and to slow down again, in seconds. */
const SPEEDS_UP = 0.12;
const SLOWS_DOWN = 0.7;

/** How fast the loop goes on in a room, against its own speed. */
export const paceIn = (pace: number, now: ISoundNow, strength: number, passed: number) => {
	const wanted = lerp(1, 0.35 + flowIn(now.low, now.mid, now.high) * 2.4, strength);

	return lerp(wanted, pace, Math.exp(-passed / (wanted > pace ? SPEEDS_UP : SLOWS_DOWN)));
};

/** How many samples are remembered to find where the next ones begin. */
export const TAIL = 16;
/** How far off the clock may be, in samples. */
const CLOCK_OFF = 4096;

/**
 * Where what's new begins among the last samples, by the `TAIL` heard before it and how many ought to be new.
 * A clock is some samples off, and any left out or heard twice would sound like a click.
 */
export const newFrom = (samples: Float32Array, tail: Float32Array, count: number) => {
	const expected = clamp(samples.length - count, 0, samples.length);
	const isAt = (at: number) => {
		for (let i = 0; i < TAIL; i++) {
			if (samples[at - TAIL + i] !== tail[i]) {
				return false;
			}
		}

		return true;
	};

	for (let off = 0; off <= CLOCK_OFF; off++) {
		for (const at of [expected - off, expected + off]) {
			if (at >= TAIL && at <= samples.length && isAt(at)) {
				return at;
			}
		}
	}

	return expected;
};
