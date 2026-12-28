import { describe, expect, it } from "vitest";

import {
	framesFor,
	lastingFramesOf,
	loopsFor,
	MOST_REPEATED_SECONDS,
	mostLoopsOf,
	partOf,
	shareOfFrame,
	type TPlayback,
} from "./exportLoops";

describe("how many loops an export holds", () => {
	it("gives the number asked for, whole and at least one", () => {
		expect(loopsFor({ loops: 3 }, 4)).toBe(3);
		expect(loopsFor({ loops: 2.4 }, 4)).toBe(2);
		expect(loopsFor({ loops: 0 }, 4)).toBe(1);
		expect(loopsFor({ loops: -5 }, 4)).toBe(1);
	});

	it("takes a length to the nearest whole loops", () => {
		expect(loopsFor({ seconds: 15 }, 4)).toBe(4);
		expect(loopsFor({ seconds: 17 }, 4)).toBe(4);
		expect(loopsFor({ seconds: 19 }, 4)).toBe(5);
		expect(loopsFor({ seconds: 1 }, 4)).toBe(1);
	});

	it("keeps a length as the loop gets faster or slower, and a number of loops the same", () => {
		expect([8, 4, 2].map((loop) => loopsFor({ seconds: 16 }, loop) * loop)).toEqual([16, 16, 16]);
		expect([8, 4, 2].map((loop) => loopsFor({ loops: 3 }, loop))).toEqual([3, 3, 3]);
	});

	it("never makes a file past the longest, but always holds the loop itself", () => {
		for (const loop of [0.1, 0.7, 4, 4 / 3, 59, 600, 900]) {
			const most = mostLoopsOf(loop);
			expect(loopsFor({ loops: 1e9 }, loop)).toBe(most);
			expect(loopsFor({ seconds: 1e9 }, loop)).toBe(most);
			expect(most === 1 || most * loop <= MOST_REPEATED_SECONDS + 1e-3).toBe(true);
		}

		expect(mostLoopsOf(900)).toBe(1);
		// A tenth of a second isn't exact in binary: none is lost to that.
		expect(mostLoopsOf(0.1)).toBe(6000);
	});
});

describe("the part of a loop to export", () => {
	it("is what was asked for, inside the loop", () => {
		expect(partOf({ start: 0, end: 3, last: "end" }, 3)).toEqual({ start: 0, end: 3 });
		expect(partOf({ start: 0.5, end: 1.3, last: "start" }, 3)).toEqual({ start: 0.5, end: 1.3 });
		expect(partOf({ start: 1, end: 9, last: "end" }, 3)).toEqual({ start: 1, end: 3 });
	});

	it("lets go of the other end when one is put past it, and takes it back after", () => {
		// To was 1.3; From past it runs to the loop's end.
		expect(partOf({ start: 2, end: 1.3, last: "start" }, 3)).toEqual({ start: 2, end: 3 });
		// From was 2; To before it starts from the beginning. Typed on to 2.5, From is back.
		expect(partOf({ start: 2, end: 1, last: "end" }, 3)).toEqual({ start: 0, end: 1 });
		expect(partOf({ start: 2, end: 2.5, last: "end" }, 3)).toEqual({ start: 2, end: 2.5 });
	});

	it("is never nothing, however short the loop", () => {
		expect(partOf({ start: 3, end: 3, last: "start" }, 3)).toEqual({ start: 2.9, end: 3 });
		expect(partOf({ start: 0, end: 0, last: "end" }, 3)).toEqual({ start: 0, end: 0.1 });
		expect(partOf({ start: 0, end: 0, last: "end" }, 0.05)).toEqual({ start: 0, end: 0.05 });
	});
});

describe("where the frames of a part are", () => {
	const all = (steps: number, playback: TPlayback) => {
		const count = framesFor(steps, playback);

		return Array.from({ length: count }, (_, frame) => shareOfFrame(frame, count, playback));
	};

	it("runs forward in a loop, and stops a frame short of the end, which is the start again", () => {
		expect(all(4, "loop")).toEqual([0, 0.25, 0.5, 0.75]);
	});

	it("runs to the end and home again back and forth, with each end once", () => {
		expect(all(4, "backAndForth")).toEqual([0, 0.25, 0.5, 0.75, 1, 0.75, 0.5, 0.25]);
		expect(all(1, "backAndForth")).toEqual([0, 1]);
	});

	it("runs to the very end when it plays once, at the same pace", () => {
		expect(all(4, "once")).toEqual([0, 0.25, 0.5, 0.75, 1]);
		expect(lastingFramesOf(5, "once")).toBe(4);
		expect(all(1, "once")).toEqual([0, 1]);
	});
});
