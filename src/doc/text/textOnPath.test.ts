import { describe, expect, it } from "vitest";

import { pointProperty } from "../animation/animatable";
import { newEffect } from "../animation/effects";
import { lineOfShape } from "../display/followers";
import { sceneOf } from "../display/scene";
import { newDoc, newShape } from "../makers";
import { type TShape } from "../schema/shape";
import { createSolarDoc } from "../starters/solar";

/** A line from (0, 0) to (100, 0), and a "text" of two letters standing on it at 25 and 75. */
const lineAndText = () => {
	const line = newShape({
		points: [
			{ id: "a", x: 0, y: 0, isDot: false, cornerRadius: null },
			{ id: "b", x: 100, y: 0, isDot: false, cornerRadius: null },
		],
		edges: [
			{
				id: "e",
				a: "a",
				b: "b",
				handleA: null,
				handleB: null,
				color: null,
				width: null,
				isHidden: false,
			},
		],
	});
	line.id = "line";
	const chain = lineOfShape(line);
	const text: TShape = newShape({
		points: [
			{ id: "p", x: 25, y: -5, isDot: false, cornerRadius: null },
			{ id: "q", x: 75, y: -5, isDot: false, cornerRadius: null },
		],
		edges: [
			{
				id: "f",
				a: "p",
				b: "q",
				handleA: [0, -10],
				handleB: null,
				color: null,
				width: null,
				isHidden: false,
			},
		],
		text: {
			content: "ab",
			fontId: "inter",
			size: 10,
			letterSpacing: 0,
			lineHeight: 1,
			align: "left",
			boxWidth: null,
			onPath: {
				lineId: "line",
				curves: chain?.curves ?? [],
				isClosed: false,
				offset: 0,
				width: 100,
				letters: [
					[25, 10],
					[75, 10],
				],
			},
		},
	});
	text.id = "text";

	return newDoc({ shapes: [line, text] });
};

describe("text riding a line that moves", () => {
	it("stays as drawn while the line is where the text was set on it", () => {
		const doc = lineAndText();
		const text = sceneOf(doc, 0).byId.get("text");
		expect(text?.shape.points).toBe(doc.shapes[1].points);
	});

	it("is put along the line as keyframes have its points", () => {
		const doc = lineAndText();
		// The line's end swings down: at the keyframe the line runs from (0, 0) to (0, 100).
		doc.animation.tracks.push({
			id: "t",
			shapeId: "line",
			property: pointProperty("b"),
			keys: [{ id: "k", time: 0, value: [0, 100], ease: "linear" }],
		});
		const text = sceneOf(doc, 0).byId.get("text");
		const [p, q] = text?.shape.points ?? [];
		// Each letter a quarter turn round, standing off the line to the same side as before.
		expect(p.x).toBeCloseTo(5, 3);
		expect(p.y).toBeCloseTo(25, 3);
		expect(q.x).toBeCloseTo(5, 3);
		expect(q.y).toBeCloseTo(75, 3);
		// A curve's handle turns with its letter.
		const handle = text?.shape.edges[0].handleA;
		expect(handle?.[0]).toBeCloseTo(10, 3);
		expect(handle?.[1]).toBeCloseTo(0, 3);
		// The document's own outline is untouched.
		expect(doc.shapes[1].points[0]).toMatchObject({ x: 25, y: -5 });
	});

	it("slides along a still line as keyframes have where it starts", () => {
		const doc = lineAndText();
		// A tenth of the line further along: the line is 100 long, so 10 px.
		doc.animation.tracks.push({
			id: "t",
			shapeId: "text",
			property: "text.onPath.offset",
			keys: [{ id: "k", time: 0, value: 0.1, ease: "linear" }],
		});
		const text = sceneOf(doc, 0).byId.get("text");
		const [p, q] = text?.shape.points ?? [];
		expect(p.x).toBeCloseTo(35, 3);
		expect(p.y).toBeCloseTo(-5, 3);
		expect(q.x).toBeCloseTo(85, 3);
		// The document's own outline and its start are untouched.
		expect(doc.shapes[1].points[0]).toMatchObject({ x: 25, y: -5 });
		expect(doc.shapes[1].text?.onPath?.offset).toBe(0);
	});

	it("goes where the line is moved as a whole", () => {
		const doc = lineAndText();
		doc.animation.tracks.push({
			id: "t",
			shapeId: "line",
			property: "transform.x",
			keys: [{ id: "k", time: 0, value: 40, ease: "linear" }],
		});
		const scene = sceneOf(doc, 0);
		expect(scene.byId.get("text")?.matrix).toEqual(scene.byId.get("line")?.matrix);
		expect(scene.byId.get("text")?.matrix[4]).toBe(40);
	});

	it("keeps its letters' size where the line is resized", () => {
		const doc = lineAndText();
		doc.animation.tracks.push({
			id: "t",
			shapeId: "line",
			property: "transform.scaleX",
			keys: [{ id: "k", time: 0, value: 2, ease: "linear" }],
		});
		const scene = sceneOf(doc, 0);
		// The line is twice as long; the text on it is at its own size, where it was along it.
		expect(scene.byId.get("line")?.matrix[0]).toBe(2);
		const text = scene.byId.get("text");
		expect(text?.matrix[0]).toBeCloseTo(1, 9);
		expect(text?.shape.points[1].x).toBeCloseTo(75, 3);
	});
});

it("a template's text on a line is a text that rides it, made without a font", () => {
	const doc = createSolarDoc();
	const words = doc.shapes.find((shape) => shape.name === "KUIPER BELT");
	const onPath = words?.text?.onPath;
	expect(onPath?.letters.length).toBe(10);
	const line = doc.shapes.find((shape) => shape.id === onPath?.lineId);
	expect(line).toBeDefined();

	// Put a wave in the line, and it carries the letters: they aren't where they were before.
	if (line) {
		line.effects = [{ ...newEffect("wave"), amount: 8, waveLength: 60, cycleCount: 4 }];
	}

	const at = (time: number) =>
		sceneOf(structuredClone(doc), time).shapes.find((posed) => posed.base.name === "KUIPER BELT")
			?.shape.points[0];
	const moved = Math.hypot((at(22)?.x ?? 0) - (at(0)?.x ?? 0), (at(22)?.y ?? 0) - (at(0)?.y ?? 0));
	expect(moved).toBeGreaterThan(0.2);
	// Every letter stays whole: as many points as it was drawn with.
	expect(
		sceneOf(structuredClone(doc), 1).shapes.find((posed) => posed.base.name === "KUIPER BELT")
			?.shape.points.length,
	).toBe(words?.points.length);
});
