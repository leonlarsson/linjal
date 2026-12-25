import { describe, expect, it } from "vitest";

import {
	ownPatch,
	ownSettingsOf,
	placedListsOf,
	SCREEN_PICTURE_SETTINGS,
	type TOwnSetting,
} from "./patternOwnSettings";
import { MOST_SCREEN_STROKES, screenMarks } from "./patternScanlines";
import { newPicture, picturesIn, withScanlinesStyle } from "./patternScanlinesLook";
import {
	makePattern,
	patternKindOf,
	randomPattern,
	startingSettingsOf,
	type TPatternOptions,
	withOwnListsOf,
} from "./patterns";
import {
	MOST_SCANLINES_PICTURES,
	SCANLINES_PICTURES,
	ScanlinesBandSchema,
	ScanlinesFaultSchema,
	ScanlinesPictureSchema,
	ScanlinesSchema,
	type TPattern,
} from "./schema";

const BOX = { minX: 0, minY: 0, maxX: 480, maxY: 270 };

type TSettings = Omit<TPatternOptions, "box">;

/** A lit ball: every brightness there is. */
const BALL = ScanlinesPictureSchema.parse({ id: "p1", picture: "ball", size: 0.9 });

const screenOf = (
	own: Partial<TPattern["scanlines"]> = {},
	rest: Partial<TSettings> = {},
): TSettings => {
	const start = startingSettingsOf("scanlines");
	return { ...start, size: 24, ...rest, scanlines: { ...start.scanlines, ...own } };
};

/** What settings draw, as one text: the same for two that draw alike. */
const drawn = (settings: TSettings) => JSON.stringify(screenMarks({ ...settings, box: BOX }));

/** What its field could give it, from one end to the other. */
const valuesOf = <T>(one: TOwnSetting<T>) =>
	one.type === "choice"
		? one.options.map(({ value }) => value)
		: one.type === "number"
			? [0, 0.37, 0.5, 1]
					.map((share) => one.min + (one.max - one.min) * share)
					.map((value) =>
						Number.isInteger(one.step) ? Math.round(value) / (one.by ?? 1) : value / (one.by ?? 1),
					)
			: one.type === "switch"
				? [true, false]
				: [];

/** All of a screen there can be, each thing of it as fine or as many as the format takes. */
const CROWDED: Partial<TPattern["scanlines"]> = {
	dealsPictures: false,
	pictures: Array.from({ length: MOST_SCANLINES_PICTURES }, (_, i) =>
		ScanlinesPictureSchema.parse({
			id: `p${i}`,
			picture: SCANLINES_PICTURES[i % SCANLINES_PICTURES.length],
			size: 4,
			stretch: 10,
			count: 40,
		}),
	),
	bands: Array.from({ length: 8 }, (_, i) => ScanlinesBandSchema.parse({ id: `b${i}` })),
	faults: Array.from({ length: 8 }, (_, i) => ScanlinesFaultSchema.parse({ id: `f${i}` })),
	cellWidth: 0.12,
	noiseStrength: 1,
	screenGlow: 1,
	lightSteps: 16,
};

describe("Scanlines", () => {
	it.each([
		["side by side", { noiseStrength: 0.4, bands: [ScanlinesBandSchema.parse({ id: "b1" })] }],
		[
			"one under another, in pixels",
			{
				strokeLayout: "over",
				pixelWidth: 3,
				faults: [ScanlinesFaultSchema.parse({ id: "f1", slide: 0.2 })],
			},
		],
	] as const)("each setting changes what's drawn, or says why not: %s", (_, own) => {
		const base = screenOf({ dealsPictures: false, pictures: [BALL], ...own } as object, {
			size: 24,
		});
		const now = drawn(base);
		const bad = ownSettingsOf("scanlines").filter((one) => {
			if (one.isLeftOut?.(base)) {
				return false;
			}
			const changes = valuesOf(one).some(
				(value) => drawn({ ...base, ...ownPatch(base, one.path, value) }) !== now,
			);
			return changes === ((one.whyOff?.(base) ?? null) !== null);
		});
		expect(bad.map(({ path }) => path)).toEqual([]);
	});

	it.each(SCANLINES_PICTURES)(
		"each setting of a picture changes it, or isn't shown: %s",
		(what) => {
			const settings = screenOf({}, { flowShift: 0.13, size: 8 });
			const plain = { ...newPicture(settings, "p1", what), x: 0.45, y: 0.55, size: 0.6 };
			const held = (picture: typeof plain) =>
				drawn({
					...settings,
					scanlines: {
						...settings.scanlines,
						dealsPictures: false,
						pictures: [
							ScanlinesPictureSchema.parse({ id: "p0", picture: "bars", size: 1, stretch: 2 }),
							picture,
						],
					},
				});
			const now = held(plain);
			const bad = SCREEN_PICTURE_SETTINGS.filter((one) => {
				if (one.isLeftOut?.(plain) || one.type === "color") {
					return false;
				}
				const changes = valuesOf(one).some(
					(value) => held({ ...plain, [one.path]: value }) !== now,
				);
				return changes === ((one.whyOff?.(plain) ?? null) !== null);
			});
			expect(bad.map(({ path, name }) => `${path} (${name})`)).toEqual([]);
		},
	);

	it.each([
		["wide", 1920, 1080],
		["a strip", 8000, 16],
		["a column", 16, 8000],
		["the largest", 8000, 8000],
	])("no link asks for more strokes than there may be: %s", (_, width, height) => {
		const box = { minX: 0, minY: 0, maxX: width, maxY: height };
		const lots = screenMarks({ ...screenOf(CROWDED, { size: 1 }), box });
		const layers = new Map<string, number>();
		for (const { name, spots } of lots) {
			layers.set(name, (layers.get(name) ?? 0) + spots.length / 2);
		}
		expect(layers.get("Strokes")).toBeGreaterThan(0);
		expect(layers.get("Strokes")).toBeLessThanOrEqual(MOST_SCREEN_STROKES * 1.05);
	});

	it("has the same shapes in the same order all through a loop", () => {
		for (const { value } of patternKindOf("scanlines").variants ?? []) {
			const settings = withScanlinesStyle(screenOf(), value);
			const namesAt = (at: number) =>
				makePattern({
					...settings,
					box: BOX,
					flowShift: at,
					scanlines: { ...settings.scanlines, rollShift: at, faultShift: at, flickerShift: at },
				}).shapes.map(({ name, dots }) => `${name} ${dots.size} ${dots.color}`);
			const start = namesAt(0);
			for (const at of [0.2, 0.55, 0.9]) {
				expect(namesAt(at)).toEqual(start);
			}
		}
	});

	it.each(["flowShift", "rollShift", "faultShift", "flickerShift"])(
		"is back where it was after a whole %s, and not halfway",
		(shift) => {
			const settings = screenOf({
				dealsPictures: false,
				pictures: SCANLINES_PICTURES.map((picture, i) =>
					ScanlinesPictureSchema.parse({ id: `p${i}`, picture, x: (i % 7) / 7, y: i / 23 }),
				),
				noiseStrength: 0.4,
				bands: [ScanlinesBandSchema.parse({ id: "b1" })],
				faults: [ScanlinesFaultSchema.parse({ id: "f1", tear: 1 })],
				ghosts: ScanlinesSchema.shape.ghosts.parse([{ id: "g1", lag: 0.3 }]),
			});
			const at = (value: number) =>
				drawn(
					shift === "flowShift"
						? { ...settings, flowShift: value }
						: { ...settings, scanlines: { ...settings.scanlines, [shift]: value } },
				);
			expect(at(1)).toBe(at(0));
			expect(at(0.4)).not.toBe(at(0));
		},
	);

	it("a throw keeps the pictures somebody put on, and deals others until then", () => {
		const dealt = screenOf();
		const [list] = placedListsOf(dealt, { width: 480, height: 270 });
		const [first] = picturesIn(dealt);
		const own = { ...dealt, ...list.withMoved(first.id, 0.25, 0.75) };
		const thrown = withOwnListsOf(own, randomPattern(8, "scanlines"));
		expect(picturesIn(thrown)).toEqual(picturesIn(own));
		expect(picturesIn(own)[0]).toMatchObject({ x: 0.25, y: 0.75 });
		expect(withOwnListsOf(dealt, randomPattern(8, "scanlines")).scanlines.dealsPictures).toBe(true);
	});

	it("a picture's size follows its handle, on any shape of screen", () => {
		for (const size of [
			{ width: 1920, height: 1080 },
			{ width: 1080, height: 1920 },
		]) {
			const settings = screenOf();
			const [list] = placedListsOf(settings, size);
			const [one] = list.items;
			const { withTip } = list;
			expect(one.tipIn).toBeDefined();
			const pulled = { ...settings, ...withTip?.(one.id, size, one.y - 0.2) };
			const [after] = placedListsOf(pulled, size)[0].items;
			expect(after.tipIn?.(size)).toBeCloseTo(one.y - 0.2, 2);
		}
	});

	it("another style brings its screen along, and leaves what somebody changed", () => {
		const start = screenOf({ heat: 0.9 }, { size: 100 });
		const dots = withScanlinesStyle(start, "dots");
		expect(dots.scanlines.strokeLayout).toBe("over");
		expect(dots.scanlines.heat).toBe(0.9);
		expect(dots.size).toBe(12);
		const back = withScanlinesStyle(dots, "closeup");
		expect(back.scanlines).toEqual(start.scanlines);
		expect(back.size).toBe(100);
	});
});
