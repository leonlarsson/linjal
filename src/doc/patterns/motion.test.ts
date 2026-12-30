import { describe, expect, it } from "vitest";

import { applyMatrix, degToRad, multiply, rotation, scaling, translation } from "#/lib/math";

import { GROUP_PROPERTIES, labelOfProperty, settingOfProperty } from "../animation/animatable";
import { withArtboard } from "../artboard";
import { checkDoc } from "../checking/check";
import { buildDisplayList } from "../display/buildDisplayList";
import { matrixOfShape } from "../display/posed";
import { sceneOf } from "../display/scene";
import { newFinish } from "../finishes/finishSettings";
import { newDoc } from "../makers";
import type { TDoc } from "../schema";
import type { TKeyValue } from "../schema/animation";
import type { TShape } from "../schema/shape";

import { turnedColors } from "./colors";
import { DEFAULT_PATTERN } from "./defaults";
import { PATTERN_KINDS } from "./kinds/kinds";
import { makePattern } from "./makePattern";
import {
	keyStateIn,
	withDuration,
	withKeyClicked,
	withKeyToggled,
	withSettingsEdit,
} from "./motion/keys";
import {
	isKeyframable,
	STILL,
	settingsAt,
	settingValue,
	type TPatternMotion,
} from "./motion/patternMotion";
import { hasMovingPatterns, withPatternsAt } from "./motion/patternsAt";
import { PATTERN_MOTIONS } from "./motion/presets";
import { PRESET_SPEEDS, whyNoSlower } from "./motion/rounds";
import {
	hasOwnKeys,
	motionAfterThrow,
	presetsOn,
	startingTune,
	withMovedKept,
	withPreset,
} from "./motion/usingPresets";
import type { TPattern } from "./patternSchema";
import { withPatternAdded, withPatternRemade } from "./remake";
import { startingSettingsOf } from "./settings/simple";

const BOX = { minX: 0, minY: 0, maxX: 400, maxY: 300 };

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
	it("draws a pattern where it's been moved, turned and resized to, whatever its settings do", () => {
		for (const kind of ["squares", "bubbles", "waves", "contours"] as const) {
			const { doc, groupId } = docWith({ kind, margin: 12, borders: [] });
			const moved = keyed(doc, groupId, "pattern.size", [40, 90]);
			const still = keyed(doc, groupId, "pattern.size", [40, 90]);
			const matrix = multiply(
				translation(60, -25),
				multiply(rotation(degToRad(30)), scaling(1.5, 0.5)),
			);
			moved.shapes = moved.shapes.map((shape) => {
				const at = applyMatrix(matrix, shape.origin);

				return {
					...shape,
					transform: {
						x: at[0] - shape.origin[0],
						y: at[1] - shape.origin[1],
						rotation: 30,
						scaleX: 1.5,
						scaleY: 0.5,
					},
				};
			});

			for (const time of [0, 0.7, 2]) {
				const [was, is] = [still, moved].map((one) => withPatternsAt(one, time).shapes);
				expect(is).toHaveLength(was.length);

				for (const [i, shape] of is.entries()) {
					const point = shape.points[0];
					const before = applyMatrix(matrix, [was[i].points[0].x, was[i].points[0].y]);
					const now = applyMatrix(matrixOfShape(shape), [point.x, point.y]);
					expect(Math.hypot(now[0] - before[0], now[1] - before[1]), kind).toBeLessThan(0.01);
				}
			}
		}
	});

	it("stays where it was moved when its settings are changed, once and again", () => {
		const { doc, groupId } = docWith({ kind: "squares" });
		const shapes = doc.shapes.map((shape) => ({
			...shape,
			transform: { ...shape.transform, x: 70, y: 20 },
		}));
		const pattern = doc.groups[0].pattern as TPattern;
		const once = withPatternRemade({ ...doc, shapes }, groupId, { ...pattern, size: 90 });
		const twice = withPatternRemade(once, groupId, { ...pattern, size: 33 });

		for (const one of [once, twice]) {
			expect(one.shapes[0].transform).toMatchObject({ x: 70, y: 20, rotation: 0, scaleX: 1 });
		}
	});

	it("stays hidden or locked as it moves, and takes no shape its kind hides for one hidden by hand", () => {
		const { doc, groupId } = docWith({ kind: "squares" });
		const moving = keyed(doc, groupId, "pattern.size", [40, 90]);
		const shapes = moving.shapes.map((shape) => ({ ...shape, isHidden: true, isLocked: true }));
		// Hidden whole, there's nothing to make.
		const hidden = { ...moving, shapes };
		expect(withPatternsAt(hidden, 1)).toBe(hidden);
		const pattern = doc.groups[0].pattern as TPattern;
		const remade = withPatternRemade(hidden, groupId, { ...pattern, size: 90 });
		expect(remade.shapes.every((shape) => shape.isHidden && shape.isLocked)).toBe(true);

		const city = docWith({ kind: "isometricCity" });
		const settings = city.doc.groups[0].pattern as TPattern;
		expect(city.doc.shapes.some((shape) => shape.isHidden)).toBe(true);

		for (const colorOffset of [0.3, 0.6]) {
			const next = { ...settings, size: settings.size * 1.4, colorOffset };
			const is = withPatternRemade(city.doc, city.groupId, next).shapes;
			expect(is.map((shape) => shape.isHidden)).toEqual(
				makePattern(next).shapes.map((shape) => shape.isHidden),
			);
		}
	});

	it("keeps its finishes hidden or locked as they were, however they're remade", () => {
		const grain = newFinish([], "grain");
		const { doc, groupId } = docWith({ kind: "squares", finishes: [grain] });
		const pattern = doc.groups[0].pattern as TPattern;
		const next = [
			{ ...pattern, finishes: [grain, newFinish([grain], "wear")] },
			{ ...pattern, size: 90 },
		];
		const sheetOf = ({ shapes }: Pick<TDoc, "shapes">) => shapes.find((shape) => shape.finish);
		const sheet = sheetOf(doc);
		expect(sheet).toMatchObject({ isHidden: false, isLocked: true });
		const withSheet = (rest: Partial<TShape>) => ({
			...doc,
			shapes: doc.shapes.map((shape) => (shape === sheet ? { ...shape, ...rest } : shape)),
		});

		for (const settings of next) {
			const remade = (one: TDoc) => withPatternRemade(one, groupId, settings);
			expect(sheetOf(remade(doc))).toMatchObject({ isHidden: false, isLocked: true });
			const hidden = remade(withSheet({ isHidden: true, isLocked: false }));
			expect(sheetOf(hidden)).toMatchObject({ isHidden: true, isLocked: false });
			expect(hidden.shapes.filter((shape) => shape.isHidden)).toHaveLength(1);
			// As they are once more, so it stays that way for as long as it moves.
			const again = withPatternRemade({ ...doc, ...hidden }, groupId, { ...settings, size: 33 });
			expect(sheetOf(again)).toMatchObject({ isHidden: true, isLocked: false });
			const whole = remade({
				...doc,
				shapes: doc.shapes.map((shape) => ({ ...shape, isHidden: true })),
			});
			expect(whole.shapes.every((shape) => shape.isHidden)).toBe(true);
		}

		const plain = docWith({ kind: "squares" });
		const settings = { ...(plain.doc.groups[0].pattern as TPattern), size: 90, finishes: [grain] };
		const added = withPatternRemade(plain.doc, plain.groupId, settings);
		expect(sheetOf(added)).toMatchObject({ isHidden: false, isLocked: true });
	});

	it("keeps what it made of a light pattern's loop", () => {
		const { doc, groupId } = docWith({ kind: "squares" });
		const moving = keyed(doc, groupId, "pattern.size", [40, 90]);
		const first = withPatternsAt(moving, 0.5).shapes;
		withPatternsAt(moving, 1);
		expect(withPatternsAt(moving, 0.5).shapes).toBe(first);
	});

	it("lets go of the first frames of a heavy pattern's loop, or an export fills the memory", () => {
		const { doc, groupId } = docWith({ kind: "dots", size: 3 });
		const moving = keyed(doc, groupId, "pattern.angle", [0, 90]);
		const first = withPatternsAt(moving, 0.01).shapes;
		const perFrame = first.reduce((sum, shape) => sum + shape.points.length, 0);

		for (let made = 0; made < 400_000 / perFrame; made++) {
			withPatternsAt(moving, 0.02 + made * 0.01);
		}

		expect(withPatternsAt(moving, 0.01).shapes).not.toBe(first);
	});

	it("lets go of them by their colors too, where the points are few", { timeout: 30_000 }, () => {
		const box = { minX: 0, minY: 0, maxX: 1920, maxY: 1080 };
		const { doc, groupId } = docWith({ kind: "glassLights", count: 5, box });
		const moving = keyed(doc, groupId, "pattern.flowShift", [0, 1]);
		const first = withPatternsAt(moving, 0.01).shapes;
		const points = first.reduce((sum, shape) => sum + shape.points.length, 0);

		for (let made = 0; made < 24; made++) {
			withPatternsAt(moving, 0.02 + made * 0.01);
		}

		expect(points * 25).toBeLessThan(400_000);
		expect(withPatternsAt(moving, 0.01).shapes).not.toBe(first);
	});

	it("isn't moved twice by an artboard whose corner moved, which moves the pattern's box too", () => {
		const { doc, groupId } = docWith({ box: { minX: 50, minY: 50, maxX: 200, maxY: 150 } });
		const next = withArtboard(doc, { minX: -40, minY: -30, maxX: 600, maxY: 500 }).doc;
		const pattern = next.groups[0].pattern as TPattern;
		const [shape] = withPatternRemade(next, groupId, { ...pattern, size: 25 }).shapes;
		const [wanted] = makePattern({ ...pattern, size: 25 }).shapes;
		expect(applyMatrix(matrixOfShape(shape), [shape.points[0].x, shape.points[0].y])).toEqual([
			wanted.points[0].x,
			wanted.points[0].y,
		]);
	});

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

	it("takes a city through a day and its traffic round, each back where it was", () => {
		const city = startingSettingsOf("isometricCity");

		for (const id of ["day", "flow"]) {
			const preset = PATTERN_MOTIONS.find((one) => one.id === id);

			if (!preset) {
				throw new Error(`No preset ${id}`);
			}

			expect(preset.whyOff(city), id).toBeNull();
			const tune = { ...startingTune(preset, city), speed: 2 };
			const motion = withPreset({ duration: 20, tracks: [] }, city, preset, tune);
			expect([...presetsOn(city, motion)]).toEqual([[id, tune]]);
			const at = (time: number) =>
				makePattern({ ...settingsAt(city, motion, time), box: BOX }).shapes.map(
					({ points, fill, isHidden }) => JSON.stringify([points.length, fill, isHidden]),
				);
			expect(at(20)).toEqual(at(0));
			expect(at(4)).not.toEqual(at(0));
		}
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

			if (
				["turn", "breathe", "flow", "draw", "day", "grow", "roll", "fault", "flicker"].includes(
					preset.id,
				)
			) {
				continue;
			}

			// These move finishes, which this has none of (`render/canvas/finishes.test.ts` has them loop).
			if (
				["grain", "light", "orbit", "shimmer", "typing", "running", "glass"].includes(preset.id)
			) {
				expect(reason, preset.id).toMatch(/under Finish/);
				continue;
			}

			expect(reason, preset.id).toBeNull();
			const tune = startingTune(preset, settings);
			const motion = withPreset({ duration: 4, tracks: [] }, settings, preset, tune);
			expect([...presetsOn(settings, motion)]).toEqual([[preset.id, tune]]);
			// What it draws at the loop's end is what it draws at its start, and not on the way there.
			const drawnAt = (time: number) =>
				makePattern({ ...settingsAt(settings, motion, time), box: BOX }).shapes.map(
					({ points, fill, stroke }) => {
						const { dashOffset, dashLength, dashGap, ...line } = stroke;
						const marched = Math.round((dashOffset % (dashLength + dashGap)) * 1000) + 0;
						const places = points.map(({ x, y }) => [Math.round(x * 100), Math.round(y * 100)]);

						return JSON.stringify([places, fill, line, marched]);
					},
				);
			expect(drawnAt(4), preset.id).toEqual(drawnAt(0));
			expect(drawnAt(1.1), preset.id).not.toEqual(drawnAt(0));
		}

		const march = PATTERN_MOTIONS.find((one) => one.id === "march");
		expect(march?.whyOff({ ...settings, lineStyle: "solid" })).toMatch(/dashed/);
		// Cells that always fill the picture can only jump from one count to the next.
		const breathe = PATTERN_MOTIONS.find((one) => one.id === "breathe");
		const industrial = startingSettingsOf("nuIndustrial");
		expect(breathe?.whyOff({ ...industrial, variant: "panels" })).toMatch(/fill the picture/);
		expect(breathe?.whyOff({ ...industrial, variant: "poster" })).toBeNull();
		// Its colors all turn, so two are enough, where a backdrop that stays needs a third.
		const cycle = PATTERN_MOTIONS.find((one) => one.id === "cycle");
		const colors = ["#ffffff", "#000000"];
		expect(cycle?.whyOff({ ...industrial, colors })).toBeNull();
		expect(cycle?.whyOff({ ...industrial, colors, kind: "bubbles" })).toMatch(/more colors/);
		const weave = startingSettingsOf("weave");
		expect(cycle?.whyOff(weave)).toBeNull();
		expect(cycle?.whyOff({ ...weave, colors: colors.slice(0, 2) })).toMatch(/more colors/);
		expect(cycle?.hintOf?.(weave)).toMatch(/strand/);
		// Only a light or a streak has anywhere to go along them.
		const flow = PATTERN_MOTIONS.find((one) => one.id === "flow");
		const [shine] = weave.weave.shines;
		const [streak] = weave.weave.streaks;
		const dull = { ...weave.weave, shines: [{ ...shine, strength: 0 }] };
		expect(flow?.whyOff(weave)).toBeNull();
		expect(flow?.whyOff({ ...weave, weave: dull })).toMatch(/Shine or Streaks/);
		const streaked = (speed: number) => ({
			...weave,
			weave: { ...dull, streaks: [{ ...streak, share: 0.5, speed }] },
		});
		expect(flow?.whyOff(streaked(2))).toBeNull();
		expect(flow?.whyOff(streaked(0))).toMatch(/Shine or Streaks/);
		// Its many edges flicker in a turn as quick as other kinds take.
		const turn = PATTERN_MOTIONS.find((one) => one.id === "turn");
		expect(turn?.lengthFor?.(weave)).toBe(30);
		expect(turn?.lengthFor?.(settings)).toBeNull();

		if (!march) {
			throw new Error("No March");
		}

		const longer = withDuration(withPreset(STILL, settings, march, { speed: 1, amount: 0 }), 8);
		expect(longer.tracks[0].keys.at(-1)?.time).toBe(8);
		// A longer loop keeps it the same preset, still on.
		expect(presetsOn(settings, longer).get("march")).toEqual({ speed: 1, amount: 0 });
	});

	it("turn whatever the angle turns: a tiling's gradient too, but not its mixed or radial colors", () => {
		const turn = PATTERN_MOTIONS.find((one) => one.id === "turn");
		const cubes = { ...DEFAULT_PATTERN, kind: "cubes", coloring: "gradient" } as TPattern;

		for (const gradientShape of ["linear", "conic", "spiral"] as const) {
			expect(turn?.whyOff({ ...cubes, gradientShape }), gradientShape).toBeNull();
		}

		expect(turn?.whyOff({ ...cubes, gradientShape: "radial" })).toMatch(/radial/);
		expect(turn?.whyOff({ ...cubes, coloring: "palette" })).toMatch(/Coloring/);
		expect(turn?.whyOff({ ...cubes, kind: "contours" })).toMatch(/no angle/);
		expect(turn?.whyOff({ ...cubes, colors: ["#ff0000"] })).toMatch(/only one/);
		expect(turn?.hintOf?.(cubes)).toMatch(/colors/);
	});

	// A test to a kind, since drawing them all takes a slow machine longer than one test may.
	it.each(PATTERN_KINDS.map((kind) => [kind.name, kind] as const))(
		"turn %s only where it changes something",
		(_, kind) => {
			const turn = PATTERN_MOTIONS.find((one) => one.id === "turn");

			if (kind.growsAnew) {
				// Every angle is another picture there, so a turn would flicker: it's off, and says so.
				expect(turn?.whyOff(startingSettingsOf(kind.id))).toMatch(/another way/);

				return;
			}

			const changes: Partial<TPattern>[] = [
				{},
				{ colors: ["#000000", "#ffffff"] },
				{ lineColor: "#00ff00" },
				{ coloring: "palette" },
				{ gradientShape: "radial" },
			];
			const [first, ...others] = kind.variants?.map((one) => one.value) ?? [undefined];

			// How it's colored tells a kind's styles apart nowhere, so one of them is asked it all.
			for (const [variant, asked] of [
				[first, changes] as const,
				...others.map((other) => [other, changes.slice(0, 1)] as const),
			]) {
				for (const change of asked) {
					const start = startingSettingsOf(kind.id);
					const settings = {
						...start,
						...(variant ? { variant } : {}),
						heat: {
							...start.heat,
							pathCount: 12,
							specks: [{ ...start.heat.specks[0], count: 40 }],
						},
						...(kind.id === "ridgelines" && { count: 6 }),
						...(kind.id === "engraving" && { size: 16 }),
						...change,
					} as TPattern;
					const drawnAt = (angle: number) =>
						JSON.stringify(
							makePattern({ ...settings, angle, box: BOX }).shapes.map((shape) => [
								shape.points.map((point) => [point.x, point.y]),
								shape.stroke.paint,
								shape.fill,
							]),
						);
					expect(
						turn?.whyOff(settings) === null,
						`${kind.id} ${variant ?? ""} ${JSON.stringify(change)}`,
					).toBe(drawnAt(0) !== drawnAt(37));
				}
			}
		},
		20_000,
	);

	it("stack: several presets at once, each with its own speed and amount, read back from their keyframes", () => {
		const settings = {
			...DEFAULT_PATTERN,
			kind: "contours",
			hasLines: true,
			lineStyle: "dashed",
			lineWidth: 2,
		} as TPattern;
		const byId = (id: string) => {
			const found = PATTERN_MOTIONS.find((one) => one.id === id);

			if (!found) {
				throw new Error(id);
			}

			return found;
		};
		let motion = withPreset(STILL, settings, byId("march"), { speed: 3, amount: 0 });
		motion = withPreset(motion, settings, byId("cycle"), { speed: 1, amount: 0 });
		motion = withPreset(motion, settings, byId("pulse"), { speed: 2, amount: 2 });
		const on = presetsOn(settings, motion);
		expect(on.get("march")).toEqual({ speed: 3, amount: 0 });
		expect(on.get("cycle")?.speed).toBe(1);
		expect(on.get("pulse")).toEqual({ speed: 2, amount: 2 });
		expect(hasOwnKeys(settings, motion)).toBe(false);
		const pulse = motion.tracks.find((track) => track.property === "lineWidth");
		expect(pulse?.keys.map((key) => key.value)).toEqual([2, 4, 2, 4, 2]);
		motion = withPreset(motion, settings, byId("march"), null);
		expect([...presetsOn(settings, motion).keys()].sort()).toEqual(["cycle", "pulse"]);
		// A keyframe of someone's own isn't a preset's.
		const own = { ...motion, tracks: [...motion.tracks, { property: "size", keys: [] }] };
		expect(hasOwnKeys(settings, own)).toBe(true);
		expect(
			presetsOn(
				{ ...settings, fieldShiftReach: 0.4 },
				withPreset(STILL, settings, byId("drift"), { speed: 1, amount: 40 }),
			).get("drift"),
		).toEqual({ speed: 1, amount: 40 });
	});
});

describe("speeds under once round", () => {
	const presetOf = (id: string) =>
		PATTERN_MOTIONS.find((one) => one.id === id) ?? PATTERN_MOTIONS[0];
	const contours = {
		...DEFAULT_PATTERN,
		kind: "contours",
		hasLines: true,
		lineStyle: "dashed",
	} as TPattern;
	const moving = {
		...contours,
		finishes: [newFinish([], "grain"), newFinish([], "glass")],
	} as TPattern;

	it("come back to where they set out, never as quick as once round, and are read back", () => {
		for (const id of ["march", "cycle", "drift", "grain", "glass"]) {
			const preset = presetOf(id);
			const { amount } = startingTune(preset, moving);

			for (const duration of [3, 4, 7.5]) {
				const quickestAt = (speed: number) => {
					const motion = withPreset({ duration, tracks: [] }, moving, preset, { speed, amount });
					const [{ property }] = motion.tracks;
					const at = (share: number) =>
						settingValue(settingsAt(moving, motion, share * duration), property) as number;
					const steps = Array.from({ length: 101 }, (_, step) => at(step / 100));
					const named = `${id} ${speed} in ${duration}`;
					expect(presetsOn(moving, motion).get(id), named).toEqual({ speed, amount });
					expect(hasOwnKeys(moving, motion), named).toBe(false);
					const gone = steps[100] - steps[0];
					expect(gone - Math.round(gone), named).toBeCloseTo(0, 6);

					return Math.max(...steps.slice(1).map((value, step) => Math.abs(value - steps[step])));
				};
				const paces = PRESET_SPEEDS.map(quickestAt);
				expect(paces, id).toEqual([...paces].sort((one, other) => one - other));
				expect(new Set(paces.map((pace) => pace.toFixed(6))).size, id).toBe(paces.length);
			}
		}
	});

	it("aren't for what would go backwards, nor for what goes out and back already", () => {
		const flow = presetOf("flow");
		expect(whyNoSlower(flow, startingSettingsOf("weave"))).toBeNull();
		const city = startingSettingsOf("isometricCity");
		expect(whyNoSlower(flow, city)).toMatch(/only goes forward/);
		expect(whyNoSlower(presetOf("breathe"), contours)).toMatch(/out and back/);
		// Slowed on one kind, it's at once round on another that can't be.
		const weave = startingSettingsOf("weave");
		const slow = withPreset(STILL, weave, flow, { speed: 0.5, amount: 0 });
		expect(presetsOn(weave, slow).get("flow")?.speed).toBe(0.5);
		expect(presetsOn(city, motionAfterThrow(slow, weave, city, true)).get("flow")?.speed).toBe(1);
	});
});

describe("Flow drifting", () => {
	it("bends the lines laid out at rest: none drops out or changes color, and a whole turn is the picture at rest", () => {
		const settings = {
			...DEFAULT_PATTERN,
			kind: "flow",
			seed: 7,
			size: 20,
			colors: ["#000000", "#111111", "#222222", "#333333"],
			box: { minX: 0, minY: 0, maxX: 600, maxY: 400 },
		} as TPattern;
		const at = (fieldShift: number) => makePattern({ ...settings, fieldShift }).shapes;
		const pointsOf = (shapes: ReturnType<typeof at>) =>
			JSON.stringify(shapes.map((shape) => shape.points.map((point) => [point.x, point.y])));
		expect(pointsOf(at(1))).toBe(pointsOf(at(0)));
		// Each color keeps its shape a moment on, its lines moved.
		const rest = at(0);
		const moved = at(0.01);
		expect(moved.map((shape) => shape.name)).toEqual(rest.map((shape) => shape.name));
		expect(pointsOf(moved)).not.toBe(pointsOf(rest));
	});
});

describe("stopping a setting", () => {
	it("a diamond that leaves one keyframe stops the setting there, holding that keyframe's value", () => {
		const settings = { ...DEFAULT_PATTERN, size: 40 };
		const keys = [
			{ id: "a", time: 0, value: 50, ease: "linear" as const },
			{ id: "b", time: 2, value: 80, ease: "linear" as const },
		];
		const motion = { duration: 4, tracks: [{ property: "size", keys }] };
		// The keyframe at 2 s taken away leaves the one at 0: the size stops at 50.
		const shown = settingsAt(settings, motion, 2);
		const clicked = withKeyClicked(settings, motion, shown, "size", 2);
		expect(clicked.motion.tracks).toEqual([]);
		expect(clicked.settings.size).toBe(50);
		// With more left, it's a keyframe taken away and nothing else.
		const three = {
			...motion,
			tracks: [{ property: "size", keys: [...keys, { ...keys[0], id: "c", time: 4 }] }],
		};
		const fewer = withKeyClicked(settings, three, settingsAt(settings, three, 2), "size", 2);
		expect(fewer.motion.tracks[0].keys).toHaveLength(2);
		expect(fewer.settings).toBe(settings);
	});

	it("a first keyframe stays, a second one makes it move, and the only one taken away holds its value", () => {
		const settings = { ...DEFAULT_PATTERN, size: 40 };
		const still = { duration: 4, tracks: [] };
		const first = withKeyClicked(settings, still, settings, "size", 0);
		expect(first.motion.tracks).toMatchObject([
			{ property: "size", keys: [{ time: 0, value: 40 }] },
		]);
		expect(first.settings).toBe(settings);
		const later = { ...settingsAt(settings, first.motion, 2), size: 90 };
		const second = withKeyClicked(settings, first.motion, later, "size", 2);
		expect(second.motion.tracks[0].keys.map((key) => key.value)).toEqual([40, 90]);
		expect(settingsAt(settings, second.motion, 1).size).toBeGreaterThan(40);
		const track = {
			...first.motion.tracks[0],
			keys: [{ ...first.motion.tracks[0].keys[0], value: 70 }],
		};
		const alone = { ...first.motion, tracks: [track] };
		const none = withKeyClicked(settings, alone, settingsAt(settings, alone, 0), "size", 0);
		expect(none.motion.tracks).toEqual([]);
		expect(none.settings.size).toBe(70);
	});
});

describe("a throw keeps the presets", () => {
	const before = {
		...DEFAULT_PATTERN,
		kind: "contours" as const,
		size: 60,
		lineStyle: "dashed" as const,
	};
	const presetOf = (id: string) =>
		PATTERN_MOTIONS.find((one) => one.id === id) ?? PATTERN_MOTIONS[0];
	const own = (property: string, from: number, to: number) => ({
		property,
		keys: [
			{ id: `${property}-a`, time: 0, value: from, ease: "linear" as const },
			{ id: `${property}-b`, time: 2, value: to, ease: "linear" as const },
		],
	});
	const motion = [presetOf("march"), presetOf("breathe")].reduce<TPatternMotion>(
		(next, preset) =>
			withPreset(next, before, preset, { ...startingTune(preset, before), speed: 2 }),
		{ duration: 4, tracks: [own("count", 8, 20), own("lineWidth", 1, 3)] },
	);

	it("drops one's own keyframes on Randomize, keeping each preset that can move the new pattern", () => {
		const after = { ...before, kind: "stripes" as const, size: 30 };
		const kept = motionAfterThrow(motion, before, after, false);
		// Stripes have no dashed lines to march; Breathe is made again round the new size.
		expect([...presetsOn(after, kept).keys()]).toEqual(["breathe"]);
		expect(presetsOn(after, kept).get("breathe")?.speed).toBe(2);
		expect(hasOwnKeys(after, kept)).toBe(false);
	});

	it("keeps one's own keyframes on Remix only where it left the setting as it was", () => {
		const after = { ...before, count: 12 };
		const kept = motionAfterThrow(motion, before, after, true);
		expect(kept.tracks.map((track) => track.property).sort()).toEqual(
			["lineDashOffset", "lineWidth", "size"].sort(),
		);
		expect([...presetsOn(after, kept).keys()].sort()).toEqual(["breathe", "march"]);
	});

	it("leaves a setting with keyframes of one's own to them when a mood is moved, and moves the rest", () => {
		const after = { ...before, count: 30, size: 25, lineWidth: 2 };
		const kept = withMovedKept(motion, before, after);
		expect([kept.settings.count, kept.settings.lineWidth]).toEqual([
			before.count,
			before.lineWidth,
		]);
		expect(kept.settings.size).toBe(25);
		expect(hasOwnKeys(kept.settings, kept.motion)).toBe(true);
		expect(kept.motion.tracks).toHaveLength(motion.tracks.length);
		expect([...presetsOn(kept.settings, kept.motion).keys()].sort()).toEqual(["breathe", "march"]);
	});
});
