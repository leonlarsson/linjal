import { describe, expect, it } from "vitest";

import { makeEdge, makePoint, newShape, newShapeOf, polylineParts } from "./makers";
import { type TEdge, type TPoint } from "./schema/shape";

describe("a shape of points and edges made for it", () => {
	const { points, edges } = polylineParts(
		[
			[0, 0],
			[10, 0],
			[10, 10],
		],
		true,
	);
	const of = (part: { points?: unknown[]; edges?: unknown[] }) => ({
		id: "shape",
		name: "Cells",
		points: (part.points ?? points) as TPoint[],
		edges: (part.edges ?? edges) as TEdge[],
	});

	it("is the shape the schema reads, with those very points and edges", () => {
		const bent = [
			{ ...edges[0], handleA: [1, 2] as [number, number], color: "#ff7a00", width: 3 },
			{ ...edges[1], isHidden: true },
			edges[2],
		];
		const made = newShapeOf(of({ edges: bent }));
		expect(made).toEqual(newShape(of({ edges: bent })));
		expect(made.points).toBe(points);
		expect(made.edges).toBe(bent);
	});

	it("goes through the schema where that would change or refuse anything", () => {
		const [a, b] = points;
		const others = [
			// Short of settings the schema gives them.
			{ points: [{ id: a.id, x: 0, y: 0 }, b], edges: [] },
			{ edges: [{ id: "e", a: a.id, b: b.id }] },
			// More than the schema knows.
			{ points: [{ ...a, isExtra: true }, b], edges: [] },
			{ edges: [{ ...edges[0], isExtra: true }] },
			// A color as it isn't kept.
			{ edges: [{ ...edges[0], color: "#FF7A00" }] },
		];

		for (const other of others) {
			expect(newShapeOf(of(other)), JSON.stringify(other)).toEqual(newShape(of(other)));
		}

		const refused = [
			{ points: [{ ...a, x: Number.NaN }], edges: [] },
			{ points: [{ ...a, cornerRadius: -1 }], edges: [] },
			{ edges: [{ ...edges[0], color: "orange" }] },
			{ edges: [{ ...edges[0], width: -4 }] },
			{ edges: [{ ...edges[0], handleB: [1] }] },
		];

		for (const other of refused) {
			expect(() => newShape(of(other)), JSON.stringify(other)).toThrow();
			expect(() => newShapeOf(of(other)), JSON.stringify(other)).toThrow();
		}
	});

	it("takes what the makers make as it is", () => {
		const spots = [makePoint([1, 2]), makePoint([3, 4], true)];
		const line = [makeEdge(spots[0].id, spots[1].id, [1, 1], null)];
		expect(newShapeOf({ points: spots, edges: line }).edges).toBe(line);
	});
});
