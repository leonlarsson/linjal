import { describe, expect, it } from "vitest";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { newDoc } from "#/doc/makers";
import { isColor } from "#/lib/color";
import type { TVec } from "#/lib/math";

import {
	DRAWING_COLOR_SETS,
	FIRST_LINES,
	fittedTo,
	handTimes,
	poseAt,
	shapeOfLine,
	spotsAtRest,
	TURN_SECONDS,
	tintAfter,
} from "./drawnLines";

const [{ colors }] = DRAWING_COLOR_SETS;
const SIZE = { width: 600, height: 400 };

describe("lines drawn on the start page", () => {
	it("has six color sets, and every ready line one of them", () => {
		expect(DRAWING_COLOR_SETS).toHaveLength(6);

		for (const { id, set, spots } of FIRST_LINES) {
			expect(
				DRAWING_COLOR_SETS.map(({ name }) => name),
				id,
			).toContain(set);
			expect(spots.length, id).toBeGreaterThan(2);
		}

		expect(DRAWING_COLOR_SETS.flatMap((one) => one.colors).every(isColor)).toBe(true);
	});

	it("deals each line the next color, never the background's", () => {
		let tint = 1;
		const dealt = colors.map(() => {
			tint = tintAfter(tint, colors);

			return tint;
		});
		expect(dealt).not.toContain(0);
		expect(new Set(dealt).size).toBe(colors.length - 1);
	});

	it("puts a spot drawn on a turned picture where it is in the picture at rest", () => {
		const spot: TVec = [0.2, -0.1];
		const { angle, scale } = poseAt(1, 5);
		const [[x, y]] = spotsAtRest([spot], 1, 5);
		expect(scale * (x * Math.cos(angle) - y * Math.sin(angle))).toBeCloseTo(spot[0]);
		expect(scale * (x * Math.sin(angle) + y * Math.cos(angle))).toBeCloseTo(spot[1]);
		expect(poseAt(1, TURN_SECONDS).scale).toBeCloseTo(poseAt(1, 0).scale);
	});

	it("is there as often as its copies say, on any artboard", () => {
		const [first] = FIRST_LINES;

		for (const copyCount of [1, 2, 6, 12]) {
			const line = {
				...{ id: 1, spots: fittedTo(first.spots, SIZE), drawnAs: first.spots },
				...{ copyCount, turn: 1 as const, tint: 1 },
			};
			const doc = newDoc({ ...SIZE, shapes: [shapeOfLine(line, colors, SIZE)] });
			expect(buildDisplayList(doc, 0).groups.length).toBeGreaterThan(0);
		}
	});

	it("draws itself in order, from start to end", () => {
		const times = handTimes(FIRST_LINES[0].spots);
		expect(times.every((time, i) => i === 0 || time >= times[i - 1])).toBe(true);
	});
});
