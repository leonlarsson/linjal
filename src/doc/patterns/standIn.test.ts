import { describe, expect, it } from "vitest";

import { applyMatrix, boundsOf, type IBounds } from "#/lib/math";

import { newEffect } from "../animation/effects";
import { sceneOf } from "../display/scene";
import { newFinish } from "../finishes/finishSettings";
import { makeGroup, newDoc, newShape } from "../makers";
import { type TDoc } from "../schema";
import { type TShape } from "../schema/shape";

import { DEFAULT_PATTERN } from "./defaults";
import { makePattern } from "./makePattern";
import { withPatternsAt } from "./motion/patternsAt";
import type { TPattern } from "./patternSchema";
import { withPatternAdded } from "./remake";
import { standInIdOf, standingPatternsOf, withStandIns } from "./standIn";

const BOX = { minX: 0, minY: 0, maxX: 400, maxY: 300 };

/** A document with a pattern that grows, over a shape of its own. */
const movingDoc = (kind: TPattern["kind"] = "squares", rest: Partial<TPattern> = {}) => {
	const settings = { ...DEFAULT_PATTERN, box: BOX, kind, ...rest } as TPattern;
	const added = withPatternAdded(
		newDoc({ shapes: [newShape({ name: "Under" })] }),
		settings,
		false,
	);
	const doc = newDoc({ shapes: added.shapes, groups: added.groups });
	const groupId = added.groups.find((group) => group.pattern)?.id as string;
	const key = (time: number, value: number) => ({
		id: `k${time}`,
		time,
		value,
		ease: "linear" as const,
	});
	const keys = [key(0, 60), key(2, 90)];
	doc.animation.tracks = [{ id: "t", shapeId: groupId, property: "pattern.size", keys }];

	return { doc, groupId };
};

const withShapes = (doc: TDoc, change: (shape: TShape, i: number) => TShape): TDoc => ({
	...doc,
	shapes: doc.shapes.map((shape, i) => (shape.name === "Under" ? shape : change(shape, i))),
});

const boxOf = (doc: Pick<TDoc, "shapes">): IBounds =>
	boundsOf(doc.shapes.flatMap(({ points }) => points.map(({ x, y }): [number, number] => [x, y])));

describe("a picture's place in a document", () => {
	it("takes one shape where the pattern had all of its own, and changes nothing else", () => {
		const { doc, groupId } = movingDoc();
		const [pattern] = standingPatternsOf(doc);
		expect(pattern.group.id).toBe(groupId);
		const shown = withStandIns(doc, [{ of: pattern, box: BOX }]);
		expect(shown.shapes).toHaveLength(2);
		expect(shown.shapes[0]).toBe(doc.shapes[0]);
		expect(shown.shapes[1].id).toBe(standInIdOf(pattern));
		// Nothing of it is made as it's posed: it no longer moves by its settings.
		expect(withPatternsAt(shown, 1)).toBe(shown);
		expect(doc.shapes.length).toBeGreaterThan(1);
		expect(withStandIns(doc, [{ of: pattern, box: BOX }])).toBe(shown);
	});

	it("is where the pattern has been moved and turned to, and as large", () => {
		const { doc } = movingDoc();
		const moved = withShapes(doc, (shape) => ({
			...shape,
			transform: { x: 70, y: -20, rotation: 90, scaleX: 0.5, scaleY: 0.5 },
		}));
		const [pattern] = standingPatternsOf(moved);
		const made = makePattern(pattern.group.pattern as TPattern);
		const shown = withStandIns(moved, [{ of: pattern, box: boxOf(made) }]);
		const onPage = (one: TDoc) =>
			boundsOf(
				sceneOf(one, 0)
					.shapes.filter(({ shape }) => shape.name !== "Under")
					.flatMap(({ shape, matrix }) =>
						shape.points.map((point) => applyMatrix(matrix, [point.x, point.y])),
					),
			);
		const [is, was] = [onPage(shown), onPage(moved)];

		for (const side of ["minX", "minY", "maxX", "maxY"] as const) {
			expect(is[side]).toBeCloseTo(was[side], 3);
		}
	});

	it("isn't there for a pattern whose shapes have something of their own", () => {
		const { doc, groupId } = movingDoc();
		const [, shape] = doc.shapes;
		const count = (one: TDoc) => standingPatternsOf(one).length;
		expect(count(doc)).toBe(1);
		const spin = { id: "s", shapeId: shape.id, property: "transform.rotation", keys: [] };
		const { animation } = doc;
		expect(
			count({ ...doc, animation: { ...animation, tracks: [...animation.tracks, spin] } }),
		).toBe(0);
		expect(count(withShapes(doc, (one) => ({ ...one, isHidden: true })))).toBe(0);
		const riding = { ...doc.shapes[0], follow: { lineId: shape.id } } as TShape;
		expect(count({ ...doc, shapes: [riding, ...doc.shapes.slice(1)] })).toBe(0);
		// A spin turns the whole group as one; a wiggle that moves each point can't be drawn on it.
		const withEffect = (kind: "spin" | "wiggle"): TDoc => ({
			...doc,
			groups: doc.groups.map((group) =>
				group.id === groupId ? { ...group, effects: [newEffect(kind)] } : group,
			),
		});
		expect(count(withEffect("spin"))).toBe(1);
		expect(count(withEffect("wiggle"))).toBe(0);
	});

	it("isn't there where a finish blends with the page round what the pattern draws", () => {
		const finishes = [newFinish([], "grain")];
		const count = (...of: Parameters<typeof movingDoc>) =>
			standingPatternsOf(movingDoc(...of).doc).length;
		expect(count("squares", { finishes })).toBe(1);
		expect(count("squares", { finishes, margin: 30 })).toBe(1);
		expect(count("dots")).toBe(1);
		expect(count("dots", { finishes })).toBe(0);
		expect(count("squares", { finishes, colors: ["#10203080", "#a0b0c080"] })).toBe(0);
	});

	it("isn't there where a finish glows by what a mask lets show of the pattern", () => {
		const count = (kind: "glow" | "grain", isClipped: boolean) => {
			const { doc, groupId } = movingDoc("squares", { finishes: [newFinish([], kind)] });
			const outer = makeGroup("Outer", { isClipped });
			const [under, ...rest] = doc.shapes;

			return standingPatternsOf({
				...doc,
				shapes: [{ ...under, groupId: outer.id }, ...rest],
				groups: [
					outer,
					...doc.groups.map((group) =>
						group.id === groupId ? { ...group, parentId: outer.id } : group,
					),
				],
			}).length;
		};
		expect(count("glow", false)).toBe(1);
		expect(count("glow", true)).toBe(0);
		expect(count("grain", true)).toBe(1);
	});

	it("is there for a kind that hides some of its shapes itself", () => {
		const { doc } = movingDoc("isometricCity");
		expect(doc.shapes.some((shape) => shape.isHidden)).toBe(true);
		expect(standingPatternsOf(doc)).toHaveLength(1);
	});
});
