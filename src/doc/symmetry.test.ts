import { describe, expect, it } from "vitest";

import { applyMatrix, distance, type TVec } from "#/lib/math";

import { sceneOf } from "./display/scene";
import { makePoint, newDoc, newShape } from "./makers";
import type { TSymmetry } from "./schema/shape";
import {
	symmetryFrameAt,
	symmetryFrameOf,
	symmetrySpotNear,
	turnOfFrame,
	turnStepOf,
	uprightTurnOf,
} from "./symmetry";

const CENTER: TVec = [450, 450];

const symmetryOf = (kind: TSymmetry["kind"], copyCount = 12, isMirrored = false): TSymmetry => ({
	kind,
	copyCount,
	isMirrored,
});

const expectNear = (at: TVec | undefined, expected: TVec) => {
	expect(distance(at ?? [Number.NaN, 0], expected)).toBeLessThan(1e-6);
};

describe("where the copies lie", () => {
	it("puts what's drawn itself first, then each copy the same way out from the center", () => {
		for (const symmetry of [
			symmetryOf("radial", 7),
			symmetryOf("radial", 12, true),
			symmetryOf("mirrorX"),
			symmetryOf("mirrorY"),
			symmetryOf("mirrorBoth"),
		]) {
			const { copies } = symmetryFrameAt(symmetry, CENTER, 9);
			const count = { radial: symmetry.copyCount, mirrorBoth: 4 }[symmetry.kind as "radial"] ?? 2;
			expect(copies).toHaveLength(count);
			expectNear(applyMatrix(copies[0], [500, 300]), [500, 300]);

			for (const copy of copies) {
				expect(distance(applyMatrix(copy, [500, 300]), CENTER)).toBeCloseTo(
					distance([500, 300], CENTER),
					6,
				);
			}
		}
	});

	it("mirrors left to right across an upright line, and up to down across a level one", () => {
		const across = symmetryFrameAt(symmetryOf("mirrorX"), CENTER);
		expectNear(applyMatrix(across.copies[1], [500, 300]), [400, 300]);
		const down = symmetryFrameAt(symmetryOf("mirrorY"), CENTER);
		expectNear(applyMatrix(down.copies[1], [500, 300]), [500, 600]);
	});

	it("stands one mirror line of a kaleidoscope upright, however many copies it has", () => {
		for (let count = 2; count <= 32; count += 2) {
			const { mirrors } = symmetryFrameAt(symmetryOf("radial", count, true), CENTER);
			expect(mirrors).toHaveLength(count / 2);
			expect(mirrors.some(([x]) => Math.abs(x) < 1e-9)).toBe(true);
		}

		expect(uprightTurnOf(symmetryOf("radial", 6, true))).toBe(0);
		expect(uprightTurnOf(symmetryOf("radial", 8, false))).toBe(0);
	});

	it("leaves every mirror line where it is in the copy mirrored across it", () => {
		const frame = symmetryFrameAt(symmetryOf("radial", 10, true), CENTER, 4);

		for (const [x, y] of frame.mirrors) {
			const on: TVec = [CENTER[0] + x * 120, CENTER[1] + y * 120];
			const spot = symmetrySpotNear(frame, on, 1);
			expect(spot?.kind).toBe("mirror");
			expectNear(spot?.copy ? applyMatrix(spot.copy, on) : undefined, on);
		}
	});

	it("reads the same frame back off a shape that was moved, turned and resized", () => {
		const symmetry = symmetryOf("radial", 8, true);
		const shape = newShape({
			symmetry,
			origin: CENTER,
			points: [makePoint([500, 300])],
			transform: { x: 40, y: -10, rotation: 31, scaleX: 1.5, scaleY: 1.5 },
		});
		const posed = sceneOf(newDoc({ shapes: [shape] }), 0).byId.get(shape.id);

		if (!posed) {
			throw new Error("the shape isn't in the scene");
		}

		const read = symmetryFrameOf(symmetry, shape.origin, posed.matrix);
		const again = symmetryFrameAt(symmetry, read.center, turnOfFrame(read));
		expectNear(read.center, [490, 440]);
		const spots = (frame: typeof read) =>
			frame.copies.map((copy) => applyMatrix(copy, [600, 200])).sort((a, b) => a[0] - b[0]);
		spots(again).forEach((at, i) => {
			expectNear(at, spots(read)[i]);
		});
	});
});

describe("how far it turns before it looks the same", () => {
	it("lays every copy where another was", () => {
		for (const symmetry of [
			symmetryOf("radial", 7),
			symmetryOf("radial", 12, true),
			symmetryOf("mirrorBoth"),
		]) {
			const step = turnStepOf(symmetry) * 360;
			const spots = (turn: number) =>
				symmetryFrameAt(symmetry, CENTER, turn).copies.map((copy) => {
					// The same drawing, turned along with its frame.
					const angle = (turn * Math.PI) / 180;
					const drawn: TVec = [
						CENTER[0] + 90 * Math.cos(angle) - 40 * Math.sin(angle),
						CENTER[1] + 90 * Math.sin(angle) + 40 * Math.cos(angle),
					];

					return applyMatrix(copy, drawn);
				});
			const [before, after] = [spots(0), spots(step)];

			for (const at of after) {
				expect(Math.min(...before.map((was) => distance(was, at)))).toBeLessThan(1e-6);
			}
		}
	});
});

describe("where a line meets its copies", () => {
	const kaleidoscope = symmetryFrameAt(symmetryOf("radial", 12, true), CENTER);

	it("is the center first, then the nearest mirror line", () => {
		expect(symmetrySpotNear(kaleidoscope, [453, 446], 8)).toMatchObject({
			kind: "center",
			at: CENTER,
		});
		const spot = symmetrySpotNear(kaleidoscope, [455, 200], 8);
		expect(spot?.kind).toBe("mirror");
		expectNear(spot?.at, [450, 200]);
	});

	it("is nowhere when nothing is in reach", () => {
		expect(symmetrySpotNear(kaleidoscope, [490, 200], 8)).toBeNull();
		expect(symmetrySpotNear(symmetryFrameAt(symmetryOf("radial", 5), CENTER), [450, 200], 8)).toBe(
			null,
		);
	});

	it("is a copy of the line's start, which closes a ring", () => {
		const frame = symmetryFrameAt(symmetryOf("radial", 6), CENTER);
		const start: TVec = [450, 250];
		const next = applyMatrix(frame.copies[1], start);
		const spot = symmetrySpotNear(frame, [next[0] + 3, next[1] - 2], 8, start);
		expect(spot?.kind).toBe("start");
		expectNear(spot?.at, next);
	});

	it("has no center to be drawn to with one mirror line, only the line", () => {
		const frame = symmetryFrameAt(symmetryOf("mirrorX"), CENTER);
		expect(symmetrySpotNear(frame, [452, 451], 8)?.kind).toBe("mirror");
	});
});
