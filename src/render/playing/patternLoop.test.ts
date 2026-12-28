import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { DEFAULT_GRID } from "#/editor/patterns/patternLink";

import { frameNowOf, newLoopFrames, newPlayClock, strideFor } from "./patternLoop";

const loopOf = (count: number, shiftAt = (frame: number) => frame / count) => ({
	count,
	pictureAt: (frame: number) => ({
		settings: { ...DEFAULT_PATTERN, flowShift: shiftAt(frame) },
		grid: DEFAULT_GRID,
		width: 100,
		height: 100,
	}),
});

const NONE = new Set<number>();

/** Makes frames as one worker would with the playhead at `now`, and says which, until it's done. */
const madeInTurn = (
	frames: ReturnType<typeof newLoopFrames<number>>,
	{ now = 0, lag = 2, stride = 1, most = 1000 },
) => {
	const made: number[] = [];

	for (let i = 0; i < most; i++) {
		const next = frames.next({ now, lag, stride, inHand: NONE });

		if (next === null) {
			return made;
		}

		const { place } = next;
		frames.keep(place, place, 10, now);
		made.push(place);
	}

	return made;
};

describe("a loop's frames", () => {
	it("are made evenly spaced where they can't all be there in time, then those between", () => {
		const made = madeInTurn(newLoopFrames(loopOf(12), 1000), { stride: 4 });
		expect(made.slice(0, 6)).toEqual([4, 8, 0, 2, 6, 10]);
		expect([...made].sort((a, b) => a - b)).toEqual([...Array(12).keys()]);
		expect([strideFor(200), strideFor(40), strideFor(20), strideFor(1)]).toEqual([1, 2, 4, 8]);
	});

	it("can wait once the loop is whole at 30 a second, or made well ahead", () => {
		const frames = newLoopFrames<number>(loopOf(200), 10_000);
		const at = (stride: number) => frames.next({ now: 0, lag: 2, stride, inHand: NONE });
		madeInTurn(frames, { stride: 4, most: 50 });
		expect(at(4)).toEqual({ place: 2, canWait: false, isFirst: false });
		madeInTurn(frames, { stride: 4, most: 50 });
		expect(at(4)).toEqual({ place: 3, canWait: true, isFirst: false });
		expect(at(1)).toEqual({ place: 3, canWait: false, isFirst: false });
		madeInTurn(frames, { most: 60 });
		expect(at(1)?.canWait).toBe(true);
	});

	it("are kept as many as there's room for: those ahead, and none made over and over", () => {
		const frames = newLoopFrames<number>(loopOf(200), 400);
		const made = madeInTurn(frames, {});
		expect(made.length).toBeLessThan(50);
		expect(frames.next({ now: 0, lag: 2, stride: 1, inHand: NONE })).toBeNull();
		// The playhead moves on: what it passed makes room for what it comes to.
		const later = madeInTurn(frames, { now: 20 });
		expect(later[0]).toBe(Math.max(...made) + 1);
		expect(frames.nearest(0, 0)).toBeNull();
		expect(frames.nearest(30, 0)?.made).toBe(30);
		expect(frames.next({ now: 20, lag: 2, stride: 1, inHand: NONE })).toBeNull();
	});

	it("that are alike are made once, and the one it's held on comes first", () => {
		const frames = newLoopFrames<number>(
			loopOf(12, (frame) => Math.floor(frame / 4)),
			1000,
		);
		expect(frames.next({ now: 9, lag: 0, stride: 8, inHand: NONE })?.place).toBe(9);
		expect(madeInTurn(frames, {})).toHaveLength(3);
		expect(frames.nearest(11, 0)?.made).toBe(frames.nearest(8, 0)?.made);
	});

	it("say which of them is looked at first: all that's made while its settings are dragged", () => {
		const first = { place: 5, canWait: false, isFirst: true };
		const held = { now: 5, lag: 0, stride: 1 };
		const frames = newLoopFrames<number>(loopOf(12), 1000);
		expect(frames.nearest(5, 11)).toBeNull();
		expect(frames.next({ ...held, inHand: NONE, isOne: true })).toEqual(first);
		expect(frames.next({ ...held, inHand: new Set([5]), isOne: true })).toBeNull();
		expect(frames.next({ ...held, inHand: new Set([5]) })?.isFirst).toBe(false);
		// While it plays, the one the playhead gets to first.
		expect(frames.next({ ...held, now: 3, lag: 2, inHand: NONE })).toEqual(first);
	});

	it("end on the end while held there, and start over while playing", () => {
		const clock = newPlayClock();
		const loop = { ...loopOf(120), clock };
		clock.set(2);
		expect(frameNowOf(loop)).toBe(120);
		clock.set(2, true);
		expect(frameNowOf(loop)).toBe(0);
	});
});
