import { describe, expect, it } from "vitest";

import { ownPatch, ownSettingsOf, placedListsOf } from "./patternOwnSettings";
import type { TPatternOptions } from "./patternParts";
import { thingsIn } from "./patternPixelDealt";
import { paintPixelLand, standsOf } from "./patternPixelLand";
import { screenPlaceOf } from "./patternPixelScreen";
import { LAND_STYLES } from "./patternPixelThings";
import {
	DEFAULT_PATTERN,
	makePattern,
	PATTERN_KINDS,
	randomPattern,
	startingSettingsOf,
	withKind,
	withOwnListsOf,
} from "./patterns";

const boxOf = (width: number, height: number) => ({ minX: 0, minY: 0, maxX: width, maxY: height });
const land: TPatternOptions = {
	...DEFAULT_PATTERN,
	...startingSettingsOf("pixelLand"),
	size: 6,
	box: boxOf(960, 540),
};
const picture = (options: TPatternOptions) => {
	const { pixels, palette } = paintPixelLand(options);
	return Array.from(pixels, (color) => palette.colors[color]).join("");
};
const placed = (options: TPatternOptions) => {
	const [list] = placedListsOf(options);
	return list;
};

describe("a Pixel land", () => {
	it("is the same every time, and another for another seed", () => {
		expect(picture(land)).toBe(picture(land));
		expect(picture({ ...land, seed: 2 })).not.toBe(picture(land));
	});

	it("is drawn in its own colors alone, a shape or fewer to each, on whole px", () => {
		for (const box of [land.box, boxOf(1001, 617), boxOf(389, 843)]) {
			const { shapes } = makePattern({ ...land, box });
			expect(shapes.length).toBeLessThanOrEqual(land.colors.length + 1);
			for (const { points, stroke } of shapes.slice(1)) {
				expect(land.colors).toContain((stroke.paint as { color: string }).color);
				expect(points.every(({ x, y }) => Number.isInteger(x * 2) && Number.isInteger(y * 2))).toBe(
					true,
				);
				expect(points.every(({ x }) => x >= box.minX && x <= box.maxX)).toBe(true);
			}
		}
	});

	it("shows on the page what's in its pixels, whatever lies under what", () => {
		const options = { ...land, box: boxOf(240, 135), size: 3 };
		const { pixels, place } = paintPixelLand(options);
		const { cell, columns, rows, left, top } = place;
		const shown = new Uint16Array(columns * rows).fill(999);
		for (const { points, stroke } of makePattern(options).shapes.slice(1)) {
			const color = options.colors.indexOf((stroke.paint as { color: string }).color);
			for (let i = 0; i < points.length; i += 2) {
				const row = Math.floor((points[i].y - top) / cell);
				const to = Math.ceil((points[i + 1].x - left) / cell);
				for (let x = Math.floor((points[i].x - left) / cell); x < to; x++) {
					shown[row * columns + x] = color;
				}
			}
		}
		expect(shown).toEqual(pixels);
	});

	it("never has more pixels than it can be drawn in quickly", () => {
		for (const [width, height] of [
			[7680, 4320],
			[3440, 1440],
			[390, 844],
			[40, 20],
			[10, 4000],
		]) {
			const { columns, rows, cell } = screenPlaceOf(boxOf(width, height), 1);
			expect(columns * rows).toBeLessThan(180_000);
			expect(Number.isInteger(cell)).toBe(true);
			expect(columns * cell).toBeGreaterThanOrEqual(width);
		}
	});

	it.each(LAND_STYLES.map((one) => one.value))(
		"goes by every setting it shows in %s, at both ends and between them",
		(variant) => {
			const start = { ...land, variant };
			const paths = ownSettingsOf("pixelLand");
			for (const fall of ["none", "rain"] as const) {
				const options = { ...start, pixelLand: { ...start.pixelLand, fall } };
				// What falls goes over all the rest, so it's tried with its own settings alone.
				for (const one of paths.filter(({ path }) => fall === "none" || path.includes("fall"))) {
					const values =
						one.type === "number"
							? [one.min, (one.min + one.max) / 2, one.max].map((value) => value / (one.by ?? 1))
							: one.type === "choice"
								? one.options.map(({ value }) => value)
								: one.type === "color"
									? [null, "#2255aa", "#d0a040"]
									: [false, true];
					const drawn = values.map((value) =>
						picture({ ...options, ...ownPatch(options, one.path, value) }),
					);
					const isShown = !one.isLeftOut?.(options);
					// The two ends of a day are both midnight, and a whole day on is back at rest.
					const isRound = ["pixelLand.hour", "pixelLand.dayShift"].includes(one.path);
					const wanted = !isShown ? 1 : isRound ? 2 : values.length;
					expect(new Set(drawn).size, `${one.name} in ${variant}`).toBe(wanted);
				}
			}
			for (const change of [
				[{ count: 1 }, { count: 3 }, { count: 8 }],
				[{ height: 0 }, { height: 0.5 }, { height: 1 }],
				[{ stray: 0 }, { stray: 0.5 }, { stray: 1 }],
				[{ size: 3 }, { size: 6 }, { size: 40 }],
			]) {
				const drawn = change.map((patch) => picture({ ...start, ...patch }));
				expect(new Set(drawn).size, `${Object.keys(change[0])} in ${variant}`).toBe(3);
			}
		},
	);

	it("looks the same picked after any other kind as it does by itself", () => {
		for (const { id } of PATTERN_KINDS.filter((one) => one.id !== "pixelLand")) {
			const before = randomPattern(5, id);
			const { shapes } = makePattern({ ...withKind(before, "pixelLand"), box: land.box });
			for (const { stroke, glow } of shapes.slice(1)) {
				expect([stroke.cap, stroke.dashLength, glow.enabled], id).toEqual(["butt", 0, false]);
			}
		}
	});
});

describe("a Pixel land that moves", () => {
	const at = (variant: string, flowShift: number, dayShift: number) => {
		const pixelLand = { ...land.pixelLand, dayShift };
		return paintPixelLand({ ...land, size: 12, variant, flowShift, pixelLand }).pixels;
	};

	it.each(["lake", "desert", "city"])("goes round without a jump: %s", (variant) => {
		const still = at(variant, 0, 0);
		expect(at(variant, 1, -2)).toEqual(still);
		// Both together, at the pace of twelve seconds a turn and a day of twenty-four.
		const FRAMES = 360;
		let before = still;
		for (let i = 1; i <= FRAMES; i++) {
			const now = at(variant, (2 * i) / FRAMES, i / FRAMES);
			const changed = now.reduce((sum, color, k) => sum + (color === before[k] ? 0 : 1), 0);
			expect(changed / now.length, `frame ${i}`).toBeLessThan(0.15);
			before = now;
		}
		expect(before).toEqual(still);
	});

	it("keeps the same shapes all day, whatever colors are in sight", () => {
		const shapesAt = (dayShift: number) =>
			makePattern({ ...land, pixelLand: { ...land.pixelLand, dayShift } }).shapes.length;
		expect(new Set([0, 0.2, 0.5, 0.8].map(shapesAt)).size).toBe(1);
	});
});

describe("the things in a Pixel land", () => {
	it("are the seed's until one is changed, and then all of them are kept", () => {
		const dealt = thingsIn(land);
		expect(dealt.length).toBeGreaterThan(2);
		const moved = { ...land, ...placed(land).withMoved(dealt[0].id, 0.2, 0.3) };
		expect(moved.pixelLand.dealsThings).toBe(false);
		expect(moved.pixelLand.things).toHaveLength(dealt.length);
		expect(moved.pixelLand.things[0]).toMatchObject({ x: 0.2, y: 0.3 });
		const remixed = withOwnListsOf(moved, randomPattern(9, "pixelLand"));
		expect(remixed.pixelLand.things).toEqual(moved.pixelLand.things);
	});

	it("can each be taken away, the first and the last too", () => {
		let options = land;
		for (const { id } of thingsIn(land)) {
			options = { ...options, ...placed(options).without(id) };
		}
		expect(thingsIn(options)).toEqual([]);
		expect(picture(options)).not.toBe(picture(land));
	});

	it.each((placed(land).adds ?? []).map((one) => one.value))(
		"change the picture where a %s is added, moved, made larger or taken away",
		(sort) => {
			const empty = { ...land, pixelLand: { ...land.pixelLand, dealsThings: false } };
			const y = ["sun", "moon", "cloud", "birds"].includes(sort) ? 0.25 : 0.8;
			const { patch, id } = placed(empty).withAdded({ x: 0.5, y }, sort);
			const added = { ...empty, ...patch };
			const size = { width: 960, height: 540 };
			const [item] = placed(added).items;
			const larger = {
				...added,
				...placed(added).withTip?.(id, size, (item.tipIn?.(size) ?? 0) - 0.1),
			};
			const moved = { ...added, ...placed(added).withMoved(id, 0.25, y) };
			const drawn = [empty, added, larger, moved].map(picture);
			expect(new Set(drawn).size).toBe(4);
			expect(placed(larger).items[0].tipIn?.(size)).toBeCloseTo((item.tipIn?.(size) ?? 0) - 0.1, 2);
			expect(picture({ ...added, ...placed(added).without(id) })).toBe(drawn[0]);
		},
	);

	it("stand on the ground, and boats on the water", () => {
		const empty = { ...land, pixelLand: { ...land.pixelLand, dealsThings: false } };
		const { patch } = placed(empty).withAdded({ x: 0.5, y: 0.1 }, "tree");
		const tree = { ...empty, ...patch };
		const boat = { ...tree, ...placed(tree).withAdded({ x: 0.4, y: 0.1 }, "boat").patch };
		const [stands, horizon] = [[...standsOf(boat).values()], land.pixelLand.horizon];
		expect(Math.min(...stands)).toBeGreaterThan(0.2);
		expect(stands[1]).toBeGreaterThanOrEqual(horizon);
	});
});
