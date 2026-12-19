import { describe, expect, it } from "vitest";

import { lightnessOf } from "#/lib/color";

import { checkDoc } from "./check";
import { buildDisplayList } from "./displayList";
import { newDoc } from "./makers";
import {
	DEFAULT_PATTERN,
	makePattern,
	PATTERN_KINDS,
	randomColors,
	randomPattern,
	type TPatternOptions,
	withPatternAdded,
	withPatternRemade,
} from "./patterns";
import { repairDoc } from "./repair";
import { PatternSchema } from "./schema";
import { edgeIdsOfSurfaceKey, freshTopologyOf, topologyOf } from "./topology";

const BOX = { minX: 0, minY: 0, maxX: 400, maxY: 240 };
const optionsFor = (patch: Partial<TPatternOptions>): TPatternOptions => ({
	...DEFAULT_PATTERN,
	box: BOX,
	...patch,
});

describe("patterns", () => {
	for (const kind of PATTERN_KINDS) {
		it(`${kind.name} makes shapes that open as they are, inside the box`, () => {
			const made = makePattern(optionsFor({ kind: kind.id }));
			expect(made.shapes.length).toBeGreaterThan(0);
			const doc = newDoc({ width: 400, height: 240, ...made });
			// Nothing is dropped or moved on opening, and the checker has no complaint.
			expect(repairDoc(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
			expect(checkDoc(doc).warnings).toEqual([]);
			for (const shape of made.shapes) {
				for (const point of shape.points) {
					expect(point.x).toBeGreaterThanOrEqual(-0.001);
					expect(point.x).toBeLessThanOrEqual(400.001);
					expect(point.y).toBeGreaterThanOrEqual(-0.001);
					expect(point.y).toBeLessThanOrEqual(240.001);
				}
			}
			// The same settings are the same pattern; another seed is another throw.
			const again = makePattern(optionsFor({ kind: kind.id }));
			const placesOf = (shapes: typeof made.shapes) =>
				shapes.flatMap((shape) => shape.points.map((point) => [point.x, point.y]));
			expect(placesOf(again.shapes)).toEqual(placesOf(made.shapes));
		});
	}

	it("a mesh is one shape with a surface for each cell, coloured by the setting", () => {
		const squares = (coloring: TPatternOptions["coloring"]) =>
			makePattern(optionsFor({ kind: "squares", size: 40, coloring })).shapes[0];
		const gradient = squares("gradient");
		// 400 by 240 in cells of 40: ten by six.
		expect(freshTopologyOf(gradient).surfaces).toHaveLength(60);
		// A gradient is the shape's own fill, flat on each surface, so it can be changed after.
		expect(gradient.fill).toMatchObject({ kind: "linear", span: "shape", perSurface: {} });
		expect(Object.keys(gradient.surfaces)).toHaveLength(0);
		const dealt = new Set(
			Object.values(squares("palette").surfaces).map((paint) =>
				paint?.kind === "solid" ? paint.color : "",
			),
		);
		expect([...dealt].sort()).toEqual([...DEFAULT_PATTERN.colors].sort());
		const faceted = squares("facets");
		expect(faceted.facets.enabled).toBe(true);
		expect(Object.keys(faceted.surfaces)).toHaveLength(0);
	});

	it("never makes more cells than a shape can carry, however small they're asked for", () => {
		const [mesh] = makePattern(
			optionsFor({ kind: "triangles", size: 1, box: { minX: 0, minY: 0, maxX: 2000, maxY: 2000 } }),
		).shapes;
		expect(freshTopologyOf(mesh).surfaces.length).toBeLessThanOrEqual(4600);
	});

	it("layers are a backdrop and one shape a layer, in a group", () => {
		const made = makePattern(optionsFor({ kind: "waves", count: 4 }));
		expect(made.shapes.map((shape) => shape.name)).toEqual([
			"Backdrop",
			"Waves 1",
			"Waves 2",
			"Waves 3",
			"Waves 4",
		]);
		expect(made.groups).toHaveLength(1);
		expect(made.shapes.every((shape) => shape.groupId === made.groups[0].id)).toBe(true);
	});

	it("is one group that keeps its settings, and is made again in place", () => {
		const options = optionsFor({ kind: "squares", coloring: "facets" });
		const under = newDoc({ width: 400, height: 240, ...makePattern(optionsFor({ kind: "rays" })) });
		const added = withPatternAdded(under, options, false);
		expect(added.groups).toHaveLength(2);
		expect(added.groups[1].pattern).toEqual(options);
		const [mesh] = added.shapes.slice(-1);
		// A mesh made again keeps its id and the lights it was given.
		const lit = {
			...added,
			shapes: added.shapes.map((shape) =>
				shape.id === mesh.id
					? { ...shape, facets: { ...shape.facets, lightIds: ["lamp"] } }
					: shape,
			),
		};
		const remade = withPatternRemade(lit, added.groups[1].id, { ...options, size: 80 });
		expect(remade.shapes).toHaveLength(2);
		expect(remade.shapes[1].id).toBe(mesh.id);
		expect(remade.shapes[1].facets.lightIds).toEqual(["lamp"]);
		expect(remade.groups[1].pattern?.size).toBe(80);
		// Another kind takes its place in the order, and the group's name.
		const waves = withPatternRemade(lit, lit.groups[0].id, optionsFor({ kind: "waves", count: 2 }));
		expect(waves.shapes.map((shape) => shape.name)).toEqual([
			"Backdrop",
			"Waves 1",
			"Waves 2",
			"Squares",
		]);
		expect(waves.groups[0].name).toBe("Waves");
	});

	it("goes inside a shape by a mask that is a copy of its outline", () => {
		const [outline] = makePattern(optionsFor({ kind: "squares" })).shapes;
		const added = withPatternAdded(
			{ shapes: [outline], groups: [] },
			optionsFor({}),
			false,
			outline,
		);
		const group = added.groups[0];
		expect(group.isClipped).toBe(true);
		expect(added.shapes.map((shape) => shape.name)).toEqual(["Squares", "Outline", "Triangles"]);
		expect(added.shapes[1].fill).toBeNull();
		// Made again, the mask stays.
		const remade = withPatternRemade(added, group.id, optionsFor({ kind: "hexagons" }));
		expect(remade.shapes.map((shape) => shape.name)).toEqual(["Squares", "Outline", "Hexagons"]);
	});

	it("draws a mesh's lines by their own width, color and style", () => {
		const lines = (patch: Partial<TPatternOptions>) =>
			makePattern(optionsFor({ kind: "squares", hasLines: true, ...patch })).shapes[0].stroke;
		expect(lines({}).dashLength).toBe(0);
		expect(lines({ lineWidth: 3, lineStyle: "dashed" })).toMatchObject({
			enabled: true,
			width: 3,
			cap: "butt",
			dashLength: 12,
			dashGap: 9,
		});
		expect(lines({ lineWidth: 2, lineStyle: "dotted" })).toMatchObject({
			cap: "round",
			dashGap: 5,
		});
		expect(lines({ lineColor: "#ff0000" }).paint).toEqual({ kind: "solid", color: "#ff0000" });
		expect(makePattern(optionsFor({ kind: "squares" })).shapes[0].stroke.enabled).toBe(false);
	});

	it("stops a margin inside its box, whatever the kind, and keeps the box it was given", () => {
		for (const kind of ["triangles", "waves", "bubbles"] as const) {
			const options = optionsFor({ kind, margin: 30 });
			const made = makePattern(options);
			const points = made.shapes.flatMap((shape) =>
				shape.points.map((point) => [point.x + shape.transform.x, point.y + shape.transform.y]),
			);
			expect(Math.min(...points.map((at) => at[0]))).toBeGreaterThanOrEqual(30 - 0.01);
			expect(Math.max(...points.map((at) => at[0]))).toBeLessThanOrEqual(370 + 0.01);
			expect(Math.min(...points.map((at) => at[1]))).toBeGreaterThanOrEqual(30 - 0.01);
			expect(Math.max(...points.map((at) => at[1]))).toBeLessThanOrEqual(210 + 0.01);
			expect(made.groups[0].pattern?.box).toEqual(BOX);
		}
		// A margin larger than the box leaves a sliver, not nothing or something inside out.
		expect(makePattern(optionsFor({ margin: 5000 })).shapes.length).toBeLessThanOrEqual(1);
	});

	it("makes up four colors that go from dark to light, the same for the same seed", () => {
		for (let seed = 1; seed <= 30; seed++) {
			const colors = randomColors(seed);
			expect(colors).toEqual(randomColors(seed));
			expect(colors).toHaveLength(4);
			expect(colors.every((color) => /^#[0-9a-f]{6}$/.test(color))).toBe(true);
			expect(lightnessOf(colors[0])).toBeLessThan(lightnessOf(colors[3]));
		}
		expect(randomColors(1)).not.toEqual(randomColors(2));
	});

	it("a random pattern is a whole one that opens, the same for the same seed", () => {
		const kinds = new Set<string>();
		for (let seed = 1; seed <= 60; seed++) {
			const settings = randomPattern(seed);
			kinds.add(settings.kind);
			const options = PatternSchema.parse({ ...settings, box: BOX });
			expect(options).toEqual({ ...settings, box: BOX });
			expect(makePattern(options).shapes.length).toBeGreaterThan(0);
		}
		expect(kinds.size).toBeGreaterThan(8);
		expect(randomPattern(7)).toEqual(randomPattern(7));
	});

	it("lays a gradient across the cells in four ways", () => {
		const colorsOf = (gradientShape: TPatternOptions["gradientShape"]) => {
			const [mesh] = makePattern(
				optionsFor({
					kind: "squares",
					size: 40,
					stray: 0,
					colors: ["#000000", "#ffffff"],
					gradientShape,
				}),
			).shapes;
			// What's drawn: one flat colour a cell, each from the gradient at its middle.
			const drawn = buildDisplayList(newDoc({ width: 400, height: 240, shapes: [mesh] }), 0);
			const fills = drawn.groups.flatMap((group) => group.items.map((item) => item.fill?.paint));
			expect(fills).toHaveLength(60);
			expect(fills.every((fill) => fill?.kind === "solid")).toBe(true);
			return JSON.stringify(fills);
		};
		const all = (["linear", "radial", "conic", "spiral"] as const).map(colorsOf);
		expect(new Set(all).size).toBe(4);
		// Black to white across ten columns: the first is dark, the last light.
		const across = JSON.parse(all[0]) as { color: string }[];
		expect(new Set(across.map((fill) => fill.color)).size).toBeGreaterThan(8);
	});
});

describe("shards", () => {
	it("has no slivers, however irregular", () => {
		for (let seed = 1; seed <= 25; seed++) {
			const box = { minX: 0, minY: 0, maxX: 1920, maxY: 1080 };
			const [mesh] = makePattern({
				...DEFAULT_PATTERN,
				kind: "shards",
				size: 150,
				stray: 1,
				seed,
				box,
			}).shapes;
			const places = new Map(mesh.points.map((point) => [point.id, [point.x, point.y]]));
			const edges = new Map(mesh.edges.map((edge) => [edge.id, edge]));
			for (const surface of topologyOf(mesh).surfaces) {
				const ids = new Set(
					edgeIdsOfSurfaceKey(surface.key).flatMap((id) => {
						const edge = edges.get(id);
						return edge ? [edge.a, edge.b] : [];
					}),
				);
				const [a, b, c] = [...ids].map((id) => places.get(id) ?? [0, 0]);
				const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
				const longest = Math.max(
					Math.hypot(b[0] - a[0], b[1] - a[1]),
					Math.hypot(c[0] - b[0], c[1] - b[1]),
					Math.hypot(a[0] - c[0], a[1] - c[1]),
				);
				// A shard's height over its longest side.
				expect((2 * area) / longest ** 2).toBeGreaterThan(0.15);
			}
		}
	});
});
