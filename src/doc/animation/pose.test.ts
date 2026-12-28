import { describe, expect, it } from "vitest";

import { newDoc, rectShape } from "../makers";
import { STARTERS } from "../starters";

import { docMoves, motionKindsOf } from "./pose";

describe("docMoves", () => {
	it("says a drawing with nothing animated is still", () => {
		expect(docMoves(newDoc({ shapes: [rectShape(0, 0, 10, 10)] }))).toBe(false);
	});

	it("says a starter that plays moves", () => {
		const spectrum = STARTERS.find((starter) => starter.id === "spectrum");
		expect(spectrum && docMoves(spectrum.create())).toBe(true);
	});

	it("takes an effect that's on as motion, and one that's off as none", () => {
		const shape = rectShape(0, 0, 10, 10);
		shape.effects = [
			{ id: "e", kind: "spin", enabled: false, amount: 1, cycleCount: 1, phase: 0, angle: 90 },
		] as typeof shape.effects;
		expect(docMoves(newDoc({ shapes: [shape] }))).toBe(false);
		shape.effects[0].enabled = true;
		expect(docMoves(newDoc({ shapes: [shape] }))).toBe(true);
	});
});

describe("motionKindsOf", () => {
	it("tells keyframes from effects, and passes over those that do nothing", () => {
		const [still, keyed, looped] = [0, 1, 2].map(() => rectShape(0, 0, 10, 10));
		const spin = { id: "e", kind: "spin", amount: 1, cycleCount: 1, phase: 0, angle: 90 };
		looped.effects = [{ ...spin, enabled: true }] as typeof looped.effects;
		still.effects = [{ ...spin, enabled: false }] as typeof still.effects;
		const doc = newDoc({ shapes: [still, keyed, looped] });
		doc.animation.tracks = [
			{ id: "a", shapeId: still.id, property: "opacity", keys: [] },
			{
				id: "b",
				shapeId: keyed.id,
				property: "opacity",
				keys: [{ id: "k", time: 0, value: 1, ease: "linear" }],
			},
		] as typeof doc.animation.tracks;
		expect(motionKindsOf(doc, [still])).toEqual({ hasKeyframes: false, hasEffects: false });
		expect(motionKindsOf(doc, [keyed])).toEqual({ hasKeyframes: true, hasEffects: false });
		expect(motionKindsOf(doc, [looped])).toEqual({ hasKeyframes: false, hasEffects: true });
		expect(motionKindsOf(doc, doc.shapes)).toEqual({ hasKeyframes: true, hasEffects: true });
	});
});
