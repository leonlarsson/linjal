import { describe, expect, it } from "vitest";

import { checkDoc } from "./check";
import { buildDisplayList } from "./displayList";
import { gridShape, newDoc, polygonShape, polylineShape, rectShape } from "./makers";
import {
	addEdge,
	addPoint,
	connectWithLine,
	dissolvePoint,
	isPointSmooth,
	setPointSmooth,
	splitEdge,
} from "./network";
import { fanSurfaces } from "./operations";
import { isDocAnimated, poseBackground, poseShape, sampleTrack } from "./pose";
import { repairDoc } from "./repair";
import { DOCUMENT_ID, DocSchema, TextSchema } from "./schema";
import { STARTERS } from "./starters";
import { displayListToSvg, framesToAnimatedSvg } from "./svg";
import { carryOverSurfaces, freshTopologyOf, surfaceAt, topologyOf } from "./topology";

describe("surfaces", () => {
	it("a closed outline has one surface, an open line none", () => {
		expect(topologyOf(rectShape(0, 0, 10, 10)).surfaces).toHaveLength(1);
		expect(
			topologyOf(
				polylineShape(
					[
						[0, 0],
						[10, 0],
						[10, 10],
					],
					false,
				),
			).surfaces,
		).toHaveLength(0);
	});

	it("a grid has a surface per cell, two with diagonals", () => {
		expect(topologyOf(gridShape(0, 0, 30, 20, 3, 2, false)).surfaces).toHaveLength(6);
		expect(topologyOf(gridShape(0, 0, 30, 20, 3, 2, true)).surfaces).toHaveLength(12);
	});

	it("a line across a rectangle cuts it and both halves keep the fill", () => {
		const shape = rectShape(0, 0, 10, 10);
		const [surface] = topologyOf(shape).surfaces;
		shape.surfaces[surface.key] = { kind: "solid", color: "#ff0000" };
		const before = structuredClone(shape);
		const from = addPoint(shape, [-5, 5]);
		const to = addPoint(shape, [15, 5]);
		const made = connectWithLine(shape, from, to);
		// Three edges: up to the left side, across, and on from the right side.
		expect(made).toHaveLength(3);
		expect(shape.points).toHaveLength(8);
		carryOverSurfaces(before, shape);
		const surfaces = freshTopologyOf(shape).surfaces;
		expect(surfaces).toHaveLength(2);
		for (const half of surfaces) {
			expect(shape.surfaces[half.key]).toEqual({ kind: "solid", color: "#ff0000" });
		}
		expect(Object.keys(shape.surfaces)).toHaveLength(2);
	});

	it("splitting and dissolving an edge keeps the surface's fill", () => {
		const shape = rectShape(0, 0, 10, 10);
		const [surface] = topologyOf(shape).surfaces;
		shape.surfaces[surface.key] = { kind: "solid", color: "#00ff00" };
		const cut = splitEdge(shape, shape.edges[0].id, 0.5);
		expect(cut).not.toBeNull();
		let [now] = freshTopologyOf(shape).surfaces;
		expect(shape.surfaces[now.key]).toBeDefined();
		expect(dissolvePoint(shape, cut?.pointId ?? "")).toBe(true);
		[now] = freshTopologyOf(shape).surfaces;
		expect(shape.edges).toHaveLength(4);
		expect(shape.surfaces[now.key]).toBeDefined();
	});

	it("a shape inside a surface is a hole in it", () => {
		const shape = rectShape(0, 0, 100, 100);
		const inner = rectShape(40, 40, 20, 20);
		shape.points.push(...inner.points);
		shape.edges.push(...inner.edges);
		const surfaces = freshTopologyOf(shape).surfaces;
		expect(surfaces).toHaveLength(2);
		expect(surfaces.filter((surface) => surface.holes.length === 1)).toHaveLength(1);
		expect(surfaceAt(shape, [50, 50])?.holes).toHaveLength(0);
		expect(surfaceAt(shape, [10, 10])?.holes).toHaveLength(1);
	});

	it("spokes fan a surface into triangles", () => {
		const shape = polygonShape(0, 0, 10, 10, {
			cornerCount: 6,
			innerRadiusShare: null,
			hasSpokes: false,
		});
		const [surface] = topologyOf(shape).surfaces;
		shape.surfaces[surface.key] = { kind: "solid", color: "#0000ff" };
		fanSurfaces(shape, [surface.key]);
		expect(freshTopologyOf(shape).surfaces).toHaveLength(6);
		expect(Object.keys(shape.surfaces)).toHaveLength(6);
	});

	it("two curves between the same points enclose a surface", () => {
		const shape = polylineShape(
			[
				[0, 0],
				[10, 0],
			],
			false,
		);
		shape.edges = [];
		addEdge(shape, shape.points[0].id, shape.points[1].id, { handleA: [3, -5], handleB: [-3, -5] });
		addEdge(shape, shape.points[0].id, shape.points[1].id, { handleA: [3, 5], handleB: [-3, 5] });
		expect(freshTopologyOf(shape).surfaces).toHaveLength(1);
	});
});

describe("starters", () => {
	for (const starter of STARTERS) {
		it(`${starter.name} is a valid document that draws and exports`, () => {
			const doc = starter.create();
			expect(DocSchema.safeParse(doc).success).toBe(true);
			expect(repairDoc(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
			const list = buildDisplayList(doc, 0.4);
			// Everything is drawn, except what's hidden (a path that's only there to be ridden), what
			// its keyframes have faded out at that moment and what has nothing to draw (a mask that
			// only cuts); and so is each rider's trail.
			const drawsSomething = (shape: (typeof doc.shapes)[number]) =>
				shape.fill !== null ||
				shape.stroke.enabled ||
				shape.dots.enabled ||
				shape.stamps.enabled ||
				Object.values(shape.surfaces).some(Boolean);
			const shown = doc.shapes.filter(
				(shape) =>
					!shape.isHidden && drawsSomething(shape) && poseShape(doc, { ...shape }, 0.4).opacity > 0,
			);
			const trails = [...doc.shapes, ...doc.groups].filter((rider) => rider.follow?.trail.enabled);
			// A spotlight's beam in the air is a draw group of its own, under the light.
			const beams = shown.filter((shape) => shape.light.cone.enabled && shape.light.cone.beam > 0);
			expect(list.groups.length).toBe(shown.length + trails.length + beams.length);
			const svg = displayListToSvg(list);
			expect(svg.startsWith("<svg")).toBe(true);
			expect(svg).not.toContain("NaN");
			const animated = framesToAnimatedSvg(
				[list, buildDisplayList(doc, 0.8)],
				doc.animation.duration,
			);
			expect(animated).toContain("@keyframes");
		});
	}

	it("every effect ends a loop where it began", () => {
		for (const starter of STARTERS) {
			// Effects only: keyframes are free to end somewhere else.
			const doc = { ...starter.create() };
			doc.animation = { ...doc.animation, tracks: [] };
			for (const shape of doc.shapes) {
				const start = poseShape(doc, { ...shape }, 0);
				const end = poseShape(doc, { ...shape }, doc.animation.duration);
				const turns = (end.transform.rotation - start.transform.rotation) / 360;
				expect(Math.abs(turns - Math.round(turns))).toBeLessThan(1e-9);
				expect(end.transform.x).toBeCloseTo(start.transform.x, 6);
				expect(end.transform.scaleX).toBeCloseTo(start.transform.scaleX, 2);
				expect(end.opacity).toBeCloseTo(start.opacity, 6);
			}
		}
	});
});

describe("keyframes", () => {
	it("hold before the first, ease between, hold after the last", () => {
		const track = {
			id: "t",
			shapeId: "s",
			property: "transform.x",
			keys: [
				{ id: "a", time: 1, value: 10, ease: "linear" as const },
				{ id: "b", time: 2, value: 20, ease: "linear" as const },
			],
		};
		expect(sampleTrack(track, 0)).toBe(10);
		expect(sampleTrack(track, 1.5)).toBe(15);
		expect(sampleTrack(track, 5)).toBe(20);
	});

	it("an unreadable document is refused, a sparse one is filled in", () => {
		expect(repairDoc("nope")).toBeNull();
		expect(repairDoc({ shapes: [{ id: "a" }] })?.shapes[0].stroke.width).toBe(2);
		expect(newDoc().shapes).toEqual([]);
	});

	it("editing sees a shape as its keyframes have it, without its effects", () => {
		const doc = STARTERS[1].create();
		const shape = doc.shapes.find((candidate) =>
			candidate.effects.some((effect) => effect.enabled),
		);
		if (!shape) {
			throw new Error("the starter has no effects");
		}
		const time = doc.animation.duration * 0.37;
		expect({ ...poseShape(doc, shape, time, false), effects: [] }).toEqual(
			poseShape(doc, { ...shape, effects: [] }, time),
		);
		expect(poseShape(doc, shape, time)).not.toEqual(poseShape(doc, shape, time, false));
	});
});

describe("animated SVG", () => {
	it("writes a shape that doesn't move once, however many frames there are", () => {
		const doc = newDoc();
		doc.shapes.push(gridShape(10, 10, 200, 200, 6, 6, true));
		const frame = buildDisplayList(doc, 0);
		const one = displayListToSvg(frame);
		const many = framesToAnimatedSvg(
			Array.from({ length: 24 }, () => frame),
			1,
		);
		expect(many.length).toBeLessThan(one.length * 3);
		expect(many.match(/<use /g)).toHaveLength(24 * (frame.groups.length + frame.backdrop.length));
	});

	it("always shows a frame: each stays until the next is up, whatever the frame rate", () => {
		const frame = buildDisplayList(newDoc(), 0);
		for (const [count, duration] of [
			[72, 3],
			[75, 2.5],
			[78, 1.3],
			[719, 12],
			[2, 0.1],
			[1, 2],
		]) {
			const svg = framesToAnimatedSvg(
				Array.from({ length: count }, () => frame),
				duration,
			);
			const starts = [...svg.matchAll(/animation-delay:([\d.e-]+)s/g)].map((found) =>
				Number(found[1]),
			);
			const shown = (Number(/\}([\d.]+)%\{visibility:hidden/.exec(svg)?.[1]) / 100) * duration;
			expect(starts).toHaveLength(count);
			starts.forEach((start, i) => {
				const next = starts[i + 1] ?? duration;
				expect(start + shown).toBeGreaterThanOrEqual(next - 1e-9);
				// Not for so long that the one before is seen under it.
				expect(start + shown - next).toBeLessThan(0.0001);
			});
		}
	});
});

describe("smoothing a point", () => {
	const kinked = () => {
		const shape = polylineShape(
			[
				[0, 0],
				[100, 0],
				[200, 0],
			],
			false,
		);
		const middle = shape.points[1].id;
		// Two curves that meet at a right angle in the middle.
		const [first, second] = shape.edges.map((candidate) => candidate.id);
		const edge = (id: string) => shape.edges.find((candidate) => candidate.id === id);
		for (const candidate of shape.edges) {
			if (candidate.b === middle) {
				candidate.handleB = [0, 40];
			} else {
				candidate.handleA = [60, 0];
			}
		}
		const into = (candidate: ReturnType<typeof edge>) =>
			candidate?.b === middle ? candidate.handleB : candidate?.handleA;
		return { shape, middle, first: () => into(edge(first)), second: () => into(edge(second)) };
	};

	it("turns the two handles into one line and keeps their lengths", () => {
		const { shape, middle, first, second } = kinked();
		expect(isPointSmooth(shape, middle)).toBe(false);
		setPointSmooth(shape, middle, true);
		const into = first() ?? [0, 0];
		const out = second() ?? [0, 0];
		expect(Math.hypot(into[0], into[1])).toBeCloseTo(40);
		expect(Math.hypot(out[0], out[1])).toBeCloseTo(60);
		expect(into[0] * out[1] - into[1] * out[0]).toBeCloseTo(0);
		expect(into[0] * out[0] + into[1] * out[1]).toBeLessThan(0);
		expect(isPointSmooth(shape, middle)).toBe(true);
	});

	it("gives a corner with no handles some, along the line between its neighbours", () => {
		const shape = polylineShape(
			[
				[0, 0],
				[100, 50],
				[200, 0],
			],
			false,
		);
		const middle = shape.points[1].id;
		expect(isPointSmooth(shape, middle)).toBe(false);
		setPointSmooth(shape, middle, true);
		expect(isPointSmooth(shape, middle)).toBe(true);
		setPointSmooth(shape, middle, false);
		expect(shape.edges.every((edge) => edge.handleA === null && edge.handleB === null)).toBe(true);
	});
});

describe("a text's font", () => {
	it("is one of the app's own, and any other name reads as the first", () => {
		expect(TextSchema.parse({ content: "Hi", fontId: "anton" }).fontId).toBe("anton");
		expect(TextSchema.parse({ content: "Hi", fontId: "own:some-file.woff" }).fontId).toBe("inter");
		expect(TextSchema.parse({ content: "Hi" }).fontId).toBe("inter");
	});
});

describe("the document's own keyframes", () => {
	const withTrack = () => {
		const doc = newDoc({});
		doc.background.pattern = "dots";
		doc.background.patternSize = 20;
		doc.animation.duration = 2;
		doc.animation.tracks.push({
			id: "t",
			shapeId: DOCUMENT_ID,
			property: "background.patternSize",
			keys: [
				{ id: "a", time: 0, value: 20, ease: "linear" },
				{ id: "b", time: 2, value: 40, ease: "linear" },
			],
		});
		return doc;
	};

	it("set the background as it is at a time, and leave the document's own alone", () => {
		const doc = withTrack();
		expect(poseBackground(doc, 1).patternSize).toBe(30);
		expect(doc.background.patternSize).toBe(20);
		expect(isDocAnimated(doc)).toBe(true);
		// Fewer, larger cells later in the loop: the backdrop is drawn from the posed background.
		const dotsAt = (time: number) =>
			buildDisplayList(doc, time).backdrop.reduce((count, item) => count + item.path.length, 0);
		expect(dotsAt(2)).toBeLessThan(dotsAt(0));
	});

	it("come back as the document's own background when there are none", () => {
		const doc = newDoc({});
		expect(poseBackground(doc, 1)).toBe(doc.background);
		expect(isDocAnimated(doc)).toBe(false);
	});

	it("survive opening, and the checker knows them", () => {
		const doc = withTrack();
		const opened = repairDoc(JSON.parse(JSON.stringify(doc)));
		expect(opened?.animation.tracks).toHaveLength(1);
		const found = checkDoc(JSON.parse(JSON.stringify(doc)));
		expect(found.warnings.filter((warning) => warning.includes("Track"))).toEqual([]);
	});
});
