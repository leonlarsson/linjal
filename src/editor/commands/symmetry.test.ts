import { beforeEach, describe, expect, it } from "vitest";

import { newEffect } from "#/doc/animation/effects";
import { symmetryMatrices } from "#/doc/display/posed";
import { sceneOf } from "#/doc/display/scene";
import { makeGroup, makePoint, newDoc, newShape } from "#/doc/makers";
import { AnimationSchema } from "#/doc/schema/animation";
import { GlowSchema, StrokeSchema } from "#/doc/schema/look";
import { type TSymmetry } from "#/doc/schema/shape";
import { applyMatrix, distance, type TVec } from "#/lib/math";

import { editor, NO_SELECTION } from "../store/store";

import {
	addRepeated,
	changeSymmetry,
	drawWithSymmetry,
	finishRepeated,
	intoFrame,
	moveSymmetryCenter,
	nextLineColor,
	repeatedShape,
	symmetryCenterOf,
	symmetryInHand,
	toggleSymmetry,
} from "./symmetry";
import { DEFAULT_SYMMETRY, type INextLine } from "./symmetryOptions";

/** Draws a line through a few places on the page, as a tool does. */
const drawLine = (spots: TVec[]) => {
	const frame = symmetryInHand()?.frame;

	if (!frame) {
		throw new Error("nothing repeats");
	}

	const into = intoFrame(frame);
	const id = addRepeated(
		repeatedShape(frame, { points: spots.map((at) => makePoint(applyMatrix(into, at))) }),
	);
	finishRepeated();

	return id;
};

/** Where a shape's first point shows on the page at a time. */
const placeOf = (id: string, time = editor().time): TVec => {
	const posed = sceneOf(editor().doc, time).byId.get(id);
	const point = posed?.shape.points[0];

	return posed && point ? applyMatrix(posed.matrix, [point.x, point.y]) : [Number.NaN, 0];
};

const shapeOf = (id: string) => {
	const shape = editor().doc.shapes.find((one) => one.id === id);

	if (!shape) {
		throw new Error("no such shape");
	}

	return shape;
};

beforeEach(() => {
	editor().openDoc(newDoc({ width: 900, height: 700 }));
	editor().setToolOptions({ symmetry: { ...DEFAULT_SYMMETRY } });
	editor().setTime(0);
	editor().setPlaying(false);
});

describe("what's drawn with symmetry", () => {
	it("is an ordinary shape with the symmetry, its origin at the center, one undo step a line", () => {
		drawWithSymmetry({ copyCount: 8 });
		const id = drawLine([
			[500, 200],
			[600, 300],
		]);
		expect(shapeOf(id)).toMatchObject({
			symmetry: { kind: "radial", copyCount: 8, isMirrored: true },
			origin: [450, 350],
		});
		expect(distance(placeOf(id), [500, 200])).toBeLessThan(1e-6);
		expect(editor().selection.shapeIds).toEqual([]);
		drawLine([[520, 260]]);
		editor().undo();
		expect(editor().doc.shapes.map((shape) => shape.id)).toEqual([id]);
	});

	it("goes round the artboard's middle until the center is moved, and then round that", () => {
		drawWithSymmetry();
		expect(symmetryCenterOf(editor())).toEqual([450, 350]);
		moveSymmetryCenter([200, 100]);
		const id = drawLine([[260, 100]]);
		expect(shapeOf(id).origin).toEqual([200, 100]);
		// The drawing is moved: the center goes with it.
		editor().commit((draft) => {
			draft.shapes[0].transform.x += 50;
		});
		expect(symmetryCenterOf(editor())).toEqual([250, 100]);
		editor().undo();
		editor().undo();
		expect(symmetryCenterOf(editor())).toEqual([200, 100]);
	});

	it("goes into the shape being edited when that repeats, and nowhere else", () => {
		drawWithSymmetry({ copyCount: 6, isMirrored: false });
		const id = drawLine([[500, 200]]);
		changeSymmetry({ enabled: false });
		expect(symmetryInHand()).toBeNull();
		editor().select({ ...NO_SELECTION, shapeIds: [id], editingId: id });
		expect(symmetryInHand()).toMatchObject({
			into: { shape: { id } },
			frame: { symmetry: { copyCount: 6 } },
		});
	});

	it("lands where it was drawn inside a group that was moved", () => {
		const group = makeGroup("Flower", {
			transform: { x: 30, y: -20, rotation: 0, scaleX: 1, scaleY: 1 },
		});
		editor().openDoc(
			newDoc({
				width: 900,
				height: 700,
				groups: [group],
				shapes: [
					newShape({ groupId: group.id, points: [makePoint([80, 90]), makePoint([160, 190])] }),
				],
			}),
		);
		editor().enterGroup(group.id);
		drawWithSymmetry({ kind: "mirrorX", isMirrored: false });
		const id = drawLine([
			[500, 200],
			[610, 280],
		]);
		expect(shapeOf(id).groupId).toBe(group.id);
		expect(distance(placeOf(id), [500, 200])).toBeLessThan(1e-6);
	});
});

describe("spin", () => {
	it("turns each line the other way, a whole step a loop, from where it was drawn", () => {
		drawWithSymmetry({ copyCount: 12 });
		changeSymmetry({ spins: true });
		editor().setTime(0.75);
		const first = drawLine([[500, 200]]);
		editor().setTime(1.25);
		const second = drawLine([[560, 240]]);
		// The first line that moves makes the loop long enough for one step at a calm pace.
		expect(editor().doc.animation.duration).toBe(4);
		expect(shapeOf(first).effects[0].amount).toBeCloseTo(1 / 6, 6);
		expect(shapeOf(second).effects[0].amount).toBeCloseTo(-1 / 6, 6);
		expect(distance(placeOf(first, 0.75), [500, 200])).toBeLessThan(1e-6);
		expect(distance(placeOf(second, 1.25), [560, 240])).toBeLessThan(1e-6);
		expect(editor().isPlaying).toBe(true);
	});

	it("leaves a length that was picked as it is", () => {
		editor().openDoc(newDoc({ animation: { duration: 5 } as never }));
		drawWithSymmetry({ copyCount: 8 });
		changeSymmetry({ spins: true });
		drawLine([[500, 200]]);
		expect(editor().doc.animation.duration).toBe(5);
	});

	it("isn't given to a line that's only mirrored, which would tumble", () => {
		drawWithSymmetry({ kind: "mirrorX" });
		changeSymmetry({ spins: true });
		expect(shapeOf(drawLine([[500, 200]])).effects).toEqual([]);
	});
});

describe("its settings", () => {
	it("take after the shape that's selected as it's switched on", () => {
		drawWithSymmetry({ copyCount: 10, isMirrored: false });
		moveSymmetryCenter([300, 200]);
		const id = drawLine([[340, 90]]);
		editor().setToolOptions({ symmetry: { ...DEFAULT_SYMMETRY } });
		editor().select({ ...NO_SELECTION, shapeIds: [id] });
		toggleSymmetry();
		expect(editor().toolOptions.symmetry).toMatchObject({
			enabled: true,
			kind: "radial",
			copyCount: 10,
			isMirrored: false,
		});
		expect(symmetryCenterOf(editor())).toEqual([300, 200]);
	});

	it("keep a kaleidoscope's copies in pairs", () => {
		drawWithSymmetry({ copyCount: 7, isMirrored: true });
		expect(editor().toolOptions.symmetry.copyCount).toBe(8);
	});

	it("switch on with the Pencil when no tool that draws is in hand, and off again", () => {
		editor().setTool("select");
		toggleSymmetry();
		expect(editor().tool).toBe("pencil");
		expect(editor().toolOptions.symmetry.enabled).toBe(true);
		toggleSymmetry();
		expect(editor().toolOptions.symmetry.enabled).toBe(false);
		editor().setTool("pen");
		toggleSymmetry();
		expect(editor().tool).toBe("pen");
	});

	it("start again round the middle in another document", () => {
		drawWithSymmetry();
		moveSymmetryCenter([10, 10]);
		editor().openDoc(newDoc({ width: 400, height: 400 }));
		expect(symmetryCenterOf(editor())).toEqual([200, 200]);
	});
});

describe("starting from a drawing made elsewhere", () => {
	/** A line as the start of a drawing might have it: repeated, but turned as no line here is. */
	const lineOf = (spots: TVec[], symmetry: TSymmetry, at: TVec, amount: number) =>
		newShape({
			points: spots.map((spot) => makePoint(spot)),
			origin: at,
			symmetry,
			stroke: StrokeSchema.parse({
				paint: { kind: "solid", color: "#ffc53d" },
				width: 6,
				widthProfile: [
					[0, 0.2],
					[0.5, 1],
					[1, 0.1],
				],
			}),
			glow: GlowSchema.parse({ enabled: true, radius: 11, strength: 0.8 }),
			fill: { kind: "solid", color: "#7a3cff2b" },
			blend: "screen",
			effects: [
				{ ...newEffect("spin"), amount },
				{ ...newEffect("breathe"), amount: 0.05, cycleCount: 3 },
			],
		});
	const AT: TVec = [300, 420];
	const TWELVE: TSymmetry = { kind: "radial", copyCount: 12, isMirrored: true };
	const drawing = () =>
		newDoc({
			width: 1200,
			height: 800,
			shapes: [lineOf([[340, 300]], TWELVE, AT, 1)],
			animation: AnimationSchema.parse({ duration: 24 }),
		});

	it("goes on as the last line there: the same copies, look and effects, turning against it", () => {
		editor().openDoc(drawing());
		drawWithSymmetry();
		expect(editor().isPlaying).toBe(true);
		editor().setPlaying(false);
		editor().setTime(6);
		const [before] = editor().doc.shapes;
		const id = drawLine([
			[360, 250],
			[380, 200],
		]);
		const after = shapeOf(id);
		expect(after.symmetry).toEqual(before.symmetry);
		expect(after.origin).toEqual(AT);
		expect(editor().doc.animation.duration).toBe(24);
		expect(after.effects.map(({ kind, amount }) => [kind, amount])).toEqual([
			["spin", -1],
			["breathe", 0.05],
		]);
		// It starts from where it was drawn, at whatever moment that is.
		expect(distance(placeOf(id), [360, 250])).toBeLessThan(1e-6);
		// Its copies lie as the other line's do when nothing has turned it.
		const { frame } = symmetryInHand() ?? {};
		const asBefore = symmetryMatrices(before).map((copy) => applyMatrix(copy, [360, 250]));

		for (const copy of frame?.copies ?? []) {
			const at = applyMatrix(copy, [360, 250]);
			expect(Math.min(...asBefore.map((other) => distance(at, other)))).toBeLessThan(1e-6);
		}

		const { stroke, glow, fill } = editor().brush;
		expect(after.blend).toBe("screen");
		expect(fill).toEqual(before.fill);
		expect(stroke).toEqual(before.stroke);
		expect(glow).toEqual(before.glow);
	});

	it("takes what's asked for over that: how many, round where, the color, width and glow", () => {
		editor().openDoc(drawing());
		drawWithSymmetry({
			copyCount: 6,
			center: [500, 300],
			color: "#ff3d81",
			widthProfile: [],
			glow: { radius: 20 },
			effects: [],
		});
		const id = drawLine([[560, 200]]);
		expect(shapeOf(id)).toMatchObject({
			symmetry: { kind: "radial", copyCount: 6, isMirrored: true },
			origin: [500, 300],
			effects: [],
		});
		expect(editor().brush).toMatchObject({
			stroke: { paint: { kind: "solid", color: "#ff3d81" }, width: 6, widthProfile: [] },
			glow: { enabled: true, radius: 20, strength: 0.8 },
		});
	});

	it("mirrors every other copy when they're even in number, unless told", () => {
		const mirrored = (line: INextLine) => {
			drawWithSymmetry(line);

			return editor().toolOptions.symmetry.isMirrored;
		};
		expect(mirrored({ copyCount: 8 })).toBe(true);
		expect(mirrored({ copyCount: 7 })).toBe(false);
		expect(mirrored({ copyCount: 8, isMirrored: false })).toBe(false);
	});

	it("draws a line once with one copy, still round the center and moving", () => {
		drawWithSymmetry({
			copyCount: 1,
			center: [200, 200],
			effects: [{ ...newEffect("spin"), amount: -1 }],
		});
		const shape = shapeOf(drawLine([[260, 200]]));
		expect(shape.symmetry.kind).toBe("none");
		expect(shape.origin).toEqual([200, 200]);
		expect(shape.effects[0].amount).toBe(-1);
	});

	it("leaves its effects behind in the next document, and when Spin is switched off", () => {
		editor().openDoc(drawing());
		drawWithSymmetry();
		changeSymmetry({ spins: false });
		expect(shapeOf(drawLine([[360, 250]])).effects).toEqual([]);
		drawWithSymmetry();
		editor().openDoc(newDoc());
		expect(editor().toolOptions.symmetry.lineEffects).toEqual([]);
	});
});

describe("the colors lines take in turn", () => {
	it("go round the set, past those that wouldn't show on the background", () => {
		const colors = ["#0a0a14", "#00e5ff", "#ff2bd6"];
		expect(nextLineColor(colors, null, "#0b0d14")).toBe("#00e5ff");
		expect(nextLineColor(colors, "#00e5ff", "#0b0d14")).toBe("#ff2bd6");
		expect(nextLineColor(colors, "#ff2bd6", "#0b0d14")).toBe("#00e5ff");
		expect(nextLineColor(colors, "#00e5ff", "#fbf6ec")).not.toBeNull();
		expect(nextLineColor([], "#00e5ff", "#0b0d14")).toBeNull();
	});
});
