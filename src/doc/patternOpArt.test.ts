import { describe, expect, it } from "vitest";

import { placedListsOf, WARP_SETTINGS } from "./patternOwnSettings";
import { MOST_CELLS } from "./patternParts";
import {
	makePattern,
	randomPattern,
	startingSettingsOf,
	type TPatternOptions,
	withOwnListsOf,
} from "./patterns";
import { bentPlace, type IBend } from "./patternWarps";
import { OpArtWarpSchema } from "./schema";
import { freshTopologyOf } from "./topology";

const BOX = { minX: 0, minY: 0, maxX: 960, maxY: 600 };
const START = startingSettingsOf("opArt");

type TSettings = Omit<TPatternOptions, "box">;

const drawn = (settings: TSettings) =>
	JSON.stringify(
		makePattern({ ...settings, box: BOX }).shapes.map(({ name, points, fill }) => [
			name,
			points.map(({ x, y }) => [x, y]),
			fill,
		]),
	);

const bend = (rest: Partial<IBend>): IBend => ({
	kind: "bulge",
	at: [300, 300],
	reach: 200,
	strength: 1.7,
	fall: 1,
	along: [1, 0],
	waves: 3,
	run: 0,
	...rest,
});

describe("bends of the plane", () => {
	const STRONG = [
		bend({}),
		bend({ at: [420, 340], strength: -2.3, fall: 2 }),
		bend({ kind: "twirl", at: [260, 380], strength: 4.5, fall: 2 }),
		bend({ kind: "roll", at: [380, 300], strength: 2, along: [0.6, 0.8] }),
		bend({ kind: "wave", strength: 45, fall: 2 }),
	];

	it("never fold it, however many lie over each other", () => {
		for (let x = 60; x <= 640; x += 20) {
			for (let y = 60; y <= 640; y += 20) {
				const [, , xu, yu, xv, yv] = bentPlace(STRONG, x, y);
				expect(xu * yv - xv * yu, `at ${x}, ${y}`).toBeGreaterThan(0);
			}
		}
	});

	it("say truly what becomes of a small step", () => {
		for (const one of STRONG) {
			const [x, y, xu, yu, xv, yv] = bentPlace([one], 350, 270);
			const [xAcross, yAcross] = bentPlace([one], 350.01, 270);
			const [xDown, yDown] = bentPlace([one], 350, 270.01);
			expect((xAcross - x) / 0.01, one.kind).toBeCloseTo(xu, 2);
			expect((yAcross - y) / 0.01, one.kind).toBeCloseTo(yu, 2);
			expect((xDown - x) / 0.01, one.kind).toBeCloseTo(xv, 2);
			expect((yDown - y) / 0.01, one.kind).toBeCloseTo(yv, 2);
		}
	});

	it("come to the same in any order, and leave what's outside them alone", () => {
		const [x, y] = bentPlace(STRONG, 350, 270);
		const [otherX, otherY] = bentPlace([...STRONG].reverse(), 350, 270);
		expect([otherX, otherY]).toEqual([expect.closeTo(x, 6), expect.closeTo(y, 6)]);
		expect(bentPlace([bend({})], 90, 90)).toEqual([90, 90, 1, 0, 0, 1]);
	});
});

describe("Op art", () => {
	it.each(["checks", "stripes"])(
		"flows through its warps and is back after a turn: %s",
		(variant) => {
			for (const inksBy of ["one", "turn"] as const) {
				const settings = { ...START, variant, opArt: { ...START.opArt, inksBy } };
				expect(drawn({ ...settings, flowShift: 1 })).toBe(drawn(settings));
				expect(drawn({ ...settings, flowShift: 0.4 })).not.toBe(drawn(settings));
			}
		},
	);

	it("inks every square it lays, each a surface of its own", () => {
		const { shapes } = makePattern({ ...START, box: BOX });
		const inked = shapes.filter(({ name }) => name.startsWith("Ink"));
		const cells = inked.reduce((sum, shape) => sum + freshTopologyOf(shape).surfaces.length, 0);
		// Half of a sheet as large as the box, more or less for what's bent in and out of it.
		const most = (BOX.maxX * BOX.maxY) / START.size ** 2 / 2;
		expect(cells).toBeGreaterThan(most * 0.6);
		expect(cells).toBeLessThan(most * 1.6);
	});

	it("draws as many shapes at every moment, so none drops out as it moves", () => {
		const names = (settings: TSettings) =>
			makePattern({ ...settings, box: BOX }).shapes.map(({ name }) => name);
		const [first, ...rest] = START.opArt.warps;
		const moved = { ...START.opArt, warps: [{ ...first, x: 0.8, size: 0.2 }, ...rest] };
		expect(names({ ...START, opArt: moved })).toEqual(names(START));
	});

	it("stays within the most cells there may be, however small its squares", () => {
		const { shapes } = makePattern({ ...START, size: 1, box: BOX });
		const edges = shapes.reduce((sum, shape) => sum + shape.edges.length, 0);
		expect(edges).toBeLessThan(MOST_CELLS * 16);
	});

	it("keeps warps someone placed when it's thrown again", () => {
		const [list] = placedListsOf(START);
		const { patch } = list.withAdded({ x: 0.2, y: 0.8 }, "twirl");
		const mine = { ...START, ...patch };
		expect(mine.opArt.warps.at(-1)).toMatchObject({ kind: "twirl", x: 0.2, y: 0.8 });
		const thrown = randomPattern(5, "opArt");
		expect(withOwnListsOf(mine, thrown).opArt.warps).toEqual(mine.opArt.warps);
		expect(withOwnListsOf(START, thrown).opArt.warps).toEqual(thrown.opArt.warps);
	});

	it("still shows the figure inside many bulges on one spot", () => {
		const warps = Array.from({ length: 12 }, (_, i) =>
			OpArtWarpSchema.parse({ id: `w${i}`, x: 0.5, y: 0.5, size: 1, strength: 1 }),
		);
		const { shapes } = makePattern({ ...START, box: BOX, opArt: { ...START.opArt, warps } });
		// Corners of squares near the middle of the bulge, which one square would otherwise fill.
		const near = shapes
			.flatMap(({ points }) => points)
			.filter(({ x, y }) => Math.hypot(x - 480, y - 300) < 200);
		expect(near.length).toBeGreaterThan(8);
	});

	it("puts one where the picture was clicked", () => {
		const [list] = placedListsOf(START);
		const { patch, id } = list.withAdded({ x: 0.123, y: 0.877 }, "twirl");
		expect(patch.opArt?.warps.find((one) => one.id === id)).toMatchObject({
			kind: "twirl",
			x: 0.123,
			y: 0.877,
		});
	});

	it("leaves out only settings that change nothing for that kind of warp", () => {
		const other: Record<string, number> = { angle: 70, waveCount: 7, waveShift: 0.4 };
		for (const kind of ["bulge", "twirl", "roll", "wave"] as const) {
			const warp = OpArtWarpSchema.parse({ id: "w", kind, x: 0.4, y: 0.5, strength: 0.6 });
			const withWarp = (one: typeof warp) =>
				drawn({ ...START, opArt: { ...START.opArt, warps: [one] } });
			for (const { path, isLeftOut } of WARP_SETTINGS.filter((one) => one.path in other)) {
				const isSame = withWarp({ ...warp, [path]: other[path] }) === withWarp(warp);
				expect(isSame, `${kind} ${path}`).toBe(!!isLeftOut?.(warp));
			}
		}
	});

	it("draws with no warps at all, and with the most", () => {
		const none = { ...START, opArt: { ...START.opArt, warps: [] } };
		expect(makePattern({ ...none, box: BOX }).shapes.length).toBeGreaterThan(1);
		const warps = Array.from({ length: 12 }, (_, i) =>
			OpArtWarpSchema.parse({ id: `w${i}`, x: i / 12, y: (i % 4) / 4, strength: i % 2 ? 1 : -1 }),
		);
		const { shapes } = makePattern({ ...START, opArt: { ...START.opArt, warps }, box: BOX });
		const isDrawn = shapes.every((shape) =>
			shape.points.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)),
		);
		expect(isDrawn).toBe(true);
	});
});
