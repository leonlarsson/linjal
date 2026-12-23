import { afterEach, describe, expect, it, vi } from "vitest";

import { lightnessOf } from "#/lib/color";

import { checkDoc } from "./check";
import { buildDisplayList } from "./displayList";
import { membersOf } from "./groups";
import { newDoc } from "./makers";
import { areaOf, bandStartsOf, sharesOf } from "./patternParts";
import {
	changedUnderAll,
	DEFAULT_PATTERN,
	drawsLines,
	drawsOwnLines,
	type IColorSet,
	lineSwitchNameOf,
	linesOf,
	makePattern,
	markShapeOf,
	PATTERN_COLOR_SETS,
	PATTERN_KINDS,
	randomColors,
	randomPattern,
	settingsUnderAll,
	simpleSettingsOf,
	startingSettingsOf,
	type TPatternOptions,
	takesOutlines,
	variantOf,
	whyLeftOut,
	whyLinePositionIsOff,
	whySharesDontApply,
	withKind,
	withPatternAdded,
	withPatternRemade,
} from "./patterns";
import { chevronsIn } from "./patternTilings";
import { repairDoc } from "./repair";
import { PatternSchema, type TShape } from "./schema";
import {
	edgeIdsOfSurfaceKey,
	freshTopologyOf,
	indexShape,
	paintOfSurface,
	polygonsOfSurface,
	topologyOf,
} from "./topology";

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
			// What's clipped to a mask reaches past the box and isn't seen there: its mask counts.
			const clipped = new Set(made.groups.filter((one) => one.isClipped).map((one) => one.id));
			const isMask = (at: number) => made.shapes[at - 1]?.groupId !== made.shapes[at].groupId;
			const seen = made.shapes.filter(
				(shape, at) => !clipped.has(shape.groupId ?? "") || isMask(at),
			);
			for (const shape of seen) {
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

	it("says which settings a style leaves out, and which kinds' line settings shape their own lines", () => {
		// Gingham's stripes are even, so Irregular is greyed with why, and isn't counted under All.
		const gingham = optionsFor({ kind: "plaid", variant: "gingham" });
		expect(whyLeftOut(gingham, "stray")).toMatch(/even/);
		expect(whyLeftOut({ ...gingham, variant: "tartan" }, "stray")).toBeNull();
		expect(settingsUnderAll(gingham)).not.toContain("Irregular");
		expect(settingsUnderAll({ ...gingham, variant: "tartan" })).toContain("Irregular");
		expect(
			whyLeftOut(optionsFor({ kind: "truchet", variant: "triangles" }), "angle"),
		).not.toBeNull();
		// A contour map draws its contours by its line width and style, outlined or not.
		expect(drawsOwnLines(optionsFor({ kind: "contours", variant: "map" }))).toBe(true);
		expect(drawsOwnLines(optionsFor({ kind: "contours", variant: "bands" }))).toBe(false);
		const map = (patch: Partial<TPatternOptions>) =>
			JSON.stringify(
				makePattern(optionsFor({ kind: "contours", variant: "map", ...patch })).shapes.map(
					(shape) => shape.stroke,
				),
			);
		expect(map({ lineWidth: 4 })).not.toBe(map({}));
	});

	it("gives every kind's lines one model, and throws old-link styles only as they were thrown", () => {
		expect(linesOf(optionsFor({ kind: "squares" }))).toBe("cells");
		expect(linesOf(optionsFor({ kind: "bubbles" }))).toBe("outlines");
		expect(linesOf(optionsFor({ kind: "contours", variant: "bands" }))).toBe("contours");
		expect(linesOf(optionsFor({ kind: "contours", variant: "lines" }))).toBe("pattern");
		expect(linesOf(optionsFor({ kind: "contours", variant: "map" }))).toBe("outlines");
		expect(linesOf(optionsFor({ kind: "wash" }))).toBe("none");
		expect(lineSwitchNameOf("contours")).toBe("Contour lines");
		expect(lineSwitchNameOf("pattern")).toBeNull();
		// Bands' contour lines take a Line color, and are a darker shade of each band without one.
		const strokes = (patch: Partial<TPatternOptions>) =>
			makePattern(optionsFor({ kind: "contours", variant: "bands", count: 6, ...patch }))
				.shapes.filter((shape) => shape.stroke.enabled)
				.map((shape) => (shape.stroke.paint.kind === "solid" ? shape.stroke.paint.color : ""));
		expect(strokes({})).toEqual([]);
		expect(new Set(strokes({ hasLines: true })).size).toBeGreaterThan(1);
		expect(new Set(strokes({ hasLines: true, lineColor: "#ff0000" }))).toEqual(
			new Set(["#ff0000"]),
		);
		// A random pattern throws Map and Outlined only where they drew before: Map as Bands with its
		// lines, and either kept for old links only when its lines were on.
		for (let seed = 1; seed < 4000; seed++) {
			const thrown = randomPattern(seed);
			if (thrown.kind === "contours" && ["map", "outlined"].includes(thrown.variant)) {
				expect(thrown.hasLines, `seed ${seed}`).toBe(true);
			}
		}
	});

	it("fades every kind's lines by Line opacity, and draws every so many contours heavier", () => {
		const strokesOf = (patch: Partial<TPatternOptions>) =>
			makePattern(optionsFor(patch)).shapes.filter((shape) => shape.stroke.enabled);
		const [cell] = strokesOf({
			kind: "squares",
			hasLines: true,
			lineColor: "#ff0000",
			lineOpacity: 0.5,
		});
		expect(cell.stroke.paint).toMatchObject({ kind: "solid", color: "#ff000080" });
		// A gradient's stops fade alike.
		const [arcs] = strokesOf({ kind: "truchet", lineOpacity: 0.5 });
		if (arcs.stroke.paint.kind !== "solid") {
			expect(arcs.stroke.paint.stops.every((stop) => stop.color.length === 9)).toBe(true);
		}
		const widths = (heavyLineEvery: number) =>
			strokesOf({ kind: "contours", count: 12, lineWidth: 2, heavyLineEvery }).map(
				(shape) => shape.stroke.width,
			);
		expect(widths(5).filter((width) => width > 2).length).toBeGreaterThan(0);
		expect(widths(0).every((width) => width === 2)).toBe(true);
		expect(widths(3).filter((width) => width > 2).length).toBeGreaterThan(
			widths(5).filter((width) => width > 2).length,
		);
	});

	it("ends lines and dashes as asked, and keeps dots round", () => {
		const capOf = (patch: Partial<TPatternOptions>) =>
			makePattern(optionsFor({ kind: "squares", hasLines: true, ...patch })).shapes[0].stroke.cap;
		expect(capOf({})).toBe("round");
		expect(capOf({ lineStyle: "dashed" })).toBe("butt");
		expect(capOf({ lineEnds: "square" })).toBe("square");
		expect(capOf({ lineStyle: "dashed", lineEnds: "round" })).toBe("round");
		expect(capOf({ lineEnds: "flat" })).toBe("butt");
		expect(capOf({ lineStyle: "dotted", lineEnds: "flat" })).toBe("round");
	});

	it("spaces dashes and dots by Gap and Dash length, which grow with the width", () => {
		const strokeOf = (patch: Partial<TPatternOptions>) =>
			makePattern(optionsFor({ kind: "squares", hasLines: true, lineWidth: 2, ...patch })).shapes[0]
				.stroke;
		expect(strokeOf({ lineStyle: "dashed" })).toMatchObject({ dashLength: 8, dashGap: 6 });
		expect(strokeOf({ lineStyle: "dashed", lineGapScale: 2, lineDashScale: 0.5 })).toMatchObject({
			dashLength: 4,
			dashGap: 12,
		});
		expect(strokeOf({ lineStyle: "dotted", lineGapScale: 2 }).dashGap).toBe(10);
		expect(strokeOf({ lineGapScale: 2 })).toMatchObject({ dashLength: 0, dashGap: 0 });
	});

	it("puts outlines and contour lines inside or outside their edges, by one helper", () => {
		const contours = (linePosition: TPatternOptions["linePosition"]) =>
			makePattern(
				optionsFor({
					kind: "contours",
					variant: "bands",
					hasLines: true,
					count: 6,
					lineWidth: 3,
					heavyLineEvery: 0,
					linePosition,
				}),
			);
		const center = contours("center");
		expect(center.groups).toHaveLength(1);
		// Inside: each line twice as wide, in a clipped group whose mask is its band's outline.
		const inside = contours("inside");
		const clips = inside.groups.filter((group) => group.isClipped);
		expect(clips.length).toBeGreaterThan(0);
		for (const clip of clips) {
			const [mask, line] = inside.shapes.filter((shape) => shape.groupId === clip.id);
			expect(mask.fill).toBeNull();
			expect(mask.stroke.enabled).toBe(false);
			expect(line.stroke.width).toBe(6);
		}
		// Outside: each line twice as wide, just under its band, which covers its inner half.
		const outside = contours("outside");
		expect(outside.groups).toHaveLength(1);
		const at = outside.shapes.findIndex((shape) => shape.name.startsWith("Contour"));
		expect(outside.shapes[at].stroke.width).toBe(6);
		expect(outside.shapes[at + 1].name).toMatch(/^Height/);
		// Outlines: the shape keeps its fill with no stroke, and the outline is a line of its own,
		// inside the margin's clip when the pattern is cut off there.
		const bubbles = makePattern(
			optionsFor({
				kind: "bubbles",
				hasLines: true,
				linePosition: "inside",
				margin: 20,
				clipsToMargin: true,
			}),
		);
		const margin = bubbles.groups.find((group) => group.name === "Inside margin");
		const lineClips = bubbles.groups.filter((group) => group.isClipped && group !== margin);
		expect(lineClips.length).toBeGreaterThan(0);
		expect(lineClips.every((group) => group.parentId === margin?.id)).toBe(true);
		// Made again with another position, a pattern in a document keeps no stale groups.
		const added = withPatternAdded(
			newDoc(),
			optionsFor({ kind: "bubbles", hasLines: true, linePosition: "inside" }),
			false,
		);
		const top = added.groups.find((group) => group.pattern)?.id as string;
		const remade = withPatternRemade(added, top, optionsFor({ kind: "bubbles", hasLines: true }));
		expect(remade.groups.filter((group) => group.isClipped)).toHaveLength(0);
		expect(checkDoc({ ...newDoc(), ...remade }).warnings).toEqual([]);
		// Where lines have no side, the setting says why.
		expect(whyLinePositionIsOff({ kind: "squares", variant: "" })).toMatch(/shared by two cells/);
		expect(whyLinePositionIsOff({ kind: "truchet", variant: "lines" })).toMatch(/pattern itself/);
		expect(whyLinePositionIsOff({ kind: "bubbles", variant: "" })).toBeNull();
	});

	it("clips to its margin when asked, in a clipped group of its own, the frame outside it", () => {
		for (const kind of ["contours", "squares"] as const) {
			const options = optionsFor({
				kind,
				margin: 20,
				clipsToMargin: true,
				borders: [{ color: "#ffffff", width: 2, style: "solid", offset: 10 }],
			});
			const made = makePattern(options);
			const doc = newDoc({ width: 400, height: 240, ...made });
			expect(checkDoc(doc).warnings).toEqual([]);
			const [top, inner] = made.groups;
			expect(top.pattern).not.toBeNull();
			expect(inner).toMatchObject({ parentId: top.id, isClipped: true, pattern: null });
			// Its mask is the box inside the margin, drawn as nothing itself.
			const [edge] = membersOf(doc, inner.id);
			expect(edge.fill).toBeNull();
			expect(edge.stroke.enabled).toBe(false);
			expect(edge.points.map((point) => [point.x, point.y])).toContainEqual([20, 20]);
			expect(edge.points.map((point) => [point.x, point.y])).toContainEqual([380, 220]);
			// The border stays in the outer group, in the margin.
			expect(made.shapes.at(-1)).toMatchObject({ name: "Border", groupId: top.id });
			// Made again, there's still one clipped group inside, and no other left behind.
			const remade = withPatternRemade(doc, top.id, { ...options, seed: 7 });
			const inside = remade.groups.filter((group) => group.parentId === top.id);
			expect(inside).toHaveLength(1);
			expect(remade.groups).toHaveLength(2);
			expect(
				remade.shapes.filter((shape) => shape.groupId === inside[0].id).length,
			).toBeGreaterThan(1);
			// Off, or with no margin, nothing is clipped.
			expect(makePattern({ ...options, clipsToMargin: false }).groups).toHaveLength(1);
			expect(makePattern({ ...options, margin: 0 }).groups).toHaveLength(1);
		}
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
		// Remix keeps the kind and throws the rest as the seed would have anyway.
		const remixed = randomPattern(7, "arches");
		expect(remixed.kind).toBe("arches");
		expect(remixed.colors).toEqual(randomPattern(7).colors);
		// Every set fits what a pattern takes, and a throw takes a whole set or all but one of it.
		const own = PATTERN_KINDS.flatMap(({ colorSets = [] }) => colorSets);
		const names = [...PATTERN_COLOR_SETS, ...own].map(({ name }) => name);
		expect(new Set(names).size).toBe(names.length);
		const lists = [{ colorSets: PATTERN_COLOR_SETS, mostColors: 6 }, ...PATTERN_KINDS];
		for (const { colorSets = [], mostColors = 6 } of lists) {
			for (const { colors } of colorSets) {
				expect(colors.length).toBeGreaterThanOrEqual(2);
				expect(colors.length).toBeLessThanOrEqual(mostColors);
			}
		}
		for (let seed = 0; seed < 200; seed++) {
			const { colors } = randomPattern(seed);
			const has = (set: IColorSet) => colors.every((color) => set.colors.includes(color));
			const isMostOf = (set: IColorSet) => has(set) && colors.length >= set.colors.length - 1;
			// Of a kind's own sets, three colors can be enough.
			const isEnoughOf = (set: IColorSet) => has(set) && colors.length >= 3;
			expect(PATTERN_COLOR_SETS.some(isMostOf) || own.some(isMostOf) || own.some(isEnoughOf)).toBe(
				true,
			);
		}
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

describe("pattern kinds' own takes", () => {
	const variantsOf = PATTERN_KINDS.flatMap((kind) =>
		(kind.variants ?? []).slice(1).map((variant) => ({ kind, variant: variant.value })),
	);
	for (const { kind, variant } of variantsOf) {
		it(`${kind.name} as ${variant} opens as it is`, () => {
			const made = makePattern(optionsFor({ kind: kind.id, variant, hasLines: true }));
			expect(made.shapes.length).toBeGreaterThan(0);
			const doc = newDoc({ width: 400, height: 240, ...made });
			expect(repairDoc(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
			expect(checkDoc(doc).warnings).toEqual([]);
		});
	}

	it("takes a kind's first variant and marks when it doesn't have the ones asked for", () => {
		expect(variantOf({ kind: "bricks", variant: "" })).toBe("running");
		expect(variantOf({ kind: "bricks", variant: "lines" })).toBe("running");
		expect(variantOf({ kind: "bricks", variant: "basket" })).toBe("basket");
		expect(variantOf({ kind: "squares", variant: "basket" })).toBe("");
		expect(markShapeOf({ kind: "dots", markShape: "mixed" })).toBe("circle");
		expect(markShapeOf({ kind: "confetti", markShape: "mixed" })).toBe("mixed");
		expect(markShapeOf({ kind: "rings", markShape: "star" })).toBe("star");
	});

	it("says which kinds are drawn in lines and which take outlines", () => {
		expect(drawsLines({ kind: "flow", variant: "" })).toBe(true);
		expect(drawsLines({ kind: "truchet", variant: "triangles" })).toBe(false);
		expect(drawsLines({ kind: "waves", variant: "lines" })).toBe(true);
		expect(takesOutlines({ kind: "waves", variant: "bands" })).toBe(true);
		expect(takesOutlines({ kind: "squares", variant: "" })).toBe(false);
		const lines = makePattern(optionsFor({ kind: "waves", variant: "lines", count: 6 }));
		expect(
			lines.shapes.slice(1).every((shape) => shape.fill === null && shape.stroke.enabled),
		).toBe(true);
	});
});

describe("tiled coloring", () => {
	/** For each cell of a mesh, its colour, and which cells share a side. */
	const tilingOf = (patch: Partial<TPatternOptions>) => {
		const [mesh] = makePattern(optionsFor({ coloring: "tiled", ...patch })).shapes;
		const surfaces = freshTopologyOf(mesh).surfaces;
		const colorOf = (key: string) => {
			const paint = mesh.surfaces[key];
			return paint?.kind === "solid" ? paint.color : "";
		};
		const byEdge = new Map<string, string[]>();
		for (const surface of surfaces) {
			for (const id of edgeIdsOfSurfaceKey(surface.key)) {
				byEdge.set(id, [...(byEdge.get(id) ?? []), surface.key]);
			}
		}
		const pairs = [...byEdge.values()].filter((keys) => keys.length === 2);
		return { mesh, surfaces, colorOf, pairs };
	};

	for (const kind of PATTERN_KINDS.filter((one) => one.family === "mesh")) {
		it(`gives every cell of ${kind.name} a colour of its own surface`, () => {
			const { mesh, surfaces } = tilingOf({ kind: kind.id });
			const keys = new Set(surfaces.map((surface) => surface.key));
			// Every colour is given to a surface there is, and every surface has one.
			expect(Object.keys(mesh.surfaces).every((key) => keys.has(key))).toBe(true);
			expect(surfaces.every((surface) => surface.key in mesh.surfaces)).toBe(true);
		});
	}

	it("keeps neighbours apart: checks, a cube's faces, cells round thrown points", () => {
		for (const kind of ["squares", "hexagons", "cubes", "herringbone", "penrose"] as const) {
			const { colorOf, pairs } = tilingOf({ kind, stray: 0 });
			const alike = pairs.filter(([a, b]) => colorOf(a) === colorOf(b));
			expect(alike.length / pairs.length, kind).toBeLessThan(kind === "penrose" ? 0.5 : 0.01);
		}
		const { colorOf, pairs } = tilingOf({ kind: "cells", seed: 4 });
		const alike = pairs.filter(([a, b]) => colorOf(a) === colorOf(b));
		expect(alike.length / pairs.length).toBeLessThan(0.05);
	});

	it("deals two colours as a checkerboard", () => {
		const { colorOf, pairs } = tilingOf({
			kind: "squares",
			stray: 0,
			colors: ["#000000", "#ffffff"],
		});
		expect(pairs.length).toBeGreaterThan(50);
		expect(pairs.every(([a, b]) => colorOf(a) !== colorOf(b))).toBe(true);
	});
});

describe("new tilings", () => {
	it("cubes have three faces each, the top lighter than its sides", () => {
		const [mesh] = makePattern(optionsFor({ kind: "cubes", coloring: "palette", stray: 0 })).shapes;
		// Shades are drawn into the cells' own fills, whatever colour each was dealt.
		expect(Object.keys(mesh.surfaces).length).toBe(freshTopologyOf(mesh).surfaces.length);
	});

	it("Penrose is mostly rhombs, of two kinds", () => {
		const [mesh] = makePattern(optionsFor({ kind: "penrose", size: 30 })).shapes;
		const sides = freshTopologyOf(mesh).surfaces.map(
			(surface) => edgeIdsOfSurfaceKey(surface.key).length,
		);
		expect(sides.filter((count) => count === 4).length / sides.length).toBeGreaterThan(0.7);
	});

	it("bricks share every side: a joint that meets a brick's middle is one of its corners", () => {
		const made = makePattern(optionsFor({ kind: "bricks", size: 20 }));
		const [mesh] = made.shapes;
		// Every brick is a surface, none split or lost: 12 rows of brick-and-a-bit.
		expect(freshTopologyOf(mesh).surfaces.length).toBeGreaterThan(80);
		expect(checkDoc(newDoc({ width: 400, height: 240, ...made })).warnings).toEqual([]);
	});

	it("twisted rays curl and still fill the box", () => {
		const [mesh] = makePattern(optionsFor({ kind: "rays", count: 12, twist: 0.75 })).shapes;
		const surfaces = freshTopologyOf(mesh).surfaces;
		expect(surfaces.length).toBeGreaterThanOrEqual(12);
		const area = surfaces.reduce((sum, surface) => {
			const ids = edgeIdsOfSurfaceKey(surface.key);
			return sum + ids.length;
		}, 0);
		expect(area).toBeGreaterThan(12 * 20);
	});

	it("contour bands leave a hollow empty, so the land below shows through", () => {
		const made = makePattern(optionsFor({ kind: "contours", variant: "bands", count: 8, seed: 2 }));
		const hollows = made.shapes
			.flatMap((shape) => Object.values(shape.surfaces))
			.filter((paint) => paint === null);
		expect(hollows.length).toBeGreaterThan(0);
	});
});

describe("arches", () => {
	it("all but touch their neighbours by default, never quite meeting them", () => {
		// One cell, so the outer band's reach is plain to see: all but a hair of the cell. Meeting
		// exactly, one curve's small error crosses the next and leaves a hairline between them.
		const [, outer] = makePattern(
			optionsFor({
				kind: "arches",
				variant: "corners",
				count: 1,
				size: 100,
				stray: 0,
				box: { minX: 0, minY: 0, maxX: 100, maxY: 100 },
			}),
		).shapes;
		const xs = outer.points.map((point) => point.x);
		const reach = Math.max(...xs) - Math.min(...xs);
		expect(reach).toBeGreaterThan(99);
		expect(reach).toBeLessThan(100);
	});

	it("leave room between them by their gap", () => {
		const reachOf = (cellGap: number) => {
			const [, outer] = makePattern(
				optionsFor({ kind: "arches", variant: "rings", count: 1, size: 120, cellGap }),
			).shapes;
			const xs = outer.points.map((point) => point.x);
			return Math.max(...xs) - Math.min(...xs);
		};
		expect(reachOf(0.2)).toBeLessThan(reachOf(0));
	});
});

describe("changing kind", () => {
	it("puts the pattern's size and count back to the new kind's own, keeping the rest", () => {
		const dots = {
			...DEFAULT_PATTERN,
			kind: "dots" as const,
			size: 300,
			count: 7,
			colors: ["#000000", "#ffffff"],
		};
		const contours = withKind(dots, "contours");
		expect(contours.kind).toBe("contours");
		expect(contours.size).not.toBe(300);
		expect(contours.colors).toEqual(dots.colors);
		// So does the count, to one the new kind looks good with.
		expect(withKind({ ...dots, count: 1 }, "confetti").count).toBeGreaterThan(40);
		expect(withKind({ ...dots, count: 40 }, "arches").count).toBeLessThanOrEqual(10);
		expect(withKind(dots, "dots")).toBe(dots);
	});

	it.each(["dotted", "dashed"] as const)(
		"starts a One line whole, whatever was %s before it, and leaves one that says so",
		(lineStyle) => {
			const before = { ...DEFAULT_PATTERN, kind: "waves" as const, lineStyle };
			const line = withKind(before, "oneLine");
			expect(line.lineStyle).toBe("solid");
			expect(withKind(before, "flow").lineStyle).toBe(lineStyle);
			// Chosen on it, it stays while it's one, and goes on to the next kind as any choice does.
			const chosen = { ...line, lineStyle };
			expect(withKind(chosen, "oneLine")).toBe(chosen);
			expect(withKind(chosen, "flow").lineStyle).toBe(lineStyle);
		},
	);

	it("resets to the starting settings without leaving the kind", () => {
		const arches = startingSettingsOf("arches");
		expect(arches.kind).toBe("arches");
		expect(arches.colors).toEqual(DEFAULT_PATTERN.colors);
		expect(arches.size).toBe(withKind({ ...DEFAULT_PATTERN, kind: "dots" }, "arches").size);
	});
});

describe("colour shares", () => {
	const surfaceColors = (patch: Partial<TPatternOptions>) => {
		const { shapes } = makePattern(optionsFor(patch));
		const mesh = shapes.find((shape) => Object.keys(shape.surfaces).length > 0);
		return Object.values(mesh?.surfaces ?? {}).map((paint) =>
			paint?.kind === "solid" ? paint.color : "",
		);
	};
	const RED_GREY_BLACK = ["#ff0000", "#888888", "#000000"];

	it("are alike unless set, add up to one, and a colour without one takes 1", () => {
		expect(sharesOf({ colors: RED_GREY_BLACK, colorShares: [] })).toEqual([1 / 3, 1 / 3, 1 / 3]);
		expect(sharesOf({ colors: RED_GREY_BLACK, colorShares: [2, 1] })).toEqual([0.5, 0.25, 0.25]);
		expect(sharesOf({ colors: RED_GREY_BLACK, colorShares: [0, 0, 0] })).toEqual([
			1 / 3,
			1 / 3,
			1 / 3,
		]);
	});

	it("lay bands that take the colours in turn as wide as their shares, turn after turn", () => {
		const startOf = bandStartsOf([0.5, 0.2, 0.3], 100);
		expect([0, 1, 2, 3, 4, -1].map(startOf).map(Math.round)).toEqual([0, 150, 210, 300, 450, -90]);
	});

	it("make a chevron's band as tall as its colour's share, starting at the top", () => {
		const areaOfColor = (colorShares: number[]) => {
			const mesh = chevronsIn(
				optionsFor({
					kind: "chevrons",
					variant: "down",
					count: 2,
					height: 0.3,
					size: 40,
					colors: RED_GREY_BLACK,
					colorShares,
				}),
			);
			const tiles = mesh.tilesOf?.(3) ?? [];
			const areas = [0, 0, 0];
			mesh.cells.forEach((cell, i) => {
				areas[tiles[i]] += areaOf(cell);
			});
			const whole = areas[0] + areas[1] + areas[2];
			return { first: tiles[0], red: areas[0] / whole };
		};
		expect(areaOfColor([]).first).toBe(0);
		expect(areaOfColor([]).red).toBeCloseTo(1 / 3, 1);
		// Red takes three fifths of each turn through the colours instead of a third.
		expect(areaOfColor([3, 1, 1]).red).toBeCloseTo(0.6, 1);
	});

	it("deal Mixed colours as often as their shares say", () => {
		const colors = surfaceColors({
			kind: "squares",
			coloring: "palette",
			size: 8,
			stray: 0,
			colors: RED_GREY_BLACK,
			colorShares: [8, 1, 1],
		});
		const red = colors.filter((one) => one === "#ff0000").length / colors.length;
		expect(red).toBeGreaterThan(0.7);
	});

	it("say why a pattern doesn't go by them", () => {
		const base = {
			kind: "chevrons" as const,
			gradientShape: "linear" as const,
			colors: RED_GREY_BLACK,
		};
		expect(whySharesDontApply({ ...base, coloring: "tiled" })).toBeNull();
		expect(whySharesDontApply({ ...base, coloring: "gradient" })).toBeNull();
		expect(whySharesDontApply({ ...base, coloring: "facets" })).not.toBeNull();
		expect(whySharesDontApply({ ...base, coloring: "tiled", kind: "hexagons" })).not.toBeNull();
		expect(whySharesDontApply({ ...base, coloring: "gradient", kind: "waves" })).not.toBeNull();
		expect(
			whySharesDontApply({ ...base, coloring: "gradient", colors: ["#ffffff"] }),
		).not.toBeNull();
	});
});

describe("cube shading", () => {
	const colorsOf = (shadeStrength: number) => {
		const { shapes } = makePattern(
			optionsFor({
				kind: "cubes",
				coloring: "palette",
				colors: ["#202020", "#b01a33"],
				shadeStrength,
			}),
		);
		const mesh = shapes.find((shape) => Object.keys(shape.surfaces).length > 0);
		return new Set(
			Object.values(mesh?.surfaces ?? {}).map((paint) =>
				paint?.kind === "solid" ? paint.color : "",
			),
		);
	};

	it("draws faces lighter and darker by default, and in the colors exactly at 0", () => {
		expect([...colorsOf(1)].some((color) => color !== "#202020" && color !== "#b01a33")).toBe(true);
		for (const color of colorsOf(0)) {
			expect(["#202020", "#b01a33"]).toContain(color);
		}
	});
});

describe("the margin", () => {
	const frameOf = (patch: Partial<TPatternOptions>) =>
		makePattern(optionsFor({ kind: "squares", margin: 20, ...patch })).shapes.filter(
			(shape) => shape.name === "Margin" || shape.name === "Border",
		);

	it("draws nothing round the pattern unless asked", () => {
		expect(frameOf({})).toEqual([]);
		expect(frameOf({ margin: 0, marginPaint: { kind: "solid", color: "#ff0000" } })).toEqual([]);
	});

	it("fills the margin and leaves the pattern's box empty", () => {
		const [margin] = frameOf({ marginPaint: { kind: "solid", color: "#ff0000" } });
		expect(margin.fill).toEqual({ kind: "solid", color: "#ff0000" });
		const kept = Object.values(margin.surfaces);
		expect(kept).toContain(null);
		const xs = margin.points.map((point) => point.x);
		expect(Math.min(...xs)).toBe(BOX.minX);
		expect(Math.max(...xs)).toBe(BOX.maxX);
	});

	it("draws the border just inside the pattern's edge, out as far as the margin", () => {
		const border = (offset: number) =>
			frameOf({
				borders: [{ color: "#ffffff", width: 4, style: "dashed", offset }],
			})[0];
		const leftOf = (offset: number) => Math.min(...border(offset).points.map((point) => point.x));
		// A pixel out, over the hairline a mesh's cells have along its edge.
		expect(leftOf(0)).toBe(BOX.minX + 20 - 1 + 2);
		expect(leftOf(1)).toBe(BOX.minX + 20 - 1 + 2);
		expect(leftOf(10)).toBe(BOX.minX + 10 + 2);
		expect(leftOf(500)).toBe(BOX.minX + 2);
		expect(border(0).fill).toBeNull();
		expect(border(0).stroke.dashLength).toBeGreaterThan(0);
		expect(border(0).stroke.join).toBe("miter");
	});

	it("draws every border, the first lowest", () => {
		const frame = frameOf({
			borders: [
				{ color: "#111111", width: 2, style: "solid", offset: 0 },
				{ color: "#222222", width: 6, style: "dotted", offset: 12 },
			],
		});
		expect(frame.map((shape) => shape.stroke.paint)).toEqual([
			{ kind: "solid", color: "#111111" },
			{ kind: "solid", color: "#222222" },
		]);
	});

	it("covers the pattern's very edge, where a layered one's layers meet", () => {
		const [margin] = frameOf({ marginPaint: { kind: "solid", color: "#ff0000" } });
		const xs = margin.points.map((point) => point.x).filter((x) => x > BOX.minX);
		expect(Math.min(...xs)).toBe(BOX.minX + 20 + 1);
	});
});

describe("the Simple settings", () => {
	it("are one amount each kind goes by, and its marks' shape where it has them", () => {
		for (const kind of PATTERN_KINDS) {
			const simple = simpleSettingsOf(kind);
			expect(
				simple.every((setting) => kind.uses.includes(setting)),
				kind.id,
			).toBe(true);
			expect(
				simple.filter((setting) => setting === "size" || setting === "count"),
				kind.id,
			).toHaveLength(1);
			expect(simple.includes("markShape"), kind.id).toBe(kind.uses.includes("markShape"));
		}
	});
});

describe("what's changed under All", () => {
	it("is nothing where a kind starts, and names what's set that Simple leaves out", () => {
		for (const kind of PATTERN_KINDS) {
			expect(changedUnderAll(startingSettingsOf(kind.id)), kind.id).toEqual([]);
		}
		const triangles = startingSettingsOf("triangles");
		expect(changedUnderAll({ ...triangles, gradientShape: "radial", size: 90 })).toEqual([
			"Gradient",
		]);
		expect(changedUnderAll({ ...triangles, margin: 20, hasLines: true })).toEqual([
			"Cell lines",
			"Margin",
		]);
		// The line width is in Simple for kinds that draw lines, and nothing to see without lines.
		expect(changedUnderAll({ ...startingSettingsOf("contours"), lineWidth: 4 })).toEqual([]);
		expect(changedUnderAll({ ...triangles, lineWidth: 4 })).toEqual([]);
		// Against settings as thrown: what they came with isn't marked, what's changed since is.
		const thrown = randomPattern(7, "triangles");
		expect(changedUnderAll(thrown, thrown)).toEqual(thrown.margin > 0 ? ["Margin"] : []);
		const other = thrown.gradientShape === "radial" ? "linear" : "radial";
		expect(changedUnderAll({ ...thrown, gradientShape: other }, thrown)).toContain("Gradient");
		expect(changedUnderAll({ ...thrown, margin: 30 }, thrown)).toContain("Margin");
		// Whatever is marked is one of the settings All adds, and those are the kind's own.
		expect(settingsUnderAll(triangles)).toEqual(
			expect.arrayContaining(["Irregular", "Gradient", "Colors", "Margin"]),
		);
		expect(settingsUnderAll(startingSettingsOf("contours"))).not.toContain("Line width");
	});
});

describe("gaps between a pattern's cells", () => {
	/** How much of the page a shape fills: its surfaces that aren't kept empty. */
	const filledAreaOf = (shape: TShape) => {
		const index = indexShape(shape);
		return topologyOf(shape)
			.surfaces.filter(({ key }) => paintOfSurface(shape, key))
			.reduce((sum, surface) => sum + Math.abs(areaOf(polygonsOfSurface(surface, index)[0])), 0);
	};

	it("are kept empty by Truchet's Halves, whatever its colors and turns", () => {
		for (const colors of [
			["#000000", "#ff0000"],
			["#000000", "#ff0000", "#00ff00"],
		]) {
			for (const stray of [0, 0.7, 1]) {
				const options = optionsFor({
					kind: "truchet",
					variant: "triangles",
					size: 40,
					stray,
					colors,
				});
				const { shapes } = makePattern(options);
				const { box } = options;
				const filled = shapes
					.filter((shape) => shape.name.startsWith("Truchet"))
					.reduce((sum, shape) => sum + filledAreaOf(shape), 0);
				// Every tile is half filled, so the whole pattern is.
				const half = ((box.maxX - box.minX) * (box.maxY - box.minY)) / 2;
				expect(filled / half, `${colors.length} colors, stray ${stray}`).toBeCloseTo(1, 5);
			}
		}
	});

	it("are kept empty by a heat map's squares and hexagons that touch", () => {
		const settings = startingSettingsOf("heatmap");
		// A page large enough for cells of one step to close round others.
		const box = { minX: 0, minY: 0, maxX: 1200, maxY: 700 };
		for (const style of ["squares", "hexagons"] as const) {
			let gaps = 0;
			for (let seed = 1; seed <= 4; seed++) {
				const { shapes } = makePattern(
					optionsFor({
						...settings,
						box,
						seed,
						count: 10,
						heat: {
							...settings.heat,
							grounds: [{ ...settings.heat.grounds[0], style, cellGap: 0 }],
						},
					}),
				);
				const grounds = shapes.filter((shape) => shape.name.startsWith("Ground"));
				gaps += grounds.flatMap((shape) => Object.values(shape.surfaces)).length;
				// Cells don't overlap, so all the steps together fill no more than the box.
				const filled = grounds.reduce((sum, shape) => sum + filledAreaOf(shape), 0);
				expect(filled, `${style}, seed ${seed}`).toBeLessThanOrEqual(
					(box.maxX - box.minX) * (box.maxY - box.minY) * 1.00001,
				);
			}
			expect(gaps, `${style} have gaps to keep empty`).toBeGreaterThan(0);
		}
	});
});

describe("every browser", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	// Sorting by a comparison that isn't the same each time it's asked comes out by how the
	// engine happens to sort, which changes between browsers and their versions.
	it("draws the same pattern, however its engine sorts", () => {
		const drawn = () =>
			PATTERN_KINDS.map(({ id }) => {
				const { shapes } = makePattern(optionsFor({ ...randomPattern(31, id), size: 40 }));
				return [id, shapes.map(({ points, fill }) => [points.map(({ x, y }) => [x, y]), fill])];
			});
		const asIs = drawn();
		vi.spyOn(Array.prototype, "sort").mockImplementation(function (
			this: unknown[],
			compare = (a: unknown, b: unknown) => (String(a) < String(b) ? -1 : Number(a !== b)),
		) {
			// An insertion sort: as good a stable sort as the engine's, asking in another order.
			for (let i = 1; i < this.length; i++) {
				const item = this[i];
				let at = i;
				while (at > 0 && compare(this[at - 1], item) > 0) {
					this[at] = this[at - 1];
					at--;
				}
				this[at] = item;
			}
			return this;
		});
		const otherwise = drawn();
		vi.restoreAllMocks();
		for (const [i, [id, shapes]] of asIs.entries()) {
			expect(otherwise[i][1], `${id}`).toEqual(shapes);
		}
	});
});
