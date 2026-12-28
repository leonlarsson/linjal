import { describe, expect, test } from "vitest";

import { IDENTITY } from "#/lib/math";

import { behindGlass, glassPasses, type IGlassPane } from "./finishGlass";
import type { IFinishSheet } from "./finishParts";
import { FinishSchema, type TFinish } from "./finishSchema";

const sheet: IFinishSheet = {
	id: "sheet",
	box: { minX: 0, minY: 0, maxX: 960, maxY: 540 },
	unit: 1,
	matrix: IDENTITY,
	colors: [],
	ground: { kind: "solid", color: "#101318" },
	paper: null,
	layers: [],
	clips: [],
} as unknown as IFinishSheet;

const paneOf = (more: object): IGlassPane => {
	const finish = FinishSchema.parse({ id: "g", kind: "glass", ...more });
	const groups = behindGlass([], finish as Extract<TFinish, { kind: "glass" }>, sheet);
	const pane = groups[0]?.layers?.[0].glass;

	if (!pane) {
		throw new Error("no glass");
	}

	return pane;
};

describe("ribbed glass", () => {
	test("uneven ribs slide on without a jump, and are back after a whole turn", () => {
		const edgesAt = (shift: number) => paneOf({ unevenness: 1, shift }).edges;
		/** How far the edge nearest the middle of the picture is from there. */
		const nearest = (edges: number[], x: number) =>
			edges.reduce((best, edge) => (Math.abs(edge - x) < Math.abs(best - x) ? edge : best));

		for (const whole of [-2, 0, 1, 3]) {
			for (const [i, edge] of edgesAt(whole).entries()) {
				expect(edge).toBeCloseTo(edgesAt(0)[i], 6);
			}

			for (const edge of edgesAt(whole).slice(2, -2)) {
				expect(Math.abs(nearest(edgesAt(whole - 1e-4), edge) - edge)).toBeLessThan(0.05);
				expect(Math.abs(nearest(edgesAt(whole + 1e-4), edge) - edge)).toBeLessThan(0.05);
			}
		}
	});

	test("its ribs reach from one side to the other at every width, shape and angle", () => {
		for (const shape of ["round", "wave", "flat"]) {
			for (const size of [8, 56, 400]) {
				for (const turn of [0, 30, 90, -45]) {
					const pane = paneOf({ shape, size, turn, unevenness: 0.8, shift: 0.4 });
					expect(pane.edges[0]).toBeLessThanOrEqual(pane.bounds.minX);
					expect(pane.edges[pane.edges.length - 1]).toBeGreaterThanOrEqual(pane.bounds.maxX);

					for (const { strips } of glassPasses(pane)) {
						expect(strips[0].start).toBeCloseTo(pane.start, 6);
						expect(strips[strips.length - 1].end).toBeCloseTo(pane.end, 6);
						strips.slice(1).forEach((strip, i) => {
							expect(strip.start).toBeCloseTo(strips[i].end, 6);
						});

						// Nothing is seen from further off than the room the canvas keeps for it.
						for (const { start, seenStart } of strips) {
							expect(Math.abs(seenStart - start)).toBeLessThanOrEqual(pane.reach + 1e-6);
						}
					}
				}
			}
		}
	});

	test("starting and ending at the same place, there's no glass", () => {
		const finish = FinishSchema.parse({ id: "g", kind: "glass", paneStart: 0.5, paneEnd: 0.5 });
		expect(behindGlass([], finish as Extract<TFinish, { kind: "glass" }>, sheet)).toEqual([]);
	});
});
