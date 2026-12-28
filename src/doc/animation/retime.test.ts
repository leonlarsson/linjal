import { describe, expect, it } from "vitest";

import { sceneOf } from "../display/scene";
import { createPrismDoc } from "../starters/prism";

import { retimeDoc } from "./retime";

describe("retiming", () => {
	it("slows keyframes and effects alike, so the loop looks the same at the same share of it", () => {
		const doc = createPrismDoc();
		const slow = retimeDoc(doc, 2);
		expect(slow.animation.duration).toBe(doc.animation.duration * 2);
		const before = sceneOf(doc, 0.75);
		const after = sceneOf(slow, 1.5);
		before.shapes.forEach((posed, i) => {
			posed.matrix.forEach((value, j) => {
				expect(after.shapes[i].matrix[j]).toBeCloseTo(value, 3);
			});
			expect(after.shapes[i].shape.stroke.trimEnd).toBeCloseTo(posed.shape.stroke.trimEnd, 5);
		});
	});

	it("leaves the document alone at a factor of one", () => {
		const doc = createPrismDoc();
		expect(retimeDoc(doc, 1)).toBe(doc);
	});
});
