import { describe, expect, it } from "vitest";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { indexShape, polygonsOfSurface, topologyOf } from "#/doc/geometry/topology";
import { newDoc } from "#/doc/makers";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { makePattern } from "#/doc/patterns/makePattern";
import { randomPattern } from "#/doc/patterns/random";
import { cross, type TVec } from "#/lib/math";

import { PATTERN_MOTIONS } from "../motion/presets";
import type { TPattern } from "../patternSchema";

import { isRepeating, repeatFitOf, whyNoRepeat } from "./repeats";
import { colorsAcross, gapFault, seamFault, sheetFault } from "./seamTesting";
import { stepped, type TRepeatLayout, wayIntoTile, wrapOf } from "./wrap";

const LAYOUTS: TRepeatLayout[] = ["straight", "halfDrop", "brick"];
const COLORS = ["#1b1b3a", "#f15bb5", "#fee440", "#00bbf9", "#00f5d4", "#ff7f11"];
const COLORINGS = ["gradient", "tiled", "palette", "facets"] as const;
const LINE_STYLES = ["solid", "dashed", "dotted"] as const;

/** What lies on nothing of its own, so what it's laid over shows between its marks. */
const SEE_THROUGH: TPattern["kind"][] = ["bubbles", "dots"];

/** All of it takes minutes: `EVERY_SEAM=1 pnpm vitest run src/doc/patterns/shared/repeats.test.ts`. */
const isThorough = !!process.env.EVERY_SEAM;

/** Every setting that a motion moves, part of the way through its loop. */
const MOVED = { fieldShift: 0.37, colorOffset: 0.3, lineDashOffset: 0.4, lineWidth: 2.7 };

const boxOf = (x: number, y: number, width: number, height: number) => ({
	minX: x,
	minY: y,
	maxX: x + width,
	maxY: y + height,
});

/** Settings that differ in all that matters to a seam: sizes, angles, colorings, lines, motion. */
const variedSettings = (kind: TPattern["kind"], variant: string): TPattern[] =>
	(
		[
			// seed, size, stray, count, angle, colors, the tile
			[1, 40, 0.3, 6, 30, 3, boxOf(0, 0, 256, 192)],
			[7, 23, 0.8, 9, -45, 2, boxOf(10, -20, 200, 250)],
			[23, 61, 0, 3, 12, 5, boxOf(0, 0, 160, 160)],
			[4, 31, 0.5, 5, 100, 4, boxOf(-7.5, 3.25, 191, 233)],
		] as const
	).map(([seed, size, stray, count, angle, colorCount, box], i) => ({
		...DEFAULT_PATTERN,
		kind,
		variant,
		box,
		seed,
		size,
		stray,
		count,
		angle,
		coloring: COLORINGS[i],
		gradientShape: i === 0 ? "radial" : "linear",
		colors: COLORS.slice(0, colorCount),
		hasLines: i !== 2,
		lineStyle: LINE_STYLES[i % 3],
		lineWidth: 3,
		lineColor: null,
		repeats: true,
		...(i % 2 === 1 && MOVED),
	}));

const drawn = (options: TPattern, shown?: TPattern["box"]) =>
	colorsAcross(
		buildDisplayList(newDoc({ width: 256, height: 256, ...makePattern(options, shown) }), 0),
	);

/** Where a pattern's tile doesn't join, doesn't match the sheet it's part of, or has a gap. */
const faultOf = (options: TPattern) => {
	const { box } = options;
	const wrap = wrapOf(box, options.repeatLayout);
	const tile = drawn(options);
	const far = boxOf(box.minX + 90, box.minY + 70, box.maxX - box.minX, box.maxY - box.minY);

	return (
		seamFault(tile, wrap) ??
		(SEE_THROUGH.includes(options.kind) ? null : gapFault(tile, wrap)) ??
		sheetFault(tile, drawn(options, far), wrap, far)
	);
};

const REPEATING = PATTERN_KINDS.filter(({ id }) => whyNoRepeat({ kind: id }) === null);
const stylesOf = ({ id, variants }: (typeof PATTERN_KINDS)[number]) =>
	(variants?.map(({ value }) => value) ?? ["default"]).filter(
		(variant) => whyNoRepeat({ kind: id, variant }) === null,
	);

/** What Randomize throws for a kind, on a tile of some size or other and at some moment of its motion. */
const thrownOn = (seed: number, kind: TPattern["kind"]): TPattern => {
	const thrown = { ...DEFAULT_PATTERN, ...randomPattern(seed, kind) };

	return {
		...thrown,
		box: boxOf(0, 0, 120 + ((seed * 37) % 300), 120 + ((seed * 53) % 260)),
		size: Math.max(thrown.size * 0.4, 12),
		repeats: true,
		repeatLayout: LAYOUTS[seed % 3],
		...(seed % 2 === 1 && {
			fieldShift: (seed % 17) / 17,
			fieldShiftReach: 0.6,
			colorOffset: (seed % 7) / 7,
			lineDashOffset: (seed % 5) / 5,
		}),
	};
};

/** Throws whose tiles didn't join once: a side right on the edge of where it was looked for, and such. */
const ONCE_AT_FAULT: [TPattern["kind"], number][] = [
	["bricks", 6],
	["herringbone", 37],
	["contours", 5],
	["contours", 37],
];

describe("a tile that repeats", () => {
	for (const kind of REPEATING) {
		for (const variant of stylesOf(kind)) {
			it(`joins its copies: ${kind.name}, ${variant}`, { timeout: 120_000 }, () => {
				const faults = LAYOUTS.flatMap((repeatLayout, layout) =>
					variedSettings(kind.id, variant)
						// Each of them with one layout, unless all of it is asked for.
						.filter((_, i) => isThorough || i % 3 === layout)
						.flatMap((settings) => {
							const fault = faultOf({ ...settings, repeatLayout });

							return fault ? [`${repeatLayout}, seed ${settings.seed}: ${fault}`] : [];
						}),
				);
				expect(faults).toEqual([]);
			});
		}
	}

	it("joins its copies whatever is thrown", { timeout: isThorough ? 1_800_000 : 120_000 }, () => {
		// One each, but for those that have theirs in the list above.
		const kinds = REPEATING.filter(
			({ id }) => isThorough || !ONCE_AT_FAULT.some(([kind]) => kind === id),
		);
		const throws = kinds.flatMap(({ id }) =>
			Array.from({ length: isThorough ? 60 : 1 }, (_, i): [typeof id, number] => [id, 101 + i]),
		);
		const faults = [...ONCE_AT_FAULT, ...throws].flatMap(([kind, seed]) => {
			const options = thrownOn(seed, kind);
			const fault = isRepeating(options) && faultOf(options);

			return fault ? [`${kind}, seed ${seed}: ${fault}`] : [];
		});
		expect(faults).toEqual([]);
	});

	it("is told apart from one cut at its box", () => {
		for (const kind of ["cells", "waves", "contours", "hexagons"] as const) {
			const [options] = variedSettings(kind, "default");
			// Without its lines, which run along the box's edge where cells are cut there.
			const cut = { ...options, repeats: false, hasLines: false };
			expect(seamFault(drawn(cut), wrapOf(cut.box, "straight")), kind).not.toBeNull();
		}
	});

	it("has every cell of a tiling once, none over another", { timeout: 60_000 }, () => {
		// Stripes have no cell that's the tile's own: each runs on over the sheet without end.
		const tilings = REPEATING.filter(({ family, id }) => family === "mesh" && id !== "stripes");

		for (const kind of tilings) {
			for (const variant of stylesOf(kind)) {
				for (const repeatLayout of LAYOUTS) {
					const [settings] = variedSettings(kind.id, variant);
					const options = { ...settings, repeatLayout };
					const wrap = wrapOf(options.box, repeatLayout);
					const mesh = makePattern(options).shapes.find(
						({ surfaces }) => surfaces && Object.keys(surfaces).length > 0,
					);

					if (!mesh) {
						throw new Error(`${kind.id} drew no cells`);
					}

					const index = indexShape(mesh);
					const whole = topologyOf(mesh).surfaces.reduce((sum, surface) => {
						const [cell] = polygonsOfSurface(surface, index);
						const middle: TVec = [
							cell.reduce((all, [x]) => all + x, 0) / cell.length,
							cell.reduce((all, [, y]) => all + y, 0) / cell.length,
						];
						const isOwn = wayIntoTile(wrap, middle).every((way) => way === 0);
						const area = cell.reduce(
							(all, at, i) => all + cross(at, cell[(i + 1) % cell.length]),
							0,
						);

						return isOwn ? sum + Math.abs(area) / 2 : sum;
					}, 0);
					const { minX, minY, maxX, maxY } = options.box;
					expect(
						whole / ((maxX - minX) * (maxY - minY)),
						`${kind.id} ${variant} ${repeatLayout}`,
					).toBeCloseTo(1, 3);
				}
			}
		}
	});

	it("is laid as its layout says", () => {
		const box = boxOf(0, 0, 100, 60);
		const nextTo = (layout: TRepeatLayout) => [
			stepped(wrapOf(box, layout), 1, 0),
			stepped(wrapOf(box, layout), 0, 1),
		];
		expect(nextTo("straight")).toEqual([
			[100, 0],
			[0, 60],
		]);
		expect(nextTo("halfDrop")).toEqual([
			[100, 30],
			[0, 60],
		]);
		expect(nextTo("brick")).toEqual([
			[100, 0],
			[50, 60],
		]);
	});
});

describe("Repeats", () => {
	it("says why for every kind that can't", () => {
		for (const { id, name, variants } of PATTERN_KINDS) {
			for (const variant of variants?.map(({ value }) => value) ?? [undefined]) {
				const whyNot = whyNoRepeat({ kind: id, variant });
				expect(whyNot === null || /^[A-Z].*\.$/.test(whyNot), `${name}: ${whyNot}`).toBe(true);
				expect(isRepeating({ kind: id, variant, repeats: true })).toBe(whyNot === null);
			}
		}

		expect(whyNoRepeat({ kind: "penrose" })).toBe("Penrose tiles never repeat.");
	});

	it("changes nothing while it's off, or on a kind that can't", () => {
		const settings = { ...DEFAULT_PATTERN, box: boxOf(0, 0, 200, 150), seed: 3 };
		const shapesOf = (patch: Partial<TPattern>) =>
			makePattern({ ...settings, ...patch }).shapes.map(({ points, fill, stroke }) => [
				points.map(({ x, y }) => [x, y]),
				fill,
				stroke,
			]);
		expect(shapesOf({ repeatLayout: "brick" })).toEqual(shapesOf({}));
		expect(shapesOf({ kind: "penrose", repeats: true })).toEqual(shapesOf({ kind: "penrose" }));
	});

	it("says the size, count and angle its cells come out at", () => {
		const settings = { ...DEFAULT_PATTERN, box: boxOf(0, 0, 256, 256), repeats: true, stray: 0 };
		expect(repeatFitOf({ ...settings, kind: "squares", size: 40 })?.size?.[0]).toBeCloseTo(256 / 6);
		expect(repeatFitOf({ ...settings, kind: "waves", count: 5, repeatLayout: "halfDrop" })).toEqual(
			expect.objectContaining({ count: 6 }),
		);
		const stripes = repeatFitOf({ ...settings, kind: "stripes", angle: 40, size: 30 });
		expect(Math.abs((stripes?.angle ?? 0) % 45)).toBeCloseTo(0);
		expect(repeatFitOf({ ...settings, repeats: false })).toBeNull();
	});

	it("keeps no motion on that would open its seams", () => {
		const settings = { ...DEFAULT_PATTERN, repeats: true, kind: "squares" as const, size: 40 };
		const whyOff = (id: string, patch = {}) =>
			PATTERN_MOTIONS.find((motion) => motion.id === id)?.whyOff({ ...settings, ...patch });
		expect(whyOff("breathe")).toBeTruthy();
		expect(whyOff("breathe", { repeats: false })).toBeNull();
		expect(whyOff("breathe", { kind: "bubbles" })).toBeNull();
		expect(whyOff("turn", { kind: "herringbone" })).toBeTruthy();
		expect(whyOff("cycle")).toBeNull();
	});
});
