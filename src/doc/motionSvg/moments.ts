import { mod } from "#/lib/math";

import { type TDoc } from "../schema";
import { type TEffect } from "../schema/animation";
import { type TFollow } from "../schema/shape";

/** A moment of an animation to look at: when it is in the document, and how far through its part. */
export interface IMoment {
	time: number;
	share: number;
	/** One of the frames, spread evenly; the rest are where something changes between two of them. */
	isFrame: boolean;
}

/** A moment something turns a corner at, or where it's all at once somewhere else. */
interface ITurn {
	time: number;
	jumps: boolean;
}

/** Just before a moment: near enough to be it, far enough to still be before. */
const JUST_BEFORE = 1e-6;

/** Every time in the loop something that goes round `cycles` times is `phase` of the way round. */
const eachCycle = (phase: number, cycles: number, offset: number, duration: number) => {
	const count = Math.max(Math.round(cycles), 1);

	return Array.from(
		{ length: count },
		(_, i) => (mod(phase - offset + i, count) / count) * duration,
	);
};

const turnsOfEffect = (effect: TEffect, duration: number): ITurn[] => {
	const { amount } = effect;
	const at = (phase: number, jumps = false) =>
		eachCycle(phase, effect.cycleCount, effect.phase, duration).map((time) => ({ time, jumps }));

	switch (effect.kind) {
		case "pulse":
			// Up to its peak, then down again.
			return [...at(0), ...at(0.12)];
		case "blink":
			return [...at(0, true), ...at(Math.min(Math.max(amount, 0), 1), true)];
		case "draw": {
			const hold = Math.min(Math.max(amount, 0), 0.9);

			return [...at(0, true), ...at((1 - hold) / 2), ...at((1 + hold) / 2)];
		}
		case "travel": {
			const stretch = Math.min(Math.max(amount, 0.01), 1);

			return [...at(0, true), ...at(1 / (1 + stretch)), ...at(stretch / (1 + stretch))];
		}
		default:
			return [];
	}
};

const turnsOfFollow = (follow: TFollow, duration: number): ITurn[] => {
	const at = (lap: number) =>
		eachCycle(lap, follow.lapCount, 0, duration).map((time) => ({ time, jumps: true }));

	if (follow.goesBackAndForth) {
		return [...at(0), ...at(0.5)];
	}

	// Where it comes to the end of its line and starts over.
	return at(mod(follow.isReversed ? follow.startShare : -follow.startShare, 1));
};

/** Every moment something in the document jumps or turns a corner, as far as its settings say. */
const turnsOf = (doc: TDoc): ITurn[] => {
	const { duration, tracks } = doc.animation;
	const turns: ITurn[] = [];

	for (const { keys } of tracks) {
		keys.forEach((key, i) => {
			// A value that's held, and one that can't blend, changes over in no time.
			const before = keys[i - 1];
			turns.push({
				time: key.time,
				jumps: before !== undefined && (before.ease === "hold" || typeof key.value !== "number"),
			});
		});
	}

	for (const owner of [...doc.shapes, ...doc.groups]) {
		for (const effect of owner.effects) {
			if (effect.enabled) {
				turns.push(...turnsOfEffect(effect, duration));
			}
		}

		if (owner.follow) {
			turns.push(...turnsOfFollow(owner.follow, duration));
		}
	}

	return turns;
};

/**
 * The moments of a part of the loop to look at: its frames, and between them wherever something
 * jumps or turns a corner, so that what's drawn from these moments does it then too and not a
 * frame later. `staysAtEnd` is for a part that's played once and stops on its last moment; one
 * that starts over ends just before that.
 */
export const momentsOf = (
	doc: TDoc,
	start: number,
	end: number,
	frameCount: number,
	staysAtEnd: boolean,
): IMoment[] => {
	const length = end - start;
	const frame = length / frameCount;
	const moments: IMoment[] = Array.from({ length: frameCount }, (_, i) => ({
		time: start + (i / frameCount) * length,
		share: i / frameCount,
		isFrame: true,
	}));
	moments.push({ time: end - JUST_BEFORE, share: 1, isFrame: false });

	if (staysAtEnd) {
		moments.push({ time: end, share: 1, isFrame: true });
	}

	// Turns near each other are one, and a jump there makes it a jump.
	const known = new Map<number, ITurn>();

	for (const turn of turnsOf(doc)) {
		if (turn.time > start + JUST_BEFORE * 2 && turn.time < end - JUST_BEFORE * 2) {
			const key = Math.round(turn.time * 1e4);
			const same = known.get(key);
			known.set(key, { time: turn.time, jumps: turn.jumps || (same?.jumps ?? false) });
		}
	}

	// A few of them are worth a look each; hundreds would be more frames.
	const turns = [...known.values()].sort((a, b) => Number(b.jumps) - Number(a.jumps));

	for (const { time, jumps } of turns.slice(0, Math.max(frameCount, 60))) {
		const share = (time - start) / length;
		const nearest = Math.round(share * frameCount);
		const isOnFrame = Math.abs(start + nearest * frame - time) < 1e-5;

		if (jumps) {
			moments.push({ time: time - JUST_BEFORE, share, isFrame: false });
		}

		if (!isOnFrame) {
			moments.push({ time, share, isFrame: false });
		}
	}

	return moments.sort((a, b) => a.time - b.time);
};
