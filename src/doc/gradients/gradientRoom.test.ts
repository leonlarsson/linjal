import { describe, expect, it } from "vitest";

import { seededRandom, TAU } from "#/lib/math";

import { createRoomEar, newFrom, paceIn, TAIL } from "./gradientRoom";
import type { ISoundNow, TBeatSource } from "./gradientSound";

const RATE = 48_000;
/** What comes between two frames of a screen. */
const FRAME = RATE / 60;

const roomOf = (seconds: number, soundAt: (second: number, noise: number) => number) => {
	const chance = seededRandom(5);

	return Float32Array.from({ length: seconds * RATE }, (_, i) => {
		const noise = chance() * 2 - 1;

		// No room and no microphone is ever quite silent.
		return soundAt(i / RATE, noise) + noise * 0.0006;
	});
};
/** A drum twice a second. */
const drumAt = (second: number) => {
	const since = second % 0.5;

	return Math.sin(TAU * 55 * since) * Math.exp(-since * 16);
};

/** What a room is heard as, frame by frame, from a second on. */
const heardIn = (room: Float32Array, from = 0, beats: TBeatSource = "all") => {
	const ear = createRoomEar(RATE);
	const frames: (ISoundNow & { second: number })[] = [];
	const at = new Map<number, number>();

	for (let i = 0; i < room.length; i += FRAME) {
		const second = (i + FRAME) / RATE;
		ear.hear(room.subarray(i, i + FRAME), second);
		const now = ear.now(second, beats);
		frames.push({ ...now, second });

		for (const { turn } of now.beats) {
			if (!at.has(turn)) {
				at.set(turn, second);
			}
		}
	}

	return {
		frames: frames.filter(({ second }) => second > from),
		/** When each beat was first seen. */
		beats: [...at.values()].filter((second) => second > from),
	};
};
const mostOf = (values: number[]) => Math.max(...values);
const averageOf = (values: number[]) =>
	values.reduce((sum, value) => sum + value, 0) / values.length;

describe("a room", () => {
	it("has a beat for each kick of a drum, seen within 40 ms", () => {
		const { beats } = heardIn(roomOf(10, (second) => drumAt(second) * 0.1));
		expect(beats).toHaveLength(20);

		for (const [i, second] of beats.entries()) {
			expect(second - i * 0.5).toBeLessThan(0.04);
			expect(second - i * 0.5).toBeGreaterThan(0);
		}
	});

	it("is calm when it's silent, and when all there is to hear is a fan", () => {
		for (const loud of [0, 0.004, 0.015]) {
			const { frames, beats } = heardIn(
				roomOf(12, (_, noise) => noise * loud),
				4,
			);
			expect(beats).toEqual([]);
			expect(mostOf(frames.map(({ low, mid, high }) => low + mid + high))).toBeLessThan(0.5);
			const pace = frames.reduce((now, frame) => paceIn(now, frame, 1, 1 / 60), 1);
			expect(pace).toBeGreaterThan(0.3);
			expect(pace).toBeLessThan(0.45);
		}
	});

	it("moves with someone who speaks, without a beat for each syllable", () => {
		const chance = seededRandom(8);
		let [voice, wanted, next, rumble] = [0, 0, 0, 0];
		const speech = roomOf(20, (second, noise) => {
			if (second > next) {
				next = second + 0.09 + chance() * 0.2;
				wanted = chance() < 0.25 ? 0 : 0.3 + chance() * 0.7;
			}

			voice += (wanted - voice) * 0.0009;
			rumble += (noise - rumble) * 0.1;

			return voice * (rumble * 0.1 + (((second * 118) % 1) - 0.5) * 0.04);
		});
		const { frames, beats } = heardIn(speech, 3);
		const mids = frames.map(({ mid }) => mid);
		expect(averageOf(mids)).toBeGreaterThan(0.25);
		expect(beats.length / 17).toBeLessThan(2);
		// It never leaps from one frame to the next.
		expect(mostOf(mids.map((mid, i) => (i > 0 ? mid - mids[i - 1] : 0)))).toBeLessThan(0.3);
	});

	it("is followed as closely when it's quiet as when it's loud", () => {
		const room = roomOf(24, (second) => drumAt(second) * (second < 12 ? 0.012 : 0.2));
		const { frames, beats } = heardIn(room, 4);
		const lows = (from: number, to: number) =>
			averageOf(frames.flatMap(({ second, low }) => (second > from && second < to ? [low] : [])));
		expect(lows(15, 24) / lows(4, 12)).toBeGreaterThan(0.7);
		expect(lows(15, 24) / lows(4, 12)).toBeLessThan(1.4);
		expect(beats.length).toBeGreaterThanOrEqual(39);
	});

	it("isn't dulled by one clap", () => {
		const room = roomOf(9, (second, noise) =>
			second > 4.1 && second < 4.2 ? noise : drumAt(second) * 0.05,
		);
		expect(heardIn(room, 4.4).beats.length).toBeGreaterThanOrEqual(9);
	});

	it("has the beats of each part apart", () => {
		const room = roomOf(9, (second, noise) => {
			const between = (second + 0.25) % 0.5;

			return drumAt(second) * 0.1 + noise * Math.exp(-between * 60) * 0.03 * (second > 4 ? 1 : 0);
		});
		const [bass, treble] = (["bass", "treble"] as const).map(
			(source) => heardIn(room, 5, source).beats,
		);
		expect(bass.every((second) => second % 0.5 < 0.04)).toBe(true);
		expect(treble.every((second) => (second + 0.25) % 0.5 < 0.04)).toBe(true);
		expect([bass.length, treble.length]).toEqual([8, 8]);
	});

	it("speeds up when it gets loud and slows down gently", () => {
		const loud: ISoundNow = { low: 1, mid: 1, high: 1, beats: [] };
		const silent: ISoundNow = { low: 0, mid: 0, high: 0, beats: [] };
		const faster = paceIn(1, loud, 1, 0.1);
		expect(faster).toBeGreaterThan(1.5);
		expect(paceIn(faster, silent, 1, 0.1)).toBeGreaterThan(faster * 0.8);
		expect(paceIn(1, loud, 0, 1)).toBe(1);
	});
});

describe("the samples of a microphone", () => {
	const chance = seededRandom(2);
	const all = Float32Array.from({ length: 6000 }, () => chance() - 0.5);

	it("go on right where the last ones ended, though the clock is off", () => {
		const [ended, samples] = [3200, all.subarray(1000, 5000)];
		const tail = all.subarray(ended - TAIL, ended);

		for (const off of [-300, 0, 129]) {
			expect(newFrom(samples, tail, 5000 - ended + off)).toBe(ended - 1000);
		}
	});

	it("are all heard after a frame that took too long, and go by the clock in silence", () => {
		expect(newFrom(all.subarray(2000), all.subarray(100, 100 + TAIL), 9000)).toBe(0);
		expect(newFrom(new Float32Array(4000), new Float32Array(TAIL), 800)).toBe(3200);
	});
});
