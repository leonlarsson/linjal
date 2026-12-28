import { describe, expect, it } from "vitest";

import { clipTimesOf } from "#/doc/animation/clips";
import { newDoc } from "#/doc/makers";

import { newPixels, type TPixels } from "../schema";

import { withClipsKept } from "./clips";
import { withFrames } from "./frames";
import { pixelShape } from "./shape";

const picture = (): TPixels => ({
	...newPixels(4, 4),
	frames: ["a", "b", "c", "d", "e"].map((id) => ({ id, seconds: 0.1 })),
	clips: [
		{ id: "idle", name: "Idle", frameIds: ["a", "b"] },
		{ id: "walk", name: "Walk", frameIds: ["c", "d", "e"] },
	],
});
const inOrder = (pixels: TPixels, ids: string) =>
	withFrames(
		pixels,
		[...ids].map((id) => pixels.frames.find((frame) => frame.id === id) ?? { id, seconds: 0.1 }),
	);
const runsOf = ({ clips }: TPixels) => clips.map(({ frameIds }) => frameIds.join(""));

describe("a picture's clips", () => {
	it("stay runs of frames, whatever happens to those", () => {
		const pixels = picture();
		expect(runsOf(withClipsKept(inOrder(pixels, "bce")))).toEqual(["b", "ce"]);
		expect(runsOf(withClipsKept(inOrder(pixels, "cde")))).toEqual(["cde"]);
		expect(runsOf(withClipsKept(inOrder(pixels, "acbde"), { movedId: "b" }))).toEqual([
			"a",
			"cbde",
		]);
		expect(runsOf(withClipsKept(inOrder(pixels, "abecd"), { movedId: "e" }))).toEqual([
			"ab",
			"ecd",
		]);
		expect(runsOf(withClipsKept(inOrder(pixels, "abced"), { movedId: "e" }))).toEqual([
			"ab",
			"ced",
		]);
		const copy = { id: "f", of: "b" };
		expect(runsOf(withClipsKept(inOrder(pixels, "abfcde"), { copy }))).toEqual(["abf", "cde"]);
	});

	it("say when they play", () => {
		const doc = newDoc();
		doc.shapes = [pixelShape(picture(), { minX: 0, minY: 0, maxX: 4, maxY: 4 })];
		doc.animation.duration = 0.5;
		const times = clipTimesOf(doc).map(({ name, start, end }) => [
			name,
			Number(start.toFixed(3)),
			Number(end.toFixed(3)),
		]);
		expect(times).toEqual([
			["Idle", 0, 0.2],
			["Walk", 0.2, 0.5],
		]);
	});
});
