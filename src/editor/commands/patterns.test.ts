import { describe, expect, it } from "vitest";

import { membersOf } from "#/doc/groups";
import { newDoc, polylineShape, rectShape } from "#/doc/makers";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import type { TPattern } from "#/doc/patterns/patternSchema";
import { withPatternAdded } from "#/doc/patterns/remake";

import { patternCommandName, patternOfSelection, whyNoPatternInside } from "./patterns";

/** A line, and a pattern over it. */
const withPattern = (settings: Partial<TPattern>) => {
	const line = polylineShape(
		[
			[0, 0],
			[10, 10],
		],
		false,
	);
	const box = { minX: 0, minY: 0, maxX: 300, maxY: 200 };
	const doc = withPatternAdded(
		{ shapes: [line], groups: newDoc().groups },
		{ ...DEFAULT_PATTERN, ...settings, box },
		false,
	);
	const pattern = doc.groups.find((group) => group.pattern);

	if (!pattern) {
		throw new Error("no pattern was made");
	}

	return { doc, line, pattern };
};

describe("whether a pattern can go inside what's selected", () => {
	it("takes one closed shape, and says why not otherwise", () => {
		const closed = rectShape(0, 0, 50, 50);
		const open = polylineShape(
			[
				[0, 0],
				[50, 0],
				[50, 50],
			],
			false,
		);
		const shapes = [closed, open];
		expect(whyNoPatternInside(shapes, [closed.id])).toBeNull();
		expect(whyNoPatternInside(shapes, [open.id])).toMatch(/closed/);
		expect(whyNoPatternInside(shapes, [])).toMatch(/only one/);
		expect(whyNoPatternInside(shapes, [closed.id, open.id])).toMatch(/only one/);
	});
});

describe("which pattern is selected", () => {
	it("is the one all of what's selected is in, whole or in part", () => {
		const { doc, line, pattern } = withPattern({ kind: "bubbles" });
		const ids = membersOf(doc, pattern.id).map((shape) => shape.id);
		expect(patternOfSelection(doc, ids)).toBe(pattern.id);
		expect(patternOfSelection(doc, ids.slice(0, 1))).toBe(pattern.id);
		expect(patternCommandName(doc, ids)).toBe("Change pattern…");
		expect(patternOfSelection(doc, [])).toBeNull();
		expect(patternOfSelection(doc, [line.id])).toBeNull();
		expect(patternOfSelection(doc, [line.id, ...ids])).toBeNull();
		expect(patternCommandName(doc, [line.id])).toBe("Generate pattern…");
	});

	it("is found through the groups a pattern keeps inside it", () => {
		const { doc, pattern } = withPattern({
			kind: "bubbles",
			margin: 20,
			clipsToMargin: true,
			marginPaint: { kind: "solid", color: "#ffffff" },
		});
		const members = membersOf(doc, pattern.id);
		expect(new Set(members.map((shape) => shape.groupId)).size).toBeGreaterThan(1);
		expect(
			patternOfSelection(
				doc,
				members.map((shape) => shape.id),
			),
		).toBe(pattern.id);
	});
});
