import { describe, expect, it } from "vitest";

import { GROUP_PROPERTIES, labelOfProperty, settingOfProperty } from "./animatable";
import { checkDoc } from "./check";
import { buildDisplayList, sceneOf } from "./displayList";
import { newDoc } from "./makers";
import { hasMovingPatterns, withPatternsAt } from "./patternMotion";
import { DEFAULT_PATTERN, withPatternAdded } from "./patterns";
import type { TDoc, TKeyValue, TPattern } from "./schema";

const BOX = { minX: 0, minY: 0, maxX: 400, maxY: 300 };

/** A document holding one pattern, and its group's id. */
const docWith = (patch: Partial<TPattern>) => {
	const options = { ...DEFAULT_PATTERN, box: BOX, kind: "squares", ...patch } as TPattern;
	const added = withPatternAdded(newDoc(), options, false);
	const doc = newDoc({ shapes: added.shapes, groups: added.groups });
	const groupId = added.groups.find((group) => group.pattern)?.id as string;
	return { doc, groupId };
};

const keyed = (doc: TDoc, groupId: string, property: string, values: TKeyValue[]): TDoc => ({
	...doc,
	animation: {
		...doc.animation,
		duration: 2,
		tracks: [
			{
				id: "t1",
				shapeId: groupId,
				property,
				keys: values.map((value, i) => ({
					id: `k${i}`,
					time: (i * 2) / Math.max(values.length - 1, 1),
					value,
					ease: "linear",
				})),
			},
		],
	},
});

describe("patterns that move", () => {
	it("keyframes a pattern's settings by their paths, colours by their place", () => {
		const { doc, groupId } = docWith({});
		const group = doc.groups.find((one) => one.id === groupId);
		expect(settingOfProperty(group, "pattern.size")).toMatchObject({ type: "number" });
		expect(settingOfProperty(group, "pattern.colors.1")).toEqual({ type: "color" });
		expect(settingOfProperty(group, "pattern.seed")).toBeUndefined();
		expect(GROUP_PROPERTIES).toContain("pattern.lineOpacity");
		expect(
			labelOfProperty("pattern.count", {
				...group,
				pattern: { ...group?.pattern, kind: "contours" },
			}),
		).toBe("Levels");
		expect(labelOfProperty("pattern.colors.1", group)).toBe("Color 2");
	});

	it("draws a still pattern from the shapes the document holds", () => {
		const { doc } = docWith({});
		expect(hasMovingPatterns(doc)).toBe(false);
		expect(withPatternsAt(doc, 1)).toBe(doc);
	});

	it("draws a moving pattern as its settings are at the time, and keeps its shapes' ids", () => {
		const { doc, groupId } = docWith({ size: 40 });
		const moving = keyed(doc, groupId, "pattern.size", [40, 80]);
		expect(hasMovingPatterns(moving)).toBe(true);
		const atStart = withPatternsAt(moving, 0);
		const atEnd = withPatternsAt(moving, 2);
		// At its first keyframe it's the pattern as stored; at the last, the larger one.
		expect(atStart.groups.find((one) => one.id === groupId)?.pattern?.size).toBe(40);
		expect(atEnd.groups.find((one) => one.id === groupId)?.pattern?.size).toBe(80);
		const larger = docWith({ size: 80 }).doc;
		const pointsOf = (one: TDoc) => one.shapes.reduce((sum, shape) => sum + shape.points.length, 0);
		expect(pointsOf(atEnd)).toBe(pointsOf(larger));
		expect(atEnd.shapes[0].id).toBe(doc.shapes[0].id);
		// Asked again for the same time, nothing is made again; the scene and the list agree.
		expect(withPatternsAt(moving, 2)).toBe(atEnd);
		expect(sceneOf(moving, 2).doc).toBe(atEnd);
		expect(buildDisplayList(moving, 2).groups.length).toBeGreaterThan(0);
	});

	it("blends a pattern's colours, and a document with them checks clean", () => {
		const { doc, groupId } = docWith({ colors: ["#000000", "#ff0000", "#0000ff"] });
		const moving = keyed(doc, groupId, "pattern.colors.1", ["#ff0000", "#00ff00"]);
		const middle = withPatternsAt(moving, 1).groups.find((one) => one.id === groupId);
		expect(middle?.pattern?.colors[1]).not.toBe("#ff0000");
		expect(middle?.pattern?.colors[1]).not.toBe("#00ff00");
		const report = checkDoc(moving);
		expect(report.errors ?? []).toEqual([]);
		expect(report.warnings.filter((warning) => /track/i.test(warning))).toEqual([]);
	});
});
