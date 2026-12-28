import { describe, expect, it } from "vitest";

import { buildDisplayList } from "../display/buildDisplayList";
import { sceneOf } from "../display/scene";
import { makeGroup, newDoc, newShape, polylineShape } from "../makers";
import { FollowSchema, TrailSchema } from "../schema/shape";
import { measurePath } from "../text/textOnPath";

import { distanceOfShare, shareAlong, startFor, trailRuns } from "./follow";

const follow = (rest: Record<string, unknown> = {}) =>
	FollowSchema.parse({ lineId: "line", ...rest });

describe("following a line", () => {
	it("goes round a whole number of times and ends where it began", () => {
		expect(shareAlong(follow(), 0, 4)).toBe(0);
		expect(shareAlong(follow(), 1, 4)).toBeCloseTo(0.25);
		expect(shareAlong(follow({ lapCount: 3 }), 1, 4)).toBeCloseTo(0.75);
		expect(shareAlong(follow({ startShare: 0.5 }), 3, 4)).toBeCloseTo(0.25);
		expect(shareAlong(follow({ isReversed: true }), 1, 4)).toBeCloseTo(0.75);
	});

	it("goes out and home again when it goes back and forth", () => {
		const there = follow({ goesBackAndForth: true });
		expect(shareAlong(there, 1, 4)).toBeCloseTo(0.5);
		expect(shareAlong(there, 2, 4)).toBeCloseTo(1);
		expect(shareAlong(there, 3, 4)).toBeCloseTo(0.5);
	});

	it("carries a shape's origin along the line as it's drawn, and turns it when asked", () => {
		const line = {
			...polylineShape(
				[
					[100, 100],
					[300, 100],
					[300, 300],
				],
				false,
			),
			id: "line",
		};
		const dot = newShape({
			points: [{ id: "p", x: 5, y: 5, isDot: true, cornerRadius: null }],
			origin: [5, 5],
			follow: follow(),
		});
		const doc = newDoc({ shapes: [line, dot] });
		doc.animation.duration = 4;
		const placeAt = (time: number) => {
			const posed = sceneOf(structuredClone(doc), time).byId.get(dot.id);
			const m = posed?.matrix ?? [1, 0, 0, 1, 0, 0];

			return [Math.round(m[0] * 5 + m[2] * 5 + m[4]), Math.round(m[1] * 5 + m[3] * 5 + m[5])];
		};
		expect(placeAt(0)).toEqual([100, 100]);
		expect(placeAt(1)).toEqual([200, 100]);
		expect(placeAt(2)).toEqual([300, 100]);
		expect(placeAt(3)).toEqual([300, 200]);
		// Turned to face down the second stretch: a quarter turn.
		doc.shapes[1].follow = follow({ turnsWithLine: true });
		const turned = sceneOf(structuredClone(doc), 3).byId.get(dot.id)?.matrix ?? [];
		expect(turned[0]).toBeCloseTo(0);
		expect(turned[1]).toBeCloseTo(1);
		expect(placeAt(3)).toEqual([300, 200]);
	});

	it("carries a group by the middle of what's in it, and moves with the line", () => {
		const line = {
			...polylineShape(
				[
					[0, 0],
					[400, 0],
				],
				false,
			),
			id: "line",
		};
		const group = makeGroup("Pair", { follow: follow() });
		const a = newShape({
			groupId: group.id,
			points: [
				{ id: "a1", x: 0, y: 0, isDot: true, cornerRadius: null },
				{ id: "a2", x: 20, y: 20, isDot: true, cornerRadius: null },
			],
		});
		const doc = newDoc({ shapes: [line, a], groups: [group] });
		doc.animation.duration = 4;
		const middleAt = (time: number) => {
			const m = sceneOf(structuredClone(doc), time).byId.get(a.id)?.matrix ?? [1, 0, 0, 1, 0, 0];

			return [Math.round(m[4] + 10), Math.round(m[5] + 10)];
		};
		expect(middleAt(0)).toEqual([0, 0]);
		expect(middleAt(2)).toEqual([200, 0]);
		// The line moved down the page: what follows it goes with it.
		doc.shapes[0].transform.y = 50;
		expect(middleAt(2)).toEqual([200, 50]);
	});

	it("paces each trip along the line by its ease, and still ends where it began", () => {
		const eased = follow({ ease: "easeInOut" });
		expect(shareAlong(eased, 0, 4)).toBe(0);
		// Slow to start, half way at half time, slow to arrive.
		expect(shareAlong(eased, 1, 4)).toBeLessThan(0.2);
		expect(shareAlong(eased, 2, 4)).toBeCloseTo(0.5);
		expect(shareAlong(eased, 3, 4)).toBeGreaterThan(0.8);
		// A curve of its own: fast at both ends, slow in the middle.
		const own = follow({ ease: "custom", easeCurve: [0.1, 0.6, 0.9, 0.4] });
		expect(shareAlong(own, 0.4, 4)).toBeGreaterThan(0.2);
		// Reversed it's the same trip from the other end.
		const back = follow({ ease: "easeIn", isReversed: true });
		expect(shareAlong(back, 1, 4)).toBeCloseTo(1 - shareAlong(follow({ ease: "easeIn" }), 1, 4));
		// Without an ease nothing has changed.
		expect(shareAlong(follow({ startShare: 0.3, isReversed: true }), 1, 4)).toBeCloseTo(0.05);
	});

	it("finds where to start to be at a place now", () => {
		const eased = follow({ ease: "easeInOut", lapCount: 2 });
		const start = startFor(eased, 0.7, 1.3, 4, true);
		expect(shareAlong({ ...eased, startShare: start }, 1.3, 4)).toBeCloseTo(0.7, 3);
	});

	it("leaves a trail over the way it has just come", () => {
		const measure = (isClosed: boolean) =>
			measurePath({
				curves: [
					[
						[0, 0],
						[100, 0],
						[300, 0],
						[400, 0],
					],
				],
				isClosed,
			});
		const trail = TrailSchema.parse({ enabled: true, length: 100 });
		// Well along an open line: one stretch behind it.
		expect(trailRuns(follow({ trail }), measure(false), 2, 4, 1)).toEqual([
			{ from: 100, to: 200, fromShare: 0, toShare: 1 },
		]);
		// Just started over: the rest of the trail is still running out at the end it left by.
		const restarted = trailRuns(follow({ trail }), measure(false), 0.25, 4, 1);
		expect(restarted).toHaveLength(2);
		expect(restarted[0]).toMatchObject({ from: 325, to: 400, fromShare: 0 });
		expect(restarted[1]).toMatchObject({ from: 0, to: 25, toShare: 1 });
		expect(restarted[0].toShare).toBeCloseTo(0.75);
		// Back and forth, just turned round at the far end: folded back along the line.
		const there = follow({ trail, goesBackAndForth: true });
		const turned = trailRuns(there, measure(false), 2.125, 4, 1);
		expect(turned[0].from).toBeCloseTo(325);
		expect(turned[0].to).toBe(400);
		expect(turned[1].from).toBe(400);
		expect(turned[1].to).toBeCloseTo(375);
		// On a closed line it runs across where the line closes.
		expect(trailRuns(follow({ trail }), measure(true), 0.25, 4, 1)).toEqual([
			{ from: -75, to: 25, fromShare: 0, toShare: 1 },
		]);
		// A line drawn at twice its size: the trail is as long on the page.
		expect(trailRuns(follow({ trail }), measure(false), 2, 4, 2)[0].from).toBe(150);
	});

	it("draws a rider's trail just under it, in the display list", () => {
		const line = {
			...polylineShape(
				[
					[0, 100],
					[400, 100],
				],
				false,
			),
			id: "line",
		};
		const dot = {
			...newShape({
				points: [{ id: "p", x: 0, y: 0, isDot: true, cornerRadius: null }],
				follow: follow({
					trail: TrailSchema.parse({ enabled: true, length: 80, width: 10, color: "#ff0000" }),
				}),
			}),
			id: "dot",
		};
		const doc = newDoc({ shapes: [line, dot] });
		doc.animation.duration = 4;
		const groups = buildDisplayList(doc, 2).groups;
		const at = groups.findIndex((group) => group.shapeId === "dot:trail");
		expect(at).toBeGreaterThan(-1);
		expect(groups[at - 1]?.shapeId).toBe("line");
		const bands = groups[at].items;
		expect(bands.length).toBeGreaterThan(1);
		// It fades: faintest at its far end, the trail's own colour at the rider.
		expect(bands[bands.length - 1].fill?.paint).toEqual({ kind: "solid", color: "#ff0000" });
		expect(bands[0].fill?.paint).not.toEqual({ kind: "solid", color: "#ff0000" });
		// And reaches from 80 behind the rider up to just past it, no wider than asked.
		const xs = bands.flatMap((item) =>
			item.path.flatMap((step) => (step.length > 1 ? [step[1]] : [])),
		);
		const ys = bands.flatMap((item) =>
			item.path.flatMap((step) => (step.length > 2 ? [step[2]] : [])),
		);
		expect(Math.min(...(xs as number[]))).toBeCloseTo(120);
		expect(Math.max(...(xs as number[]))).toBeCloseTo(205);
		expect(Math.max(...(ys as number[]))).toBeCloseTo(105);
		// Off, there's none.
		const without = { ...doc, shapes: [line, { ...dot, follow: follow() }] };
		expect(buildDisplayList(without, 2).groups.some((group) => group.shapeId === "dot:trail")).toBe(
			false,
		);
	});

	it("keeps a trail behind the rider however it's paced", () => {
		const path = measurePath({
			curves: [
				[
					[0, 0],
					[250, 0],
					[750, 0],
					[1000, 0],
				],
			],
			isClosed: false,
		});
		const trail = TrailSchema.parse({ enabled: true, length: 100 });
		const headOf = (rider: ReturnType<typeof follow>, time: number) =>
			distanceOfShare(path, shareAlong(rider, time, 4), rider.pace);
		// Back and forth from part way along: it turns round in the middle of the line too, and the
		// trail folds there instead of jumping to the other side of it.
		const there = follow({ trail, goesBackAndForth: true, startShare: 0.3 });

		for (const time of [1.99, 2.01, 3.99, 0.01]) {
			const runs = trailRuns(there, path, time, 4, 1);
			expect(runs[runs.length - 1].to).toBeCloseTo(headOf(there, time));
			const covered = runs.reduce((sum, run) => sum + Math.abs(run.to - run.from), 0);
			expect(covered).toBeCloseTo(100, 0);
		}

		// An ease that bounces back: while it's going backwards the trail is ahead of it on the
		// line, where it has just been.
		const bouncy = follow({ trail, ease: "bounceOut" });
		const going = [...Array(400)].map((_, i) => (4 * i) / 400);
		const backwards = going.find(
			(time) => time > 1 && headOf(bouncy, time) < headOf(bouncy, time - 0.01) - 0.5,
		);
		expect(backwards).toBeDefined();
		const runs = trailRuns(bouncy, path, backwards ?? 0, 4, 1);
		const last = runs[runs.length - 1];
		expect(last.from).toBeGreaterThan(last.to);
		// Stretching with speed takes its speed from before it started over, not across the jump.
		const fast = follow({ trail: { ...trail, stretchesWithSpeed: true } });
		const covered = (time: number) =>
			trailRuns(fast, path, time, 4, 1).reduce((sum, run) => sum + Math.abs(run.to - run.from), 0);
		expect(covered(0)).toBeCloseTo(covered(0.5), 0);
	});

	it("slides a back and forth rider without flipping the way it's heading", () => {
		let rider = follow({ goesBackAndForth: true, startShare: 0.2 });

		for (let wanted = 0.55; wanted < 0.95; wanted += 0.002) {
			const start = startFor(rider, wanted, 3.3, 4, false);
			expect(Math.abs(start - rider.startShare)).toBeLessThan(0.02);
			expect(shareAlong({ ...rider, startShare: start }, 3.3, 4)).toBeCloseTo(wanted, 2);
			rider = { ...rider, startShare: start };
		}
	});
});
