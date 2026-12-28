import { describe, expect, it } from "vitest";

import { IDENTITY, type TMatrix } from "#/lib/math";

import { type IDrawGroup, type IDrawItem } from "../display/drawList";
import { rectPath, type TPath } from "../geometry/path";

import { lightOfPicture } from "./pictureLight";

const SIZE = 20;

const group = (items: IDrawItem[], more: Partial<IDrawGroup> = {}): IDrawGroup => ({
	shapeId: "s",
	opacity: 1,
	blend: "normal",
	glow: null,
	items,
	...more,
});

const area = (path: TPath, color: string, more: Partial<IDrawItem> = {}): IDrawItem => ({
	path,
	matrix: IDENTITY,
	fill: { paint: { kind: "solid", color }, hasSeam: false },
	...more,
});

const line = (path: TPath, width: number, dash: [number, number] | null = null): IDrawItem => ({
	path,
	matrix: IDENTITY,
	stroke: {
		paint: { kind: "solid", color: "#ffffff" },
		width,
		cap: "butt",
		join: "miter",
		dash,
		dashOffset: 0,
	},
});

const drawn = (groups: IDrawGroup[], matrix: TMatrix = IDENTITY) => {
	const data = lightOfPicture(groups, { width: SIZE, height: SIZE, matrix, ground: "#000000" });

	return (x: number, y: number) => [...data.slice((y * SIZE + x) * 4, (y * SIZE + x) * 4 + 3)];
};

const near = (color: number[], wanted: number[]) =>
	color.forEach((value, i) => {
		expect(value).toBeCloseTo(wanted[i], 1);
	});

const all = rectPath(0, 0, SIZE, SIZE);

describe("a picture read as light", () => {
	it("has what's drawn where it's drawn, the later over the earlier", () => {
		const at = drawn([
			group([area(rectPath(0, 0, 10, 20), "#ff0000"), area(rectPath(5, 5, 10, 10), "#0000ff")]),
		]);
		near(at(2, 2), [1, 0, 0]);
		near(at(7, 7), [0, 0, 1]);
		near(at(17, 2), [0, 0, 0]);
	});

	it("leaves a hole empty by the even-odd rule, and fills it by the nonzero one", () => {
		const path = [...rectPath(2, 2, 16, 16), ...rectPath(6, 6, 8, 8)];
		near(drawn([group([area(path, "#ffffff")])])(10, 10), [0, 0, 0]);
		const whole = area(path, "#ffffff", {
			fill: { paint: { kind: "solid", color: "#ffffff" }, hasSeam: false, isNonzero: true },
		});
		near(drawn([group([whole])])(10, 10), [1, 1, 1]);
	});

	it("fades, blends and clips as a canvas does", () => {
		const under = group([area(all, "#808080")]);
		const over = [area(all, "#ff0000")];
		near(drawn([under, group(over, { opacity: 0.5 })])(5, 5), [0.75, 0.25, 0.25]);
		near(drawn([under, group(over, { blend: "multiply" })])(5, 5), [0.5, 0, 0]);
		near(drawn([under, group(over, { blend: "screen" })])(5, 5), [1, 0.5, 0.5]);
		const clipped = drawn([under, group(over, { clips: [rectPath(0, 0, 10, 20)] })]);
		near(clipped(5, 5), [1, 0, 0]);
		near(clipped(15, 5), [0.5, 0.5, 0.5]);
		const own = drawn([group([area(all, "#ff0000", { clip: rectPath(0, 0, 20, 10) })])]);
		near(own(5, 5), [1, 0, 0]);
		near(own(5, 15), [0, 0, 0]);
	});

	it("draws what's in one layer together before it's mixed in", () => {
		const layer = { id: "g", opacity: 0.5, blend: "normal" as const };
		const at = drawn([
			group([area(all, "#ff0000")], { layers: [layer] }),
			group([area(all, "#00ff00")], { layers: [layer] }),
		]);
		near(at(5, 5), [0, 0.5, 0]);
	});

	it("shows a hairline faintly, and a dashed line where its dashes are", () => {
		const across: TPath = [
			["M", 0, 10.5],
			["L", 20, 10.5],
		];
		const [hair] = drawn([group([line(across, 0.2)])])(10, 10);
		expect(hair).toBeGreaterThan(0.2);
		expect(hair).toBeLessThan(0.7);
		const dashed = drawn([group([line(across, 3, [5, 5])])]);
		near(dashed(2, 10), [1, 1, 1]);
		near(dashed(7, 10), [0, 0, 0]);
		near(dashed(12, 10), [1, 1, 1]);
	});

	it("has marks too small to see at about as much light as they give", () => {
		const spots = Float64Array.from(
			Array.from({ length: 400 }, (_, i) => [(i % 20) + 0.5, Math.floor(i / 20) + 0.5]).flat(),
		);
		const [half] = drawn([group([area([["D", "square", Math.SQRT1_2, spots]], "#ffffff")])])(9, 9);
		expect(half).toBeCloseTo(0.5, 2);
	});

	it("goes along a gradient, and lets a glow reach out", () => {
		const paint = {
			kind: "linear" as const,
			x1: 0,
			y1: 0,
			x2: 20,
			y2: 0,
			stops: [
				{ offset: 0, color: "#000000" },
				{ offset: 1, color: "#ffffff" },
			],
		};
		const at = drawn([group([area(all, "", { fill: { paint, hasSeam: false } })])]);
		expect(at(3, 5)[0]).toBeLessThan(at(10, 5)[0]);
		near(at(10, 5), [0.52, 0.52, 0.52]);
		const glow = { color: "#ff0000", radius: 6, strength: 1 };
		const lit = drawn([group([area(rectPath(8, 8, 4, 4), "#ffffff")], { glow })]);
		expect(lit(6, 10)[0]).toBeGreaterThan(0.05);
		near(lit(10, 10), [1, 1, 1]);
	});
});
