import { describe, expect, it } from "vitest";

import { newDoc, rectShape } from "./makers";
import { docMoves } from "./pose";
import { STARTERS } from "./starters";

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
