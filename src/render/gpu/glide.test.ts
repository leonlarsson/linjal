import { describe, expect, it } from "vitest";

import { settingsAt } from "#/doc/patternMotion";
import { MOVING_EXAMPLES, pictureOfExample } from "#/editor/patternExamples";

import { listOfPicture } from "../pictureList";

import { encodeFrame } from "./encode";
import { newGlider } from "./glide";
import { openFrame, packFrame } from "./packed";

const FRAMES_A_SECOND = 60;

const listAt = (id: string, frame: number) => {
	const example = MOVING_EXAMPLES.find((one) => one.id === id);
	if (!example) {
		throw new Error(`no example ${id}`);
	}
	const { motion, ...picture } = pictureOfExample(example);
	const settings = motion
		? settingsAt(picture.settings, motion, frame / FRAMES_A_SECOND)
		: picture.settings;
	return listOfPicture({ ...picture, settings });
};

const rowOf = (id: string, every: number) => {
	const glide = newGlider();
	return [0, 1, 2].flatMap(
		(i) => glide(listAt(id, i * every), 1, { every, isFirst: i === 0, isLast: i === 2 }).glided,
	);
};

const meanOff = (a: ArrayLike<number>, b: ArrayLike<number>) => {
	expect(a.length).toBe(b.length);
	let off = 0;
	for (let i = 0; i < a.length; i++) {
		off += Math.abs(a[i] - b[i]);
	}
	return off / Math.max(a.length, 1);
};

describe("the frames between those made of a loop", () => {
	it.each(["edge-of-day", "wrung-light"])(
		"%s: come out as if they'd been made",
		(id) => {
			const every = 4;
			const [first, second] = rowOf(id, every);
			expect([first.back, second.back]).toEqual([2, 1]);
			for (const [gap, { frames }] of [first, second].entries()) {
				expect(frames).toHaveLength(every - 1);
				const made = encodeFrame(listAt(id, gap * every + 2), 1);
				const between = frames && openFrame(frames[1]);
				expect(meanOff(between?.ramps ?? [], made?.ramps ?? [1])).toBeLessThan(1);
				expect(between?.steps).toHaveLength(made?.steps.length ?? -1);
			}
		},
		20_000,
	);

	it("gives none for what's another drawing each time", () => {
		for (const { frames } of rowOf("spiral", 4)) {
			expect(frames).toBeNull();
		}
	}, 20_000);
});

describe("a frame packed to hand over", () => {
	it("opens as it was", () => {
		const frame = encodeFrame(listAt("campfire", 0), 1);
		if (!frame) {
			throw new Error("the card draws campfire");
		}
		const { steps } = openFrame(packFrame(frame).packed);
		expect(steps.map(({ does }) => does)).toEqual(frame.steps.map(({ does }) => does));
		const [mark, same] = [steps, frame.steps].map((all) => all.find((one) => one.does === "marks"));
		expect(mark).toMatchObject({ from: same && "from" in same ? same.from : -1 });
	}, 20_000);
});
