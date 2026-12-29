import { describe, expect, test } from "vitest";

import { IDENTITY } from "#/lib/math";

import { behindGlass, glassPasses, type IGlassPane } from "./finishGlass";
import type { IFinishSheet } from "./finishParts";
import { FinishSchema, type TFinish } from "./finishSchema";
import { CUT_GLASSES, MOST_MOVED, seenThroughCut } from "./glass/glassCuts";
import { seenAt } from "./glass/seenAt";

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

describe("other glass", () => {
	const lookAt = (more: object, x: number, y: number) => {
		const pane = paneOf(more);

		if (!pane.more) {
			throw new Error("plain ribs");
		}

		return seenAt(pane, pane.more, x, y);
	};
	const places = Array.from({ length: 400 }, (_, i) => [
		((i * 97) % 960) - 480,
		((i * 61) % 540) - 270,
	]);

	test.each(CUT_GLASSES)(
		"%s is back where it was after a turn, and shows nothing from too far off",
		(glass) => {
			const more = { glass, size: 40, variety: 1, wind: 1, frost: 0.2 };
			const cut = paneOf(more).more?.cut;

			if (!cut) {
				throw new Error("not cut");
			}

			for (const [x, y] of places) {
				const start = lookAt(more, x, y);
				const end = lookAt({ ...more, shift: 0.9999999 }, x, y);
				expect(end.across).toBeCloseTo(start.across, 1);
				expect(end.down).toBeCloseTo(start.down, 1);
				expect(start.shine).toBeGreaterThanOrEqual(0);
				expect(start.shine).toBeLessThanOrEqual(1);
				// What's between blocks is darker than any glass.
				expect(start.shade).toBeLessThanOrEqual(glass === "blocks" ? 2 : 1);
				const { across, down } = seenThroughCut(x / 17, y / 17, cut);
				expect(Math.hypot(across, down)).toBeLessThanOrEqual(MOST_MOVED[glass]);
			}
		},
	);

	test("the corners between blocks bend nothing, so no light from a block fills them", () => {
		const cut = paneOf({ glass: "blocks", variety: 1 }).more?.cut;

		if (!cut) {
			throw new Error("not cut");
		}

		for (const [x, y] of [
			[0.01, 0.01],
			[0.99, 0.01],
			[2.99, 1.99],
		]) {
			const { across, down, shade } = seenThroughCut(x, y, cut);
			expect(Math.abs(across) + Math.abs(down)).toBe(0);
			expect(shade).toBeGreaterThan(1);
		}
	});

	test("rings of glass look the same all the way round their middle", () => {
		const first = lookAt({ glass: "rings" }, 680, 270);

		for (const angle of [0.5, 2, 4]) {
			const at = lookAt(
				{ glass: "rings" },
				480 + Math.cos(angle) * 200,
				270 + Math.sin(angle) * 200,
			);
			expect(Math.hypot(at.across, at.down)).toBeCloseTo(Math.hypot(first.across, first.down), 4);
			expect(at.shine).toBeCloseTo(first.shine, 6);
		}
	});

	test("straight ribs say nothing more than they did, so older pictures stay as they are", () => {
		expect(paneOf({}).more).toBeUndefined();
		expect(paneOf({ swing: 1 }).more).toBeDefined();
	});
});
