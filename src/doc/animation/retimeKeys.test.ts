import { describe, expect, it } from "vitest";

import { type TKeyframe, type TTrack } from "../schema/animation";

import { repeatKeys, reverseKeys, spanOfKeys, stretchedTimes } from "./retimeKeys";

const key = (
	id: string,
	time: number,
	value: number,
	ease: TKeyframe["ease"] = "linear",
): TKeyframe => ({
	id,
	time,
	value,
	ease,
});

const trackOf = (keys: TKeyframe[]): TTrack => ({
	id: "t",
	shapeId: "s",
	property: "transform.x",
	keys,
});

describe("keyframes retimed together", () => {
	it("finds the stretch of time picked keyframes cover", () => {
		const track = trackOf([key("a", 0, 0), key("b", 1, 5), key("c", 3, 9)]);
		expect(spanOfKeys([track], new Set(["b", "c"]))).toEqual({ start: 1, end: 3 });
		expect(spanOfKeys([track], new Set(["b"]))).toBeNull();
	});

	it("reverses values and the ways between them over the same time", () => {
		const track = trackOf([
			key("a", 1, 0, "easeIn"),
			key("b", 2, 10, "linear"),
			key("c", 4, 30, "hold"),
		]);
		reverseKeys(track, new Set(["a", "b", "c"]), 1, 4);
		expect(track.keys.map((one) => [one.time, one.value, one.ease])).toEqual([
			[1, 30, "linear"],
			[3, 10, "easeOut"],
			[4, 0, "hold"],
		]);
	});

	it("mirrors a custom ease when reversed", () => {
		const track = trackOf([
			{ ...key("a", 0, 0, "custom"), easeCurve: [0.1, 0.2, 0.6, 0.9] },
			key("b", 1, 1),
		]);
		reverseKeys(track, new Set(["a", "b"]), 0, 1);
		expect(track.keys[0].easeCurve?.map((n) => Math.round(n * 100) / 100)).toEqual([
			0.4, 0.1, 0.9, 0.8,
		]);
	});

	it("repeats a run to the end of the loop, joined end to start", () => {
		const track = trackOf([
			key("a", 0, 0, "easeIn"),
			key("b", 1, 10),
			key("c", 2, 0),
			key("z", 5, 99),
		]);
		const made = repeatKeys(track, new Set(["a", "b", "c"]), 0, 2, 6);
		expect(made).toHaveLength(4);
		expect(track.keys.map((one) => [one.time, one.value])).toEqual([
			[0, 0],
			[1, 10],
			[2, 0],
			[3, 10],
			[4, 0],
			[5, 10],
			[6, 0],
		]);
		// Each run leaves its first keyframe the way the first run did.
		expect(
			track.keys.filter((one) => one.time % 2 === 0 && one.time < 6).map((one) => one.ease),
		).toEqual(["easeIn", "easeIn", "easeIn"]);
	});

	it("stretches about the far end from the grabbed keyframe", () => {
		const times = new Map([
			["a", 1],
			["b", 2],
			["c", 3],
		]);
		expect(stretchedTimes(times, 3, 2)).toEqual({ a: 1, b: 3, c: 5 });
		expect(stretchedTimes(times, 1, -2)).toEqual({ a: -1, b: 1, c: 3 });
	});
});
