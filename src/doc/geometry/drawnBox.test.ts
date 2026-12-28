import { describe, expect, it } from "vitest";

import type { TVec } from "#/lib/math";

import { buildDisplayList } from "../display/buildDisplayList";
import { ellipseShape, makeGroup, newDoc, polylineShape, rectShape } from "../makers";
import type { TShape } from "../schema/shape";
import { displayListToSvg } from "../svg/svg";

import { drawnBoxOf } from "./drawnBox";

const boxOf = (...shapes: TShape[]) => {
	const list = buildDisplayList(newDoc({ shapes }), 0);
	const { minX, minY, maxX, maxY } = drawnBoxOf(list.groups[list.groups.length - 1]);

	return [minX, minY, maxX, maxY].map((value) => Math.round(value * 100) / 100);
};

const line = (spots: TVec[], stroke: Partial<TShape["stroke"]>, isClosed = false) => {
	const shape = polylineShape(spots, isClosed);

	return {
		...shape,
		fill: null,
		stroke: { ...shape.stroke, enabled: true, width: 20, ...stroke },
	} satisfies TShape;
};

const filled = (shape: TShape): TShape => ({
	...shape,
	fill: { kind: "solid", color: "#ffffff" },
	stroke: { ...shape.stroke, enabled: false },
});

describe("the box around what's drawn", () => {
	it("holds the point of a sharp corner, which an SVG is told to draw as the canvas does", () => {
		const sharp: TVec[] = [
			[80, 170],
			[100, 60],
			[120, 170],
		];
		const pointed = line(sharp, { join: "miter", cap: "butt", width: 12 });
		// Half the width over the sine of half the angle: 33 px above the corner.
		expect(boxOf(pointed)[1]).toBeCloseTo(60 - (6 * Math.hypot(20, 110)) / 20, 1);
		const svg = (shape: TShape) =>
			displayListToSvg(buildDisplayList(newDoc({ shapes: [shape] }), 0));
		expect(svg(pointed)).toContain('stroke-linejoin="miter" stroke-miterlimit="10"');
		expect(svg(line(sharp, { join: "round" }))).not.toContain("miterlimit");
	});

	it("ends a line as its caps do", () => {
		const spots: TVec[] = [
			[50, 50],
			[150, 50],
		];
		expect(boxOf(line(spots, { cap: "butt" }))).toEqual([50, 40, 150, 60]);
		expect(boxOf(line(spots, { cap: "round" }))).toEqual([40, 40, 160, 60]);
		expect(boxOf(line(spots, { cap: "square" }))).toEqual([40, 40, 160, 60]);
	});

	it("takes in a corner as it's joined: pointed, round or cut off", () => {
		// A right angle that points up: its tip is half the width times √2 above the corner.
		const spots: TVec[] = [
			[50, 150],
			[100, 100],
			[150, 150],
		];
		const topOf = (join: TShape["stroke"]["join"]) => boxOf(line(spots, { join, cap: "butt" }))[1];
		expect(topOf("miter")).toBeCloseTo(100 - 10 * Math.SQRT2, 1);
		expect(topOf("round")).toBe(90);
		expect(topOf("bevel")).toBeCloseTo(100 - 10 * Math.SQRT1_2, 1);
	});

	it("goes round a curve, not round its handles", () => {
		const circle = filled(ellipseShape(100, 100, 40, 30));
		circle.edges = [
			{ ...circle.edges[0], handleA: [0, 60], handleB: [40, 0] },
			...circle.edges.slice(1),
		];
		const [, , , bottom] = boxOf(circle);
		// The handle reaches to 160; the curve itself turns back well before.
		expect(bottom).toBeGreaterThan(130);
		expect(bottom).toBeLessThan(145);
		expect(boxOf(filled(ellipseShape(100, 100, 40, 30)))).toEqual([60, 70, 140, 130]);
	});

	it("takes a line's width through the shape's own size and turn", () => {
		const box = line(
			[
				[90, 90],
				[110, 90],
				[110, 110],
				[90, 110],
			],
			{ join: "miter" },
			true,
		);
		box.origin = [100, 100];
		box.transform = { x: 0, y: 0, rotation: 0, scaleX: 3, scaleY: 1 };
		expect(boxOf(box)).toEqual([40, 80, 160, 120]);
		box.transform = { x: 5, y: 0, rotation: 90, scaleX: 3, scaleY: 1 };
		expect(boxOf(box)).toEqual([85, 40, 125, 160]);
	});

	it("adds a glow, and stops at a mask", () => {
		const glowing = filled(rectShape(100, 100, 50, 50));
		glowing.glow = { ...glowing.glow, enabled: true, radius: 20, strength: 1 };
		expect(boxOf(glowing)).toEqual([70, 70, 180, 180]);
		const group = makeGroup("Masked", { isClipped: true });
		const mask = { ...filled(rectShape(110, 0, 20, 500)), groupId: group.id };
		const list = buildDisplayList(
			newDoc({ shapes: [mask, { ...glowing, groupId: group.id }], groups: [group] }),
			0,
		);
		const box = drawnBoxOf(list.groups[list.groups.length - 1]);
		expect(box).toEqual({ minX: 110, minY: 70, maxX: 130, maxY: 180 });
	});

	it("is empty for what can't be seen", () => {
		const clear = filled(rectShape(0, 0, 50, 50));
		clear.fill = { kind: "solid", color: "#ffffff00" };
		expect(boxOf(clear)[0]).toBe(Number.POSITIVE_INFINITY);
	});
});
