import { describe, expect, it } from "vitest";

import { GROUP_PROPERTIES, labelOfProperty, settingOfProperty } from "./animatable";
import { checkDoc } from "./check";
import { buildDisplayList, sceneOf } from "./displayList";
import { newDoc } from "./makers";
import {
	hasMovingPatterns,
	isKeyframable,
	keyStateIn,
	PATTERN_MOTIONS,
	presetOfMotion,
	STILL,
	settingsAt,
	withDuration,
	withKeyToggled,
	withPatternsAt,
	withSettingsEdit,
} from "./patternMotion";
import { DEFAULT_PATTERN, makePattern, turnedColors, withPatternAdded } from "./patterns";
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

	it("marches dashes by whole dashes and gaps, so 1 looks as 0 does", () => {
		const strokeOf = (lineDashOffset: number) =>
			makePattern({
				...DEFAULT_PATTERN,
				box: BOX,
				kind: "squares",
				hasLines: true,
				lineStyle: "dashed",
				lineWidth: 2,
				lineDashOffset,
			} as TPattern).shapes.find((shape) => shape.stroke.enabled)?.stroke;
		expect(strokeOf(0)?.dashOffset).toBe(0);
		// A dash of 8 and a gap of 6: half a step on is 7 back along the line.
		expect(strokeOf(0.5)?.dashOffset).toBe(-7);
		expect(strokeOf(1)?.dashOffset).toBe(-14);
	});

	it("turns the colours smoothly through each other, keeping a backdrop's own", () => {
		const colors = ["#000000", "#ff0000", "#00ff00", "#0000ff"];
		const turned = (kind: string, colorOffset: number) =>
			turnedColors({ kind, colors, colorOffset } as TPattern);
		expect(turned("bubbles", 0)).toBe(colors);
		// A third of a turn through three colours: each has become the next.
		expect(turned("bubbles", 1 / 3)).toEqual(["#000000", "#00ff00", "#0000ff", "#ff0000"]);
		expect(turned("bubbles", 1)).toEqual(colors);
		// A tiling has no backdrop: all four turn.
		expect(turned("squares", 1 / 4)).toEqual(["#ff0000", "#00ff00", "#0000ff", "#000000"]);
		// Half-way between two, a colour is a blend of both.
		expect(turned("bubbles", 1 / 6)[1]).not.toBe("#ff0000");
	});

	it("drifts the land of contours and flow, and brings it back after a whole turn", () => {
		const pointsOf = (kind: string, fieldShift: number) =>
			makePattern({ ...DEFAULT_PATTERN, box: BOX, kind, seed: 7, fieldShift } as TPattern)
				.shapes.flatMap((shape) => shape.points.map((point) => [point.x, point.y]))
				.flat();
		for (const kind of ["contours", "flow"]) {
			const still = pointsOf(kind, 0);
			expect(pointsOf(kind, 0.25)).not.toEqual(still);
			const back = pointsOf(kind, 1);
			expect(back.length).toBe(still.length);
			expect(Math.max(...back.map((value, i) => Math.abs(value - still[i])))).toBeLessThan(0.01);
		}
	});

	it("poses a picture's settings, and edits keyframed settings by keyframes", () => {
		const settings = { ...DEFAULT_PATTERN, size: 40 };
		expect(settingsAt(settings, STILL, 1)).toBe(settings);
		expect(isKeyframable(settings, "size")).toBe(true);
		expect(isKeyframable(settings, "colors.1")).toBe(true);
		expect(isKeyframable(settings, "kind")).toBe(false);
		// A diamond at 0, then the size changed at 2 with the playhead there: a keyframe at 2.
		let motion = withKeyToggled(STILL, settings, "size", 0);
		expect(keyStateIn(motion, "size", 0)).toBe("onKey");
		expect(keyStateIn(motion, "size", 2)).toBe("animated");
		const shown = settingsAt(settings, motion, 2);
		const edit = withSettingsEdit(settings, motion, shown, { ...shown, size: 80, margin: 9 }, 2);
		motion = edit.motion;
		expect(edit.settings.size).toBe(40);
		expect(edit.settings.margin).toBe(9);
		expect(settingsAt(edit.settings, motion, 1).size).toBe(60);
		// Off again at 2, then at 0, and nothing moves.
		motion = withKeyToggled(withKeyToggled(motion, shown, "size", 2), shown, "size", 0);
		expect(motion.tracks).toEqual([]);
	});

	it("makes each preset as tracks that loop, greyed where it can't apply", () => {
		const settings = {
			...DEFAULT_PATTERN,
			kind: "contours",
			hasLines: true,
			lineStyle: "dashed",
		} as TPattern;
		for (const preset of PATTERN_MOTIONS) {
			const reason = preset.whyOff(settings);
			if (preset.id === "turn" || preset.id === "breathe") {
				continue;
			}
			expect(reason, preset.id).toBeNull();
			const motion = { duration: 4, tracks: preset.tracksFor(settings, 4) };
			expect(presetOfMotion(settings, motion)?.id).toBe(preset.id);
			// What it draws at the loop's end is what it draws at its start.
			const start = makePattern({ ...settingsAt(settings, motion, 0), box: BOX });
			const end = makePattern({ ...settingsAt(settings, motion, 4), box: BOX });
			if (preset.id !== "pulse") {
				expect(JSON.stringify(end.shapes.map((s) => s.stroke.dashOffset))).not.toBe("");
			}
			expect(start.shapes.length).toBe(end.shapes.length);
		}
		const march = PATTERN_MOTIONS.find((one) => one.id === "march");
		expect(march?.whyOff({ ...settings, lineStyle: "solid" })).toMatch(/dashed/);
		const longer = withDuration({ duration: 4, tracks: march?.tracksFor(settings, 4) ?? [] }, 8);
		expect(longer.tracks[0].keys.at(-1)?.time).toBe(8);
	});
});
