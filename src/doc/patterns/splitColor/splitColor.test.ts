import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { makePattern } from "#/doc/patterns/makePattern";
import type { TPattern } from "#/doc/patterns/patternSchema";
import { SPLIT_FIGURES } from "#/doc/patterns/splitColor/splitColorSchema";

import { placedListsOf } from "../settings/itemLists";

import { sketchOfFigure } from "./splitColor";
import { splitFiguresIn } from "./splitColorSettings";
import { figuresIn } from "./splitLook";

const BOX = { minX: 0, minY: 0, maxX: 320, maxY: 200 };
const STYLES = (patternKindOf("splitColor").variants ?? []).map((one) => one.value);

const settingsOf = (split: Partial<TPattern["split"]> = {}, more: Partial<TPattern> = {}) => ({
	...DEFAULT_PATTERN,
	kind: "splitColor" as const,
	variant: "scribble",
	size: 12,
	colors: ["#050507", "#ff2a2a", "#1fff4e", "#2a48ff"],
	...more,
	split: { ...DEFAULT_PATTERN.split, ...split },
	box: BOX,
});

/** The lines of each color, on whole hundredths of a px. */
const drawn = (split: Partial<TPattern["split"]> = {}, more: Partial<TPattern> = {}) =>
	makePattern(settingsOf(split, more)).shapes.slice(2);
const placesOf = (shapes: ReturnType<typeof drawn>) =>
	shapes.map(({ points }) => points.map(({ x, y }) => [Math.round(x * 100), Math.round(y * 100)]));

describe("split color", () => {
	it.each(SPLIT_FIGURES)("draws a %s in every style, all of it numbers", (subject) => {
		for (const variant of STYLES) {
			const lights = drawn({ subject, looseShare: 0.4 }, { variant });
			expect(lights).toHaveLength(3);
			expect(lights[0].points.length).toBeGreaterThan(8);
			expect(lights[0].points.every(({ x, y }) => Number.isFinite(x + y))).toBe(true);
		}

		expect(sketchOfFigure(settingsOf(), subject)).toMatch(/^M-?[\d.]+ -?[\d.]+L/);
	});

	it.each(STYLES)(
		"is back where it was after a whole turn, and elsewhere between: %s",
		(variant) => {
			const split = { subject: "knot" as const, looseShare: 0.5 };
			const at = (flowShift: number) => placesOf(drawn(split, { variant, flowShift }));
			expect(at(1)).toEqual(at(0));
			expect(at(0.3)).not.toEqual(at(0));
		},
	);

	it("draws the same lines in every color, a step apart", () => {
		const [first, second, third] = placesOf(drawn({ subject: "ring", distance: 0.1 }));
		// A tenth of the shorter side from the first to the last.
		expect(third.map(([x], i) => Math.abs(x - first[i][0] - 2000) < 3).every(Boolean)).toBe(true);
		expect(second.map(([, y], i) => y - first[i][1]).every((off) => off === 0)).toBe(true);
	});

	it("hides the far side of a round figure, unless it's see-through", () => {
		// A ball's lines round its middle: near half of them are in front.
		const through = drawn({ subject: "ball", showsFarSide: true })[0].edges.length;
		const solid = drawn({ subject: "ball" })[0];
		expect(solid.edges.length / through).toBeGreaterThan(0.4);
		expect(solid.edges.length / through).toBeLessThan(0.62);
	});

	it("goes in straight pieces with so many corners a turn, once it's angular", () => {
		const [line] = placesOf(
			drawn(
				{ subject: "ring", angularity: 1, cornerCount: 5, showsFarSide: true },
				{ variant: "scribble", size: 40 },
			),
		);
		const isCorner = line.map(([x, y], i) => {
			const [[ax, ay], [bx, by]] = [line[i - 1] ?? [x, y], line[i + 1] ?? [x, y]];
			const [one, other] = [Math.atan2(y - ay, x - ax), Math.atan2(by - y, bx - x)];

			return i > 0 && i < line.length - 1 && Math.abs(Math.sin(other - one)) > 0.15;
		});
		// A ring's line has sixty places to a turn, so there's a corner at every twelfth alone.
		expect(isCorner.every((is, i) => !is || i % 12 === 0)).toBe(true);
		expect(isCorner.filter(Boolean).length).toBeGreaterThan(20);
	});

	it("cuts lines where slices meet, so none runs from one to the next", () => {
		const [light] = drawn({ subject: "ball", slipDistance: 0.6, slipCount: 5, distance: 0 });
		const [whole] = drawn({ subject: "ball", distance: 0 });
		// The longest straight piece is as long as before: nothing joins two slices.
		const longest = ({ points, edges }: typeof light) => {
			const at = new Map(points.map((one) => [one.id, one]));

			return edges.reduce((most, { a, b }) => {
				const [from, to] = [at.get(a), at.get(b)];

				return from && to ? Math.max(most, Math.hypot(from.x - to.x, from.y - to.y)) : most;
			}, 0);
		};
		expect(longest(light)).toBeLessThanOrEqual(longest(whole) + 1e-6);
		expect(light.points.length).toBeGreaterThan(whole.points.length);
	});

	it("turns each color further than the last when they lag, so they aren't one shifted", () => {
		const [first, , third] = drawn({ subject: "cube", turnLag: 20, distance: 0 });
		expect(first.points.map(({ x }) => Math.round(x))).not.toEqual(
			third.points.map(({ x }) => Math.round(x)),
		);
	});

	it("adds up as light on a dark ground and as ink on a pale one, unless it's said", () => {
		const blendOf = (ground: string, mixing: TPattern["split"]["mixing"] = "auto") =>
			drawn({ mixing }, { colors: [ground, "#ff0000", "#00ffff"] })[0].blend;
		expect(blendOf("#050507")).toBe("add");
		expect(blendOf("#f6f2e8")).toBe("multiply");
		expect(blendOf("#f6f2e8", "light")).toBe("add");
	});

	it("keeps a line within a flat figure's outline, over a hole too", () => {
		const [{ points }] = drawn(
			{ subject: "donut", distance: 0 },
			{ variant: "hatching", size: 8, colors: ["#000000", "#ffffff"] },
		);
		const [{ x, y, size }] = figuresIn(settingsOf({ subject: "donut" }));
		const reach = (one: { x: number; y: number }) =>
			Math.hypot(one.x - x * 320, one.y - y * 200) / (size * 200);
		// Its ends may be ragged by some.
		expect(points.every((one) => reach(one) < 0.6 && reach(one) > 0.1)).toBe(true);
	});

	it("takes the seed's figures over, where they are, once one is moved", () => {
		const picture = { width: 200, height: 400 };
		const settings = { ...settingsOf({ subject: "ring", figureCount: 3 }) };
		const before = splitFiguresIn(settings, picture);
		const [list] = placedListsOf(settings, picture);
		const patch = list.withMoved("f2", 0.25, 0.75);
		expect(patch.split?.dealsFigures).toBe(false);
		expect(patch.split?.figures).toEqual(
			before.map((one) => (one.id === "f2" ? { ...one, x: 0.25, y: 0.75 } : one)),
		);
	});
});
