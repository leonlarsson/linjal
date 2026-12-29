import { describe, expect, test } from "vitest";

import { IDENTITY } from "#/lib/math";

import { rectPath } from "../../geometry/path";

import { bonesOf, sidesNotIn, thicknessOf } from "./wireBones";

describe("the bones of an outline", () => {
	test("a box has four corners, however many points its sides have", () => {
		const plain = bonesOf(rectPath(0, 0, 100, 50), IDENTITY);
		const finer = bonesOf(
			[
				["M", 50, 0],
				["L", 100, 0],
				["L", 100, 50],
				["L", 40, 50],
				["L", 0, 50],
				["L", 0, 0],
				["L", 50, 0],
				["Z"],
			],
			IDENTITY,
		);
		const sorted = (corners: [number, number][]) => corners.map(String).sort();
		expect(sorted(finer.corners)).toEqual(sorted(plain.corners));
		expect(plain.corners).toHaveLength(4);
		expect(plain.tails).toHaveLength(8);
		expect(finer.tails).toHaveLength(8);
		expect(plain.handles).toHaveLength(0);
	});

	test("a curve has a handle at each end, and runs on the way it was going", () => {
		const { corners, handles, tails } = bonesOf(
			[
				["M", 0, 0],
				["C", 0, 50, 50, 100, 100, 100],
			],
			IDENTITY,
		);
		expect(corners).toEqual([
			[0, 0],
			[100, 100],
		]);
		expect(handles).toEqual([
			[
				[0, 0],
				[0, 50],
			],
			[
				[100, 100],
				[50, 100],
			],
		]);
		expect(tails.map(({ way }) => way.map((one) => one + 0))).toEqual([
			[0, -1],
			[1, 0],
		]);
	});

	test("a bar is as thick as it's wide, and a circle half as thick as that", () => {
		expect(thicknessOf(rectPath(0, 0, 1000, 4))).toBeCloseTo(4, 1);
		expect(thicknessOf([["O", 5, 5, 8]])).toBeCloseTo(8, 5);
	});

	test("a side two boxes share is drawn once", () => {
		const drawn = new Set<string>();
		const sidesIn = (x: number) =>
			sidesNotIn(rectPath(x, 0, 10, 10), drawn).filter(([kind]) => kind === "L").length;
		expect([sidesIn(0), sidesIn(10), sidesIn(10)]).toEqual([4, 3, 0]);
	});

	test("a circle has none", () => {
		expect(bonesOf([["O", 0, 0, 10]], IDENTITY)).toEqual({ corners: [], handles: [], tails: [] });
	});
});
