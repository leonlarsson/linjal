import { describe, expect, it } from "vitest";

import { applyMatrix, type TVec } from "#/lib/math";

import { buildDisplayList } from "./display/buildDisplayList";
import { sceneOf } from "./display/scene";
import { stampsOf } from "./display/stamps";
import type { TCurve } from "./geometry/bezier";
import { makeGroup, newDoc, polylineShape, rectShape } from "./makers";
import type { TDoc } from "./schema";
import { TrackSchema } from "./schema/animation";
import { StampsSchema } from "./schema/shape";
import { stampMatrix, stampSpots } from "./stamps";

const straight = (from: TVec, to: TVec): TCurve => [
	from,
	[from[0] + (to[0] - from[0]) / 3, from[1] + (to[1] - from[1]) / 3],
	[from[0] + ((to[0] - from[0]) * 2) / 3, from[1] + ((to[1] - from[1]) * 2) / 3],
	to,
];

const line = { curves: [straight([0, 0], [100, 0])], isClosed: false };
const square = {
	curves: [
		straight([0, 0], [100, 0]),
		straight([100, 0], [100, 100]),
		straight([100, 100], [0, 100]),
		straight([0, 100], [0, 0]),
	],
	isClosed: true,
};
const settings = (rest: Partial<ReturnType<typeof StampsSchema.parse>> = {}) =>
	StampsSchema.parse({ enabled: true, ...rest });
const xs = (spots: ReturnType<typeof stampSpots>) => spots.map((spot) => Math.round(spot.spot[0]));

describe("stamps", () => {
	it("spreads by spacing: a run centered on an open line, an even fit round a closed one", () => {
		expect(xs(stampSpots(settings({ spacing: 40 }), [line], 0, 2))).toEqual([10, 50, 90]);
		// 400 round, asked for 70 apart: 6 fit, 66.7 apart, starting where the line does.
		const round = stampSpots(settings({ spacing: 70 }), [square], 0, 2);
		expect(round).toHaveLength(6);
		expect(round[0].spot).toEqual([0, 0]);
		expect(round[3].spot[0]).toBeCloseTo(100);
		expect(round[3].spot[1]).toBeCloseTo(100);
	});

	it("spreads by count: one at each end of an open line, one alone in the middle", () => {
		expect(xs(stampSpots(settings({ spread: "byCount", count: 5 }), [line], 0, 2))).toEqual([
			0, 25, 50, 75, 100,
		]);
		expect(xs(stampSpots(settings({ spread: "byCount", count: 1 }), [line], 0, 2))).toEqual([50]);
		expect(stampSpots(settings({ spread: "byCount", count: 8 }), [square], 0, 2)).toHaveLength(8);
	});

	it("flows along the whole line a whole number of times a loop, seamless, each stamp keeping its looks", () => {
		const flowing = settings({ spread: "byCount", count: 4, flowLaps: 1 });
		const start = stampSpots(flowing, [square], 0, 4);
		const end = stampSpots(flowing, [square], 4, 4);
		expect(end).toEqual(start);
		// A quarter of the way through, each has gone a quarter of the way round: one place, 100 along.
		const later = stampSpots(flowing, [square], 1, 4);
		const moved = later.find((spot) => spot.slot === start[0].slot);
		expect(moved?.spot[0]).toBeCloseTo(100);
		expect(moved?.spot[1]).toBeCloseTo(0);
		// Just before the loop ends, the stamp about to reach the start is the one that starts there.
		const almost = stampSpots(flowing, [square], 3.999, 4);
		const last = almost.at(-1);
		expect(last?.slot).toBe(start[0].slot);
		// On an open line they travel end to end, as on a belt: what leaves the end comes in at the start.
		const open = settings({ spacing: 40, flowLaps: 1 });
		expect(xs(stampSpots(open, [line], 1, 4))).toEqual([0, 40, 80]);
		expect(stampSpots(open, [line], 4, 4)).toEqual(stampSpots(open, [line], 0, 4));
	});

	it("leaves out the stamps past the line's trim, keeping the rest where they are", () => {
		const spaced = settings({ spacing: 40 });
		expect(xs(stampSpots(spaced, [line], 0, 4, { start: 0, end: 0.4 }))).toEqual([10]);
		expect(xs(stampSpots(spaced, [line], 0, 4, { start: 0.6, end: 1 }))).toEqual([90]);
		// Across two lines, one after the other: half is the whole of the first.
		const both = stampSpots(spaced, [line, line], 0, 4, { start: 0, end: 0.5 });
		expect(both.length).toBe(3);
	});

	it("sits to the right of the line's direction, turned with it, sized and varied the same each time", () => {
		const spot = { spot: [10, 0] as TVec, angle: 0, slot: 3 };
		const matrix = stampMatrix(settings({ offset: 5, size: 2 }), spot);
		expect(applyMatrix(matrix, [0, 0])).toEqual([10, 5]);
		expect(applyMatrix(matrix, [1, 0])).toEqual([12, 5]);
		const upright = stampMatrix(settings({ turnsWithLine: false }), {
			...spot,
			angle: Math.PI / 2,
		});
		expect(applyMatrix(upright, [1, 0])[0]).toBeCloseTo(11);
		const varied = settings({ scatter: 20, sizeVariation: 0.5, turnVariation: 45, seed: 7 });
		expect(stampMatrix(varied, spot)).toEqual(stampMatrix(varied, spot));
		expect(stampMatrix(varied, spot)).not.toEqual(stampMatrix(varied, { ...spot, slot: 4 }));
	});

	describe("in the display list", () => {
		const leaf = () => ({ ...rectShape(-5, -5, 10, 10), id: "leaf" });
		const vine = (stamps = {}) => ({
			...polylineShape(
				[
					[0, 100],
					[300, 100],
				],
				false,
			),
			id: "vine",
			stamps: settings({ sourceId: "leaf", spread: "byCount", count: 3, ...stamps }),
		});
		const docOf = (shapes: TDoc["shapes"], rest: Partial<TDoc> = {}) => newDoc({ shapes, ...rest });

		it("draws the stamped shape at each stamp, over the line, centered on it", () => {
			const doc = docOf([leaf(), vine()]);
			const groups = buildDisplayList(doc, 0).groups;
			const at = groups.findIndex((group) => group.shapeId === "vine:stamps:leaf");
			expect(groups[at - 1].shapeId).toBe("vine");
			expect(groups[at].drawnWithId).toBe("vine");
			const stamped = groups[at].items;
			expect(stamped).toHaveLength(3);
			// The leaf's middle goes onto the line: at its start, middle and end.
			const middles = stamped.map((item) => applyMatrix(item.matrix, [0, 0]));
			expect(middles.map(([x]) => Math.round(x))).toEqual([0, 150, 300]);
			expect(middles.every(([, y]) => Math.round(y) === 100)).toBe(true);
		});

		it("puts one upright on each point that's on no line: a click places one", () => {
			const dots = {
				...vine(),
				edges: [],
				points: [
					{ id: "a", x: 20, y: 30, isDot: true, cornerRadius: null },
					{ id: "b", x: 80, y: 30, isDot: true, cornerRadius: null },
				],
			};
			const stamped = buildDisplayList(docOf([leaf(), dots]), 0).groups.find(
				(group) => group.shapeId === "vine:stamps:leaf",
			);
			expect(stamped?.items.map((item) => applyMatrix(item.matrix, [0, 0]))).toEqual([
				[20, 30],
				[80, 30],
			]);
		});

		it("still stamps a hidden shape, and stamps nothing that would draw itself", () => {
			const hidden = { ...leaf(), isHidden: true };
			const groups = buildDisplayList(docOf([hidden, vine()]), 0).groups;
			expect(groups.map((group) => group.shapeId)).toEqual(["vine", "vine:stamps:leaf"]);
			const own = vine({ sourceId: "vine" });
			expect(buildDisplayList(docOf([own]), 0).groups.map((group) => group.shapeId)).toEqual([
				"vine",
			]);
			const gone = vine({ sourceId: "nothing" });
			expect(stampsOf(sceneOf(docOf([gone]), 0), sceneOf(docOf([gone]), 0).shapes[0])).toBe(null);
		});

		it("stamps every shape of a group, each in its own look", () => {
			const group = makeGroup("Flower", { id: "flower" });
			const petal = { ...rectShape(-5, -5, 10, 10), id: "petal", groupId: "flower" };
			const middle = { ...rectShape(-2, -2, 4, 4), id: "middle", groupId: "flower" };
			const doc = docOf([petal, middle, vine({ sourceId: "flower" })], { groups: [group] });
			const ids = buildDisplayList(doc, 0).groups.map((each) => each.shapeId);
			expect(ids).toContain("vine:stamps:petal");
			expect(ids).toContain("vine:stamps:middle");
		});

		it("carries a stamped group as one: a shape moving inside it doesn't drag the rest", () => {
			const group = makeGroup("Flower", { id: "flower" });
			const frame = { ...rectShape(-5, -5, 10, 10), id: "frame", groupId: "flower" };
			const ball = { ...rectShape(-2, -2, 4, 4), id: "ball", groupId: "flower" };
			const doc = docOf([frame, ball, vine({ sourceId: "flower", count: 1 })], {
				groups: [group],
			});
			doc.animation.duration = 2;
			doc.animation.tracks = [
				TrackSchema.parse({
					id: "t",
					shapeId: "ball",
					property: "transform.x",
					keys: [
						{ id: "k1", time: 0, value: 0 },
						{ id: "k2", time: 1, value: 100 },
					],
				}),
			];
			const frameAt = (time: number) => {
				const [item] =
					buildDisplayList(doc, time).groups.find((each) => each.shapeId === "vine:stamps:frame")
						?.items ?? [];

				return applyMatrix(item.matrix, [0, 0]);
			};
			expect(frameAt(1)[0]).toBeCloseTo(frameAt(0)[0]);
		});

		it("follows the stamped shape's own motion but not where it is", () => {
			const moved = { ...leaf(), transform: { ...leaf().transform, x: 500, rotation: 90 } };
			const doc = docOf([moved, vine()]);
			const [first] =
				buildDisplayList(doc, 0).groups.find((group) => group.shapeId === "vine:stamps:leaf")
					?.items ?? [];
			// Still on the line's start, and turned as the leaf is.
			const middle = applyMatrix(first.matrix, [0, 0]);
			expect(middle[0]).toBeCloseTo(0);
			expect(middle[1]).toBeCloseTo(100);
			const right = applyMatrix(first.matrix, [1, 0]);
			expect(right[1] - middle[1]).toBeCloseTo(1);
		});
	});
});
