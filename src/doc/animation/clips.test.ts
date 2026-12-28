import { expect, it } from "vitest";

import { checkDoc } from "../checking/check";
import { newDoc } from "../makers";
import { pixelShape } from "../pixels/picture/shape";
import { newPixels } from "../pixels/schema";
import { DocSchema, type TDoc } from "../schema";

import { clipTimesOf } from "./clips";
import { retimeDoc } from "./retime";

const withClips = (clips: TDoc["animation"]["clips"], shapes: TDoc["shapes"] = []): TDoc => {
	const doc = newDoc();

	return { ...doc, shapes, animation: { ...doc.animation, duration: 4, clips } };
};
const walk = { id: "walk", name: "Walk", start: 1, end: 3 };

it("gives a drawing's animations and a picture's as the same thing", () => {
	const pixels = {
		...newPixels(4, 4),
		frames: ["a", "b"].map((id) => ({ id, seconds: 2 })),
		clips: [{ id: "blink", name: "Blink", frameIds: ["b"] }],
	};
	const shape = pixelShape(pixels, { minX: 0, minY: 0, maxX: 16, maxY: 16 });
	expect(clipTimesOf(withClips([walk], [shape]))).toEqual([
		{ ...walk, shapeId: null },
		{ id: "blink", name: "Blink", start: 2, end: 4, shapeId: shape.id },
	]);
});

it("keeps one past the loop's end, and plays only what's inside", () => {
	const doc = withClips([walk, { ...walk, id: "run", start: 5, end: 6 }]);
	const short = { ...doc, animation: { ...doc.animation, duration: 2 } };
	expect(clipTimesOf(short)).toEqual([{ ...walk, end: 2, shapeId: null }]);
	expect(short.animation.clips).toHaveLength(2);
	expect(checkDoc(short).warnings.join()).toContain("can't be played");
});

it("goes with the loop when that's slowed, is saved with the document, and isn't there until there's one", () => {
	expect(retimeDoc(withClips([walk]), 2).animation.clips).toEqual([{ ...walk, start: 2, end: 6 }]);
	const saved = DocSchema.parse(JSON.parse(JSON.stringify(withClips([walk]))));
	expect(saved.animation.clips).toEqual([walk]);
	expect("clips" in retimeDoc(newDoc(), 2).animation).toBe(false);
	expect(DocSchema.parse(newDoc()).animation.clips).toBeUndefined();
});
