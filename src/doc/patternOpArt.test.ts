import { describe, expect, it } from "vitest";

import { seededRandom } from "#/lib/math";

import { shuffled } from "./patternHolds";
import { PatternMotionSchema, settingsAt, withSettingsEdit } from "./patternMotion";
import type { TWarp } from "./patternOpArt";
import { sheetOf } from "./patternOpArtFigures";
import { tunnelIn } from "./patternOpArtTunnel";
import {
	type IOwnNumber,
	ownPatch,
	ownSettingsOf,
	placedListsOf,
	TUNNEL_SETTINGS,
	WARP_SETTINGS,
} from "./patternOwnSettings";
import { MOST_CELLS } from "./patternParts";
import {
	changedUnderAll,
	makePattern,
	randomPattern,
	startingSettingsOf,
	type TPatternOptions,
	withOwnListsOf,
	withVariant,
} from "./patterns";
import { bentPlace, type IBend } from "./patternWarps";
import { MOST_TUNNELS, OpArtTunnelSchema, OpArtWarpSchema } from "./schema";
import { freshTopologyOf } from "./topology";

const BOX = { minX: 0, minY: 0, maxX: 960, maxY: 600 };
const START = startingSettingsOf("opArt");

const STYLES = ["checks", "stripes", "dots", "cubes", "tunnel"];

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
	it.each(STYLES)("flows through its warps and is back after a turn: %s", (variant) => {
		for (const inksBy of ["one", "turn"] as const) {
			const settings = { ...START, variant, opArt: { ...START.opArt, inksBy } };
			expect(drawn({ ...settings, flowShift: 1 })).toBe(drawn(settings));
			expect(drawn({ ...settings, flowShift: 0.4 })).not.toBe(drawn(settings));
		}
	});

	describe("changes by each setting", () => {
		const lights = START.opArt.lights.map((one) => ({ ...one, strength: 0.5 }));
		const start: TSettings = { ...START, opArt: { ...START.opArt, lights } };
		const withWarp = (one: TWarp) => ({ ...start, opArt: { ...start.opArt, warps: [one] } });
		const isEachItsOwn = (all: TSettings[]) => new Set(all.map(drawn)).size === all.length;
		// All the way round is back at the start, and so is a whole wave: those are tried at others.
		const ANGLES = [-130, 10, 75];
		/** Both ends of what a field gives, and the middle. */
		const valuesOf = (one: { path: string; suffix?: string } & Partial<IOwnNumber<never>>) =>
			one.suffix === "°"
				? ANGLES
				: one.path === "waveShift"
					? [-2.3, 0.1, 2.5]
					: [one.min ?? 0, ((one.min ?? 0) + (one.max ?? 0)) / 2, one.max ?? 0].map(
							(value) => value / (one.by ?? 1),
						);

		// Checks and dots go by the same as cubes, in one color fewer.
		it.each(["stripes", "cubes", "tunnel"])("of the whole: %s", (variant) => {
			// Large squares show as much, and are drawn in a third of the time.
			const base = { ...start, variant, size: 100 };
			expect(isEachItsOwn([14, 60, 300].map((size) => ({ ...base, size }))), "size").toBe(true);
			expect(isEachItsOwn(ANGLES.map((angle) => ({ ...base, angle }))), "angle").toBe(true);
			for (const one of ownSettingsOf("opArt")) {
				expect(one.whyOff?.(base) ?? null, one.path).toBeNull();
				const values =
					one.type === "choice" ? one.options.map(({ value }) => value) : valuesOf(one as never);
				const all = values.map((value) => ({ ...base, ...ownPatch(base, one.path, value) }));
				expect(isEachItsOwn(all), one.path).toBe(true);
			}
			for (const one of variant === "tunnel" ? TUNNEL_SETTINGS : []) {
				const all = valuesOf(one as never).map((value) => ({
					...base,
					opArt: { ...base.opArt, tunnels: [{ ...START.opArt.tunnels[0], [one.path]: value }] },
				}));
				expect(isEachItsOwn(all), one.path).toBe(true);
			}
		});

		it.each(["bulge", "twirl", "roll", "wave"] as const)("of a %s", (kind) => {
			// Warps bend every style's figure alike, so one style shows them.
			const warp = OpArtWarpSchema.parse({
				...{ id: "w", kind, x: 0.4, y: 0.4, strength: 0.6, accentStrength: 0.7 },
			});
			for (const one of WARP_SETTINGS.filter((other) => !other.isLeftOut?.(warp))) {
				if (one.type === "number") {
					const all = valuesOf(one as never).map((value) =>
						withWarp({ ...warp, [one.path]: value }),
					);
					expect(isEachItsOwn(all), one.path).toBe(true);
				}
			}
		});
	});

	it.each(["checks", "tunnel"])(
		"is arranged anew by its seed, but for what someone placed: %s",
		(variant) => {
			const start = withVariant(START, variant);
			const dealt = shuffled(start, 7);
			expect(drawn(dealt)).not.toBe(drawn(start));
			// A seed says it all: the same places whatever was there.
			expect(shuffled(shuffled(start, 3), 7)).toEqual(dealt);
			const warps = start.opArt.warps.map((one) => ({ ...one, isPlaced: true }));
			const mine = { ...start, opArt: { ...start.opArt, warps } };
			expect(shuffled(mine, 7).opArt.warps).toEqual(warps);
		},
	);

	it("says nothing was changed under All by picking a style", () => {
		for (const variant of STYLES) {
			expect(changedUnderAll(withVariant(START, variant), START), variant).toEqual([]);
		}
	});

	it("shows Shading only where there's a bulge or a roll to shade", () => {
		const shading = ownSettingsOf("opArt").find(({ path }) => path === "opArt.lights.*.strength");
		expect(shading?.isLeftOut?.(START)).toBe(false);
		expect(shading?.isLeftOut?.(withVariant(START, "tunnel"))).toBe(true);
	});

	it("never adds a warp or a tunnel that Overall strength holds down, and says when it does", () => {
		const start = withVariant(START, "tunnel");
		const flat: TSettings = { ...start, opArt: { ...start.opArt, overallStrength: 0 } };
		const [end] = flat.opArt.tunnels;
		const twist = TUNNEL_SETTINGS.find(({ path }) => path === "twist");
		const warp = OpArtWarpSchema.parse({ id: "w1" });
		const reasonsIn = (whole: TSettings) =>
			new Set([
				twist?.whyOff?.(end, whole),
				...WARP_SETTINGS.map((one) => one.whyOff?.(warp, whole)),
			]);
		expect(reasonsIn(flat)).toEqual(new Set(["Turn up Overall strength first."]));
		expect(reasonsIn(start)).not.toContain("Turn up Overall strength first.");
		for (const list of placedListsOf(flat)) {
			for (const what of list.adds?.map(({ value }) => value) ?? [undefined]) {
				const { patch } = list.withAdded(undefined, what);
				expect(patch.opArt?.overallStrength, what ?? list.id).toBe(1);
				// Clear of the far end too, where it would hardly show.
				const added = [...(patch.opArt?.warps ?? []), ...(patch.opArt?.tunnels.slice(1) ?? [])];
				expect(Math.hypot(added[0].x - end.x, added[0].y - end.y)).toBeGreaterThan(0.25);
			}
		}
		// One that's turned down but not off is as someone set it.
		const low = { ...start, opArt: { ...start.opArt, overallStrength: 0.3 } };
		expect(placedListsOf(low)[0].withAdded().patch.opArt?.overallStrength).toBe(0.3);
	});

	it("leaves the keyframes of Overall strength alone when a warp is added where they're at 0", () => {
		const key = (id: string, time: number, value: number) => ({
			id,
			time,
			value,
			ease: "easeInOut",
		});
		const motion = PatternMotionSchema.parse({
			duration: 4,
			tracks: [{ property: "opArt.overallStrength", keys: [key("a", 0, 0), key("b", 2, 1)] }],
		});
		const shown = settingsAt(START, motion, 0);
		expect(shown.opArt.overallStrength).toBe(0);
		const next = { ...shown, ...placedListsOf(shown)[0].withAdded().patch };
		const edit = withSettingsEdit(START, motion, shown, next, 0);
		expect(edit.motion).toEqual(motion);
		expect(edit.settings.opArt).toMatchObject({
			overallStrength: START.opArt.overallStrength,
			warps: next.opArt.warps,
		});
	});

	it("winds a tunnel that's added, and every one of several that are thrown", () => {
		const straight = withVariant(START, "tunnel");
		straight.opArt.tunnels = [{ ...straight.opArt.tunnels[0], twist: 0 }];
		const list = placedListsOf(straight).find(({ id }) => id === "tunnels");
		const added = list?.withAdded({ x: 0.8, y: 0.3 }).patch.opArt?.tunnels ?? [];
		expect(added.map(({ twist }) => twist)).toEqual([0, 0.4]);
		const thrown = Array.from({ length: 120 }, (_, seed) => randomPattern(seed, "opArt"))
			.filter(({ variant, opArt }) => variant === "tunnel" && opArt.tunnels.length > 1)
			.flatMap(({ opArt }) => opArt.tunnels);
		expect(thrown.length).toBeGreaterThan(4);
		expect(thrown.filter(({ twist }) => Math.abs(twist) < 0.25)).toEqual([]);
	});

	it("closes every square of a tunnel, wherever the ends lie, and few enough of them", () => {
		const random = seededRandom(5);
		for (let i = 0; i < 12; i++) {
			const tunnels = Array.from({ length: 1 + (i % MOST_TUNNELS) }, (_, k) =>
				// Two or more on one spot among them.
				OpArtTunnelSchema.parse({
					id: `t${k}`,
					x: k > 0 && i % 4 === 0 ? 0.5 : random(),
					y: 0.5,
				}),
			);
			const opArt = { ...START.opArt, warps: [], tunnels };
			const options = { ...START, opArt, size: 10 + random() * 60, flowShift: random(), box: BOX };
			const cells = tunnelIn(options, sheetOf(options, []), 1) ?? [];
			// A pile of ends has more squares between them than ends well apart, for which it's reckoned.
			expect(cells.length).toBeLessThan(MOST_CELLS * 1.6);
			const gaps = cells.map(({ loop }) => {
				const [x, y] = loop?.pieces.at(-1)?.to ?? [0, 0];
				return loop ? Math.hypot(x - loop.start[0], y - loop.start[1]) : 0;
			});
			expect(Math.max(...gaps)).toBeLessThan(0.01);
		}
	});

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
		for (const variant of STYLES) {
			expect(names({ ...START, variant, opArt: moved })).toEqual(names({ ...START, variant }));
		}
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
