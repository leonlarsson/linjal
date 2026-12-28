import { describe, expect, it } from "vitest";

import { linkedWith, syncLinked } from "./links";
import { newDoc, rectShape } from "./makers";

const docOf = () => {
	const a = { ...rectShape(0, 0, 10, 10), id: "a", name: "A", linkId: "L" };
	const b = { ...structuredClone(a), id: "b", name: "B", transform: { ...a.transform, x: 50 } };
	const c = { ...rectShape(0, 0, 5, 5), id: "c", name: "C" };

	return newDoc({ shapes: [a, b, c] });
};

describe("linked copies", () => {
	it("gives a change of one to the others, each keeping what's its own", () => {
		const before = docOf();
		const changed = {
			...before.shapes[1],
			fill: { kind: "solid" as const, color: "#ff0000" },
			points: before.shapes[1].points.map((point) => ({ ...point, x: point.x * 2 })),
		};
		const next = syncLinked(before, {
			...before,
			shapes: [before.shapes[0], changed, before.shapes[2]],
		});
		expect(next.shapes[0].fill).toEqual({ kind: "solid", color: "#ff0000" });
		expect(next.shapes[0].points).toBe(changed.points);
		expect(next.shapes[0].name).toBe("A");
		expect(next.shapes[0].transform.x).toBe(0);
		expect(next.shapes[1].transform.x).toBe(50);
		// What isn't linked is left alone.
		expect(next.shapes[2]).toBe(before.shapes[2]);
	});

	it("leaves the others alone when only a copy's own part changes", () => {
		const before = docOf();
		const moved = {
			...before.shapes[1],
			name: "Moved",
			transform: { ...before.shapes[1].transform, y: 9 },
		};
		const changed = { ...before, shapes: [before.shapes[0], moved, before.shapes[2]] };
		expect(syncLinked(before, changed)).toBe(changed);
	});

	it("lists the shapes linked together", () => {
		const doc = docOf();
		expect(linkedWith(doc, doc.shapes[0]).map((shape) => shape.id)).toEqual(["a", "b"]);
		expect(linkedWith(doc, doc.shapes[2]).map((shape) => shape.id)).toEqual(["c"]);
	});
});
