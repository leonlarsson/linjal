import { describe, expect, it } from "vitest";

import { PATTERN_EXAMPLES, pictureOfExample } from "#/editor/patternExamples";

import { listOfPicture } from "../pictureList";

import { encodeFrame, MOST_STOPS } from "./encode";

const listOf = (id: string) => {
	const example = PATTERN_EXAMPLES.find((one) => one.id === id);
	if (!example) {
		throw new Error(`No example ${id}`);
	}
	return listOfPicture({ ...pictureOfExample(example), motion: undefined });
};

describe("a frame for the graphics card", () => {
	it.each([
		["characters", "hackerman", "marks"],
		["glass that adds its light", "perihelion", "fill"],
		["fine lines", "timepiece", "lines"],
	])("takes %s", (_, id, does) => {
		const frame = encodeFrame(listOf(id), 1);
		expect(frame?.steps.some((step) => step.does === does)).toBe(true);
		// A number that isn't one takes a whole shape away on the card, without a word.
		expect(frame?.numbers.every(Number.isFinite)).toBe(true);
	});

	it("puts down everything it draws by itself", () => {
		for (const id of ["hackerman", "perihelion", "campfire"]) {
			let depth = 0;
			for (const { does } of encodeFrame(listOf(id), 1)?.steps ?? []) {
				depth += does === "open" ? 1 : does === "close" ? -1 : 0;
				expect(depth).toBeGreaterThanOrEqual(0);
			}
			expect(depth).toBe(0);
		}
	});

	it("works gradients of many colors out ahead, once each", () => {
		const frame = encodeFrame(listOf("perihelion"), 1);
		const rows = new Set<number>();
		for (const step of frame?.steps ?? []) {
			if ("paint" in step && step.paint.kind !== "solid" && step.paint.kind !== "grain") {
				expect(step.paint.offsets.length).toBeLessThanOrEqual(MOST_STOPS);
				if (step.paint.ramp !== null) {
					rows.add(step.paint.ramp);
				}
			}
		}
		expect(rows.size).toBeGreaterThan(0);
		expect(frame?.ramps.length).toBe(rows.size * 512 * 4);
	});
});
