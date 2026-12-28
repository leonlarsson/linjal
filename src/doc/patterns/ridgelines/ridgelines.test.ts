import { describe, expect, it } from "vitest";

import { localBoundsOf } from "#/doc/display/reach";
import { isInsidePolygons } from "#/doc/geometry/bezier";
import { indexShape, polygonsOfSurface, topologyOf } from "#/doc/geometry/topology";
import { colorOfGradientAt, type TGradientPaint } from "#/doc/look/paint";
import { withVariant } from "#/doc/patterns/kinds/changeKind";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { makePattern } from "#/doc/patterns/makePattern";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { randomPattern } from "#/doc/patterns/random";
import { MOST_ORBS, RidgelinesSchema } from "#/doc/patterns/ridgelines/ridgelineSchema";
import { patternSettingName } from "#/doc/patterns/settings/settingNames";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import type { TShape } from "#/doc/schema/shape";
import { lightnessOf, parseColor } from "#/lib/color";

import { NOTHING_HELD, thrownFrom } from "../holds";
import { isKeyframable } from "../motion/patternMotion";
import type { TPattern } from "../patternSchema";
import { placedListsOf } from "../settings/itemLists";
import type { IOwnNumber } from "../settings/kinds";
import { ownPatch, ownSettingsOf, ownValueOf } from "../settings/ownSettings";
import { alikeness, markColorsOf, rampOf } from "../shared/parts";

import type { TLandform } from "./landforms";
import { LANDFORM_SETTINGS, newOrb, ORB_SETTINGS, type TOrb } from "./ridgelineSettings";
import { ownPaceOf, type TLineWave } from "./ridgelineWaves";

type TLand = TPattern["ridgelines"];

const BOX = { minX: 0, minY: 0, maxX: 960, maxY: 540 };
const STYLES = (patternKindOf("ridgelines").variants ?? []).map((one) => one.value);

const start: TPatternSettings = {
	...startingSettingsOf("ridgelines"),
	size: 120,
	count: 20,
	lineWidth: 1,
};
const withLand = (land: Partial<TLand>, more: Partial<TPatternSettings> = {}): TPatternSettings => {
	const styled = withVariant(start, more.variant ?? start.variant);

	return { ...styled, ...more, ridgelines: { ...styled.ridgelines, ...land } };
};
/** Peaks and valleys someone put on the land, each the first one but for what's said of it. */
const withLandforms = (...landforms: Partial<TLandform>[]): Partial<TLand> => ({
	landforms: landforms.map((one, i) => ({
		...start.ridgelines.landforms[0],
		id: `p${i + 1}`,
		isPlaced: true,
		...one,
	})),
});
/** Three that meet: a high peak, a lower one beside it, and a valley at the foot of both. */
const MET = withLandforms(
	{ x: 0.3, y: 0.5, height: 0.8, width: 0.35 },
	{ x: 0.5, y: 0.6, height: 0.4, width: 0.25 },
	{ x: 0.65, y: 0.65, height: -0.5, width: 0.3 },
);
/** A sky holding these, each the first one but for what's said of it. */
const withOrbs = (...orbs: Partial<TOrb>[]): Partial<TLand> => ({
	orbs: orbs.map((orb, i) => ({ ...start.ridgelines.orbs[0], id: `o${i + 1}`, ...orb })),
});
const NO_ORBS = withOrbs();
const shapesOf = (settings: TPatternSettings, box = BOX) =>
	makePattern({ ...settings, box }).shapes;
const linesOf = (shapes: TShape[]) => shapes.filter((shape) => shape.name.startsWith("Line "));

/** What settings draw, as one text: the same for two that draw alike. */
const drawn = (settings: TPatternSettings, box = BOX) =>
	JSON.stringify(shapesOf(settings, box), (key, value) =>
		["id", "groupId", "a", "b"].includes(key) ? undefined : value,
	);

/** Places along a shape's visible curves, each a few px from the next. */
const placesAlong = (shape: TShape) => {
	if (shape.isHidden) {
		return [];
	}

	const byId = new Map(shape.points.map((point) => [point.id, point]));

	return shape.edges
		.filter((edge) => !edge.isHidden)
		.flatMap((edge) => {
			const [a, b] = [byId.get(edge.a), byId.get(edge.b)];

			if (!a || !b) {
				throw new Error("an edge has no ends");
			}

			const [ha, hb] = [edge.handleA ?? [0, 0], edge.handleB ?? [0, 0]];
			const steps = Math.max(Math.ceil(Math.abs(b.x - a.x) / 2), 1);

			return Array.from({ length: steps + 1 }, (_, i): [number, number] => {
				const t = i / steps;
				const on = (from: number, out: number, into: number, to: number) =>
					from * (1 - t) ** 3 +
					3 * (from + out) * (1 - t) ** 2 * t +
					3 * (to + into) * (1 - t) * t * t +
					to * t ** 3;

				return [on(a.x, ha[0], hb[0], b.x), on(a.y, ha[1], hb[1], b.y)];
			});
		});
};

/** How far down the page a whole line is at each whole px across. */
const profileOf = (shape: TShape) => {
	const places = placesAlong(shape);
	const ys = new Float64Array(BOX.maxX + 1);
	let next = 0;

	for (let x = 0; x <= BOX.maxX; x++) {
		while (next < places.length - 2 && places[next + 1][0] < x) {
			next++;
		}

		const [a, b] = [places[next], places[next + 1]];
		const t = b[0] === a[0] ? 0 : Math.min(Math.max((x - a[0]) / (b[0] - a[0]), 0), 1);
		ys[x] = a[1] + (b[1] - a[1]) * t;
	}

	return ys;
};

/** Every line whole, whatever is in front of it. */
const profilesOf = (settings: TPatternSettings) =>
	linesOf(
		shapesOf({ ...settings, ridgelines: { ...settings.ridgelines, hiddenLines: "shown" } }),
	).map(profileOf);

/** Peaks in a color of their own, from a height up. */
const snowFrom = (from: number) => ({ peakBands: [{ id: "b1", from, tone: 1 }] });

/** Every style as it starts, and two with peaks and a valley put on them. */
const LANDS: [string, Partial<TLand>][] = [
	...STYLES.map((variant): [string, Partial<TLand>] => [variant, {}]),
	["massif", MET],
	["islands", MET],
];

describe("a land in lines", () => {
	it.each(STYLES)("draws as many lines as asked, from the back to the front: %s", (variant) => {
		for (const count of [1, 3, 12, 40]) {
			const profiles = profilesOf(withLand({}, { variant, count }));
			expect(profiles).toHaveLength(count);
			expect(profiles.every((ys) => ys.every(Number.isFinite))).toBe(true);
			// Each line's lowest place, near enough where the land is flat, is lower than the last's.
			const lowest = profiles.map((ys) => Math.max(...ys));
			expect(lowest[count - 1]).toBeGreaterThanOrEqual(lowest[0]);
		}
	});

	it("lies flat and even with no height and no trembling", () => {
		const flat = withLand({ tremble: 0, depth: 0, landforms: [] }, { count: 5 });
		const bases = profilesOf(flat).map((ys) => {
			expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(0.02);

			return ys[0];
		});
		const gaps = bases.slice(1).map((y, i) => y - bases[i]);
		expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.05);
		// With depth, the lines at the back are closer together.
		const deep = profilesOf({ ...flat, ridgelines: { ...flat.ridgelines, depth: 0.8 } });
		expect(deep[1][0] - deep[0][0]).toBeLessThan((deep[4][0] - deep[3][0]) / 3);
	});

	it.each(LANDS)("draws a line where it's in sight, and nowhere else: %s", (variant, more) => {
		const settings = withLand(
			{ hiddenLines: "cut", ...more },
			{ variant, height: 0.7, stray: 0.7 },
		);
		const whole = profilesOf(settings);
		const wrong: string[] = [];
		linesOf(shapesOf(settings)).forEach((shape, one) => {
			const nearer = whole.slice(one + 1);
			const seenAt = new Uint8Array(BOX.maxX + 1);

			for (const [x, y] of placesAlong(shape)) {
				const at = Math.round(x);
				seenAt[at] = 1;

				for (const ys of nearer) {
					const over = Math.min(ys[at], ys[Math.max(at - 2, 0)], ys[Math.min(at + 2, BOX.maxX)]);
					// A place on a steep slope is a little off from one px across to the next.
					const steep = Math.abs(ys[Math.min(at + 2, BOX.maxX)] - ys[Math.max(at - 2, 0)]);

					if (y > over + steep + 1) {
						wrong.push(`line ${one} shows at ${at}`);
					}
				}
			}

			for (let x = 2; x < BOX.maxX - 2; x++) {
				const isClear = nearer.every(
					(ys) => Math.min(ys[x - 2], ys[x], ys[x + 2]) > Math.max(whole[one][x], 0) + 2,
				);

				if (isClear && whole[one][x] > 2 && whole[one][x] < BOX.maxY - 2) {
					if (seenAt[x - 1] + seenAt[x] + seenAt[x + 1] === 0) {
						wrong.push(`line ${one} is missing at ${x}`);
					}
				}
			}
		});
		expect(wrong).toEqual([]);
	});

	it("keeps a line that's all behind nearer land, hidden, so every line has its shape", () => {
		const settings = withLand({ hiddenLines: "cut", depth: 0.9 }, { count: 60, height: 0.9 });
		const names = Array.from({ length: 60 }, (_, i) => `Line ${i + 1}`);
		const lines = linesOf(shapesOf(settings));
		expect(lines.map((line) => line.name)).toEqual(names);
		expect(lines.some((line) => line.isHidden)).toBe(true);
		expect(lines.every((line) => line.edges.length > 0)).toBe(true);

		// Between two whole lines there's one more, and as many all the way there.
		for (const shift of [7.1, 7.5, 7.9]) {
			expect(linesOf(shapesOf({ ...settings, flowShift: shift / 61 }))).toHaveLength(61);
		}
	});

	it("covers with areas in the ground's color, or cuts and hides only a sun", () => {
		const covered = shapesOf(withLand({ hiddenLines: "covered" }));

		for (const line of linesOf(covered)) {
			expect(line.fill).toEqual({ kind: "solid", color: start.colors[0] });
		}

		const cut = shapesOf(withLand({ hiddenLines: "cut" }));
		expect(linesOf(cut).every((line) => line.fill === null)).toBe(true);
		expect(cut.some((shape) => shape.name === "Ground")).toBe(true);
		// With nothing behind the land there's nothing to hide: lines alone, as a plotter draws.
		const alone = shapesOf(withLand({ hiddenLines: "cut", ...NO_ORBS }));
		expect(alone.some((shape) => shape.name === "Ground")).toBe(false);
	});

	it("takes few curves: a flat line only as many as it's long, and never too many in all", () => {
		const box = { minX: 0, minY: 0, maxX: 1920, maxY: 1080 };
		const pointsIn = (settings: TPatternSettings) =>
			shapesOf(settings, box).reduce((sum, shape) => sum + shape.points.length, 0);
		const flat = withLand({ tremble: 0, landforms: [], ...NO_ORBS }, { count: 10 });
		expect(pointsIn(flat)).toBeLessThan(10 * 18 + 10);
		expect(pointsIn({ ...startingSettingsOf("ridgelines") })).toBeLessThan(12_000);
		const finest = withLand(
			{ sharpness: 1, tremble: 1 },
			{ variant: "range", count: 120, stray: 1 },
		);
		expect(pointsIn(finest)).toBeLessThan(45_000);
	});

	it("puts a net over the land whose lines join the others", () => {
		const settings = withLand({ crossLineCount: 8, hiddenLines: "shown", winding: 0.5 });
		const plain = linesOf(shapesOf(withLand({ hiddenLines: "shown", winding: 0.5 })));
		const whole = plain.map(profileOf);
		linesOf(shapesOf(settings)).forEach((shape, one) => {
			const crossing = shape.points.slice(plain[one].points.length);
			expect(crossing.length > 0).toBe(one < whole.length - 1);
			crossing.forEach(({ x, y }, i) => {
				if (x > 1 && x < BOX.maxX - 1) {
					const on = whole[one + (i % 2)];
					const near = [Math.floor(x), Math.ceil(x)].map((at) => Math.abs(on[at] - y));
					expect(Math.min(...near)).toBeLessThan(3);
				}
			});
		});
	});
});

/** The lands a flight goes over: in Waves the lines stay, and what runs along them moves. */
const FLOWN_OVER = LANDS.filter(([variant]) => variant !== "waves");

describe("a flight over the land", () => {
	const inFlight = (settings: TPatternSettings, lines: number) => ({
		...settings,
		flowShift: lines / (settings.count + 1),
	});

	it.each(LANDS)("ends where it began, however often it goes round: %s", (variant, more) => {
		const settings = withLand({ winding: 0.6, crossLineCount: 6, ...more }, { variant });

		for (const turns of [1, -1]) {
			expect(drawn({ ...settings, flowShift: turns }) === drawn(settings)).toBe(true);
		}

		expect(drawn({ ...settings, flowShift: 0.4 }) === drawn(settings)).toBe(false);
	});

	it.each(FLOWN_OVER)("lets no line pop in or out, nor jump: %s", (variant, more) => {
		const settings = withLand({ winding: 0.6, ...more }, { variant, height: 0.7 });

		for (const lines of [3, 7.5, 11, 20.999]) {
			// A hundredth of a line on: far less than a frame of any flight.
			const [before, after] = [lines - 0.005, lines + 0.005].map((at) =>
				profilesOf(inFlight(settings, at)),
			);
			// One more line shows once the flight is past a whole one: it's the same but for the farthest.
			const isPast = Math.floor(lines - 0.005) !== Math.floor(lines + 0.005);
			const [a, b] = isPast ? [before.slice(0, -1), after.slice(1)] : [before, after];
			expect(a.length).toBe(b.length);
			a.forEach((ys, one) => {
				const furthest = Math.max(...ys.map((y, x) => Math.abs(y - b[one][x])));
				expect(furthest, `line ${one} at ${lines}`).toBeLessThan(6);
			});
			// What hides a sun: where one line comes in, the skyline stays put.
			const skyOf = (profiles: Float64Array[]) =>
				profiles[0].map((_, x) => Math.min(...profiles.map((ys) => ys[x])));
			const [skyBefore, skyAfter] = [skyOf(before), skyOf(after)];
			const jump = Math.max(...skyBefore.map((y, x) => Math.abs(y - skyAfter[x])));
			expect(jump, `the skyline at ${lines}`).toBeLessThan(1.5);

			if (isPast) {
				// The one that goes lies flat where the next is by then.
				const [gone, nextUp] = [before[settings.count], after[settings.count]];
				expect(Math.max(...gone.map((y, x) => Math.abs(y - nextUp[x])))).toBeLessThan(12);
			}
		}
	});

	it("brings lines in and takes them out by degrees", () => {
		const colorsAt = (lines: number) =>
			linesOf(shapesOf(inFlight(withLand({ hiddenLines: "covered" }), lines))).map(
				(shape) => shape.opacity,
			);
		const [first, ...rest] = colorsAt(4.25);
		expect(first).toBeCloseTo(0.25);
		expect(rest.at(-1)).toBeCloseTo(0.75);
		expect(rest.slice(0, -1).every((opacity) => opacity === 1)).toBe(true);
	});

	it("lets the waves run by degrees, each line at its own pace, back in step once a loop", () => {
		const settings = withLand({}, { variant: "waves", height: 0.7 });
		const [before, after] = [0.4, 0.4001].map((flowShift) =>
			profilesOf({ ...settings, flowShift }),
		);
		before.forEach((ys, one) => {
			expect(Math.max(...ys.map((y, x) => Math.abs(y - after[one][x])))).toBeLessThan(6);
		});
		// As they all are where they're in step, a tenth of a loop on is not the same for all.
		const inStep = { ...settings.ridgelines, inStepAt: 0.4 };
		const moved = profilesOf({ ...settings, ridgelines: inStep, flowShift: 0.4 });
		expect(moved.some((ys, one) => ys.some((y, x) => Math.abs(y - before[one][x]) > 3))).toBe(true);
	});

	it.each(STYLES)("lies flat with no height in %s, rather than being gone", (variant) => {
		const settings = withLand(NO_ORBS, { variant, height: 0 });

		for (const { points } of linesOf(shapesOf(settings))) {
			expect(points.every(({ x, y }) => Number.isFinite(x + y))).toBe(true);
		}
	});

	it("gives no line the pace of the one beside it", () => {
		for (const seed of [1, 7, 99]) {
			const paces = Array.from({ length: 120 }, (_, line) => ownPaceOf(seed, line));
			paces.slice(1).forEach((pace, i) => {
				expect(Math.abs(pace - paces[i])).toBeGreaterThan(0.3);
			});
			expect(Math.min(...paces)).toBeLessThan(-0.9);
			expect(Math.max(...paces)).toBeGreaterThan(0.9);
		}
	});

	it("raises a wave as high as its height says, and where it's put", () => {
		/** The highest place of a wave over the flat land: how high it is, how far along and on which line. */
		const tipOf = (wave: Partial<TLineWave>) => {
			const waves = [{ id: "w1", length: 0.6, width: 0.5, depth: 0.6, ...wave }];
			const land = { waves: RidgelinesSchema.parse({ waves }).waves, tremble: 0 };
			const settings = withLand(land, { variant: "waves", height: 0.5, stray: 0 });
			const flat = profilesOf({ ...settings, height: 0 });
			const tip = { rise: 0, x: 0, line: 0 };
			profilesOf(settings).forEach((ys, line) => {
				ys.forEach((y, x) => {
					if (flat[line][x] - y > tip.rise) {
						Object.assign(tip, { rise: flat[line][x] - y, x, line });
					}
				});
			});

			return tip;
		};
		// One alone, too: it's no share of the others.
		expect(tipOf({ height: 1 }).rise / tipOf({ height: 0.5 }).rise).toBeCloseTo(2, 1);
		expect(tipOf({ height: 0 }).rise).toBeLessThan(1);
		expect(tipOf({ x: 0.2 }).x).toBeLessThan(tipOf({ x: 0.8 }).x - 300);
		expect(tipOf({ y: 0.2 }).line).toBeLessThan(tipOf({ y: 0.8 }).line - 5);
	});

	it("rolls a wave to the front when it's turned, a crest going from line to line", () => {
		const crestAt = (flowShift: number) => {
			const { waves } = RidgelinesSchema.parse({
				waves: [{ id: "w1", angle: 90, length: 3, turns: 1, width: 6, depth: 6, place: 0 }],
			});
			const land = { waves, waveDrift: 0, inStepAt: 0, likeness: 1, tremble: 0 };
			const settings = withLand(land, { variant: "waves", height: 0.3, stray: 0, count: 40 });
			const flat = profilesOf({ ...settings, height: 0 });
			const rises = profilesOf({ ...settings, flowShift }).map((ys, i) => flat[i][480] - ys[480]);

			return rises.indexOf(Math.max(...rises));
		};
		const crests = [0, 0.1, 0.2].map(crestAt);
		expect(crests[1]).toBeGreaterThan(crests[0]);
		expect(crests[2]).toBeGreaterThan(crests[1]);
	});

	it("moves one wave on the picture, and leaves those that lay where it did", () => {
		const settings = withLand({}, { variant: "waves" });
		const list = (from: typeof settings) => {
			const waves = placedListsOf(from).find(({ id }) => id === "waves");

			if (!waves) {
				throw new Error("no waves to place");
			}

			return waves;
		};
		const moved = { ...settings, ...list(settings).withMoved("w2", 0.3, 0.7) };
		expect(list(moved).items[1].x).toBeCloseTo(0.3, 2);
		expect(list(moved).items[1].y).toBeCloseTo(0.7, 2);

		for (const one of [0, 2]) {
			expect(moved.ridgelines.waves[one]).toEqual(settings.ridgelines.waves[one]);
		}

		const { patch, id } = list(moved).withAdded({ x: 0.7, y: 0.6 });
		const more = { ...moved, ...patch };
		// It rises where it's put.
		const put = [...more.ridgelines.waves.slice(-1)];
		const still = withLand(
			{ waves: put, waveDrift: 0, tremble: 0 },
			{ variant: "waves", stray: 0 },
		);
		const lines = profilesOf({ ...still, height: 0.4 });
		const rises = lines.map((ys, i) => profilesOf({ ...still, height: 0 })[i][672] - ys[672]);
		expect(Math.max(...rises)).toBeGreaterThan(20);
		const size = { width: 960, height: 540 };
		const raised = { ...more, ...list(more).withTip?.(id, size, 0.4) };
		expect(list(raised).items.at(-1)?.tipIn?.(size)).toBeCloseTo(0.4, 1);
	});

	it("runs in waves over a peak and through a valley by as much as each is given", () => {
		for (const height of [0.6, -0.6]) {
			// How far the lines move in a little of a turn where it stands, clear of the land's own waves.
			const movedWith = (waveShare: number) => {
				const own = withLandforms({ x: 0.5, y: 0.55, height, width: 0.4, waveShare });
				const settings = withLand(own, { variant: "waves", height: 0.02, stray: 0 });
				const [before, after] = [0.4, 0.42].map((flowShift) =>
					profilesOf({ ...settings, flowShift }),
				);

				return Math.max(
					...before.map((ys, one) => Math.max(...ys.map((y, x) => Math.abs(y - after[one][x])))),
				);
			};
			const [still, half, whole] = [0, 0.5, 1].map(movedWith);
			expect(still).toBeLessThan(4);
			expect(half).toBeGreaterThan(still * 2);
			expect(whole).toBeGreaterThan(half * 1.5);
		}
	});

	it("draws a moment of the waves alike, whatever was drawn before it", () => {
		const own = { tremble: 0.4, ...MET };
		const at = (flowShift: number, seed = 3) =>
			drawn({ ...withLand(own, { variant: "waves", stray: 0.5, seed }), flowShift });
		const first = at(0.3);
		at(0.3, 4);
		at(0.1);
		expect(at(0.3) === first).toBe(true);
		expect(at(0.1) === first).toBe(false);
	});

	it("drifts out and comes back", () => {
		const settings = withLand({}, { variant: "range" });
		expect(drawn({ ...settings, fieldShift: 1 }) === drawn(settings)).toBe(true);
		const near = profilesOf({ ...settings, fieldShift: 0.001 });
		profilesOf(settings).forEach((ys, one) => {
			expect(Math.max(...ys.map((y, x) => Math.abs(y - near[one][x])))).toBeLessThan(2);
		});
	});
});

describe("what a land's own settings do", () => {
	const small = { minX: 0, minY: 0, maxX: 320, maxY: 200 };
	// Every look on one land and every land in one look: between them, each reason to grey a setting.
	const states = STYLES.flatMap((variant, i): [string, TPatternSettings][] => {
		const land = (own: Partial<TLand>, more: Partial<TPatternSettings> = {}) =>
			withLand(own, { variant, size: 50, count: 8, ...more });

		return [
			[`${variant}, lines`, land({})],
			[
				`${variant}, peaks and glow`,
				land({ colorsBy: "peaks", glowStrength: 1, crossLineCount: 6, ...snowFrom(0.3) }),
			],
			[
				`${variant}, mist in a block`,
				land({
					landFill: "mist",
					colorsBy: "height",
					roomBeside: 0.1,
					...NO_ORBS,
				}),
			],
			[
				`${variant}, one color`,
				land({ landFill: "flat" }, { colors: ["#101010", "#f0f0f0"], lineOpacity: 0 }),
			],
			[`${variant}, a line color`, land({ roomAbove: 0 }, { lineColor: "#ff0000" })],
		].slice(0, i === 0 ? undefined : 1) as [string, TPatternSettings][];
	});

	it.each(states)(
		"changes the picture, or says why it doesn't: %s",
		{ timeout: 30_000 },
		(_, base) => {
			const now = drawn(base, small);
			const bad: string[] = [];

			for (const one of ownSettingsOf("ridgelines").filter((own) => !own.isLeftOut?.(base))) {
				const held = ownValueOf(base, one.path);
				const valuesOf = ({ min, max, by = 1 }: IOwnNumber) => [
					min / by,
					(min + max) / 2 / by,
					max / by,
				];
				const values =
					one.type === "number"
						? valuesOf(one)
						: one.type === "choice"
							? one.options.map((option) => option.value)
							: [!held];
				const changes = values.some(
					(value) =>
						value !== held && drawn({ ...base, ...ownPatch(base, one.path, value) }, small) !== now,
				);
				const whyOff = one.whyOff?.(base) ?? null;

				if (changes === (whyOff !== null)) {
					bad.push(`${one.path}: ${whyOff}`);
				}
			}

			expect(bad).toEqual([]);
		},
	);

	it("draws every sun and moon there is, the first the farthest and all behind the land", () => {
		const orbs = withOrbs({ halo: 0.5 }, { style: "ring", x: 0.2 }, { style: "lines", x: 0.8 });
		const names = shapesOf(withLand(orbs)).map((shape) => shape.name);
		const inSky = names.filter((name) => /^(Sun or moon|Halo) /.test(name));
		expect(inSky).toEqual(["Halo 1", "Sun or moon 1", "Sun or moon 2", "Sun or moon 3"]);
		expect(names.indexOf("Sun or moon 3")).toBeLessThan(names.indexOf("Line 1"));
		const without = shapesOf(withLand(NO_ORBS)).map((shape) => shape.name);
		expect(without.some((name) => name.startsWith("Sun or moon"))).toBe(false);
	});

	it("begins the peaks' color at one height, with no blend", () => {
		const lines = linesOf(
			shapesOf(
				withLand(
					{ colorsBy: "peaks", ...snowFrom(0.35), ...NO_ORBS },
					{ variant: "range", height: 0.8 },
				),
			),
		);
		const paints = lines
			.map((line) => line.stroke.paint)
			.filter((paint) => paint.kind === "linear");
		expect(paints.length).toBeGreaterThan(3);

		for (const { stops } of paints) {
			const jumps = stops.filter((stop, i) => i > 0 && stop.offset === stops[i - 1].offset);
			expect(jumps.length).toBeGreaterThan(0);
		}
	});

	it.each(["none", "flat"] as const)(
		"gives land filled with %s a color from each height up",
		(landFill) => {
			const colors = ["#000000", "#0000ff", "#00ff00", "#ff0000"];
			const bands = [
				{ id: "b2", from: 0.45, tone: 1 },
				{ id: "b1", from: 0.15, tone: 0.5 },
			];
			const seenIn = (peakBands: typeof bands) => {
				const settings = withLand(
					{ colorsBy: "peaks", landFill, peakBands, ...NO_ORBS },
					{ variant: "range", height: 0.8, colors },
				);

				return new Set(
					linesOf(shapesOf(settings))
						.flatMap(({ fill, stroke }) => [fill, stroke.paint])
						.flatMap((paint) =>
							paint?.kind === "linear" ? paint.stops.map((stop) => stop.color) : [],
						),
				);
			};
			expect([...seenIn(bands)]).toEqual(expect.arrayContaining(["#00ff00", "#ff0000"]));
			// The order they're kept in means nothing, and one taken away leaves the other.
			expect(seenIn([...bands].reverse())).toEqual(seenIn(bands));
			expect(seenIn(bands.slice(0, 1)).has("#ff0000")).toBe(true);
			expect(seenIn(bands.slice(1)).has("#ff0000")).toBe(false);
		},
	);

	it.each(["mist", "flat"] as const)("lets snow thin out over land filled with %s", (landFill) => {
		const settings = withLand(
			{ colorsBy: "peaks", ...snowFrom(0.35), landFill },
			{ variant: "range", height: 0.8 },
		);
		const colorsIn = linesOf(shapesOf(settings)).flatMap(({ fill, stroke }) =>
			[fill, stroke.paint].filter((paint) => paint?.kind === "linear"),
		);
		expect(colorsIn.length).toBeGreaterThan(3);

		for (const { stops } of colorsIn) {
			expect(stops.some((stop, i) => i > 0 && stop.offset === stops[i - 1].offset)).toBe(false);
		}
	});
});

describe("a sky with several", () => {
	// Over a land of a few lines, since only the sky is looked at.
	const skyIn = (...orbs: Partial<TOrb>[]) =>
		shapesOf(withLand(withOrbs(...orbs), { count: 3 })).filter((shape) =>
			shape.name.startsWith("Sun or moon"),
		);
	/** Whether a shape covers a place, its surfaces left empty counted as holes. */
	const covers = (shape: TShape, x: number, y: number) =>
		topologyOf(shape).surfaces.some(
			(surface) =>
				shape.surfaces[surface.key] !== null &&
				isInsidePolygons(polygonsOfSurface(surface, indexShape(shape)), [x, y]),
		);
	const large = { size: 0.5, x: 0.5, y: 0.25, tone: 1 };
	const small = { size: 0.1, x: 0.5, y: 0.25, tone: 1 };

	const colorOf = ({ fill }: TShape) => (fill?.kind === "solid" ? fill.color : "");

	it("sets a planet's color off from that of a moon in front of it, with no line between", () => {
		const [alone] = skyIn(large);
		const [planet, moon] = skyIn(large, small);
		expect(colorOf(moon)).toBe(colorOf(alone));
		expect(colorOf(planet)).not.toBe(colorOf(alone));
		// It's nearer the ground's color, by more the more separation is asked for.
		const distance = (settings: Partial<TOrb>) =>
			lightnessOf(colorOf(moon)) - lightnessOf(colorOf(skyIn(large, { ...small, ...settings })[0]));
		expect(distance({ separation: 1 })).toBeGreaterThan(distance({}));
		expect(distance({ separation: 0 })).toBe(0);
		// The planet goes on under the moon, so there's nothing between them for the sky to show in.
		expect(covers(planet, 0.5 * 960 + 0.05 * 540, 0.25 * 540)).toBe(true);
		// Of another color it's seen by itself, and clear of it there's nothing to set off.
		expect(colorOf(skyIn({ ...large, tone: 0 }, small)[0])).toBe(
			colorOf(skyIn({ ...large, tone: 0 })[0]),
		);
		expect(colorOf(skyIn({ ...large, x: 0.2 }, { ...small, x: 0.8 })[0])).toBe(colorOf(alone));
	});

	it("tells a long row of one color apart, none of them lost in the sky", () => {
		const row = Array.from({ length: MOST_ORBS }, (_, i) => ({
			...small,
			size: 0.22,
			x: 0.08 + i * 0.075,
		}));
		const colors = skyIn(...row).map(colorOf);
		const [ground, whole] = [lightnessOf(start.colors[0]), lightnessOf(colors[MOST_ORBS - 1])];

		for (const [i, color] of colors.entries()) {
			const shown = (lightnessOf(color) - ground) / (whole - ground);
			expect(shown).toBeGreaterThan(0.5);

			if (i > 0) {
				expect(Math.abs(lightnessOf(color) - lightnessOf(colors[i - 1]))).toBeGreaterThan(0.05);
			}
		}

		// With none, all of them are one color, as one shape would be.
		const melted = skyIn(...row.map((orb) => ({ ...orb, separation: 0 })));
		expect(new Set(melted.map(colorOf)).size).toBe(1);
	});

	it("changes a shade little by little as one moves in front of another", () => {
		const at = (x: number) =>
			lightnessOf(colorOf(skyIn({ ...large, size: 0.3, x: 0.6 }, { ...small, size: 0.3, x })[0]));
		let before = at(0.3);

		for (let x = 0.3; x <= 0.6; x += 0.006) {
			const now = at(x);
			expect(Math.abs(now - before)).toBeLessThan(0.09);
			before = now;
		}
	});

	it.each(["full", "fading", "ring", "lines"] as const)(
		"never shows one behind through a nearer one drawn %s",
		(style) => {
			const [ring, lines] = skyIn(
				{ ...large, style: "ring", size: 0.4, x: 0.6 },
				{ ...large, style: "lines", size: 0.3 },
				{ ...small, style, size: 0.2 },
			);
			// Only as far in under its edge as keeps the sky from showing there.
			const under = style === "fading" ? 1.3 : 0.5;
			const radius = 0.1 * 540;

			for (const shape of [ring, lines]) {
				expect(shape.isHidden).toBe(false);

				for (const [x, y] of placesAlong(shape)) {
					expect(Math.hypot(x - 480, y - 135)).toBeGreaterThan(radius - under);
				}
			}
		},
	);

	it.each(["fading", "ring", "lines"] as const)(
		"shows what's behind it through one drawn %s, as much as its fill leaves",
		(style) => {
			/** How strong the color of the one behind is in the middle of the nearer one. */
			const seenAt = (fillOpacity: number) => {
				const behind = skyIn({ ...large, tone: 0 }, { ...small, style, fillOpacity }).slice(0, -1);
				const hidden = behind
					.filter((shape) => covers(shape, 480, 135))
					.reduce((left, shape) => left * (1 - parseColor(colorOf(shape)).a), 1);
				// Beside it nothing changes, however many times it's drawn.
				const beside = behind.filter((shape) => covers(shape, 480, 60));
				expect(beside.some((shape) => parseColor(colorOf(shape)).a === 1)).toBe(true);

				return 1 - hidden;
			};
			expect(seenAt(1)).toBe(0);
			expect(seenAt(0)).toBe(1);

			for (const fill of [0.8, 0.5, 0.1]) {
				expect(seenAt(fill)).toBeCloseTo(1 - fill, 2);
			}
		},
	);

	it("keeps lines of one color with the sun seen through them from being lost on it", () => {
		const lined = { ...small, style: "lines", fillOpacity: 0 } as const;
		expect(colorOf(skyIn(large, lined)[0])).not.toBe(colorOf(skyIn(large)[0]));
		expect(colorOf(skyIn(large, { ...lined, separation: 0 })[0])).toBe(colorOf(skyIn(large)[0]));
	});

	it("turns its lines and the way it fades, right round without a jump", () => {
		const cover = { ...small, x: 0.45, y: 0.3, size: 0.2 };

		for (const angle of [30, 90, -135, 180]) {
			const [lines] = skyIn({ ...large, style: "lines", angle }, cover);
			const way = (angle / 180) * Math.PI;

			for (const { a, b } of lines.edges) {
				const [from, to] = [a, b].map((id) => lines.points.find((point) => point.id === id));
				const [dx, dy] = [(to?.x ?? 0) - (from?.x ?? 0), (to?.y ?? 0) - (from?.y ?? 0)];
				expect(Math.abs(dx * Math.sin(way) - dy * Math.cos(way))).toBeLessThan(0.05);
			}

			// None of it runs out of the disk, or in under what's nearer.
			for (const [x, y] of placesAlong(lines)) {
				expect(Math.hypot(x - 480, y - 135)).toBeLessThan(135.1);
				expect(Math.hypot(x - 432, y - 162)).toBeGreaterThan(53.5);
			}

			// The strongest at one end of the way it fades and nothing at the other, cut or not.
			for (const nearer of [[], [cover]]) {
				const [fading] = skyIn({ ...large, style: "fading", angle }, ...nearer);
				const box = localBoundsOf(fading);
				const strengthAt = (out: number) =>
					parseColor(
						colorOfGradientAt(fading.fill as TGradientPaint, box, [
							480 - Math.sin(way) * out,
							135 + Math.cos(way) * out,
						]),
					).a;
				expect(strengthAt(-120)).toBeGreaterThan(0.95);
				expect(strengthAt(0)).toBeCloseTo(0.55, 1);
				expect(strengthAt(134)).toBeLessThan(0.03);
			}
		}

		for (const style of ["lines", "fading"] as const) {
			const at = (angle: number) => drawn(withLand(withOrbs({ ...large, style, angle }, cover)));

			if (style === "fading") {
				expect(at(180)).toBe(at(-180));
			}

			expect(at(0)).not.toBe(at(180));
		}
	});

	it("keeps one that's all behind another in the list, hidden", () => {
		const [behind] = skyIn(small, { ...large, style: "fading" });
		expect(behind.isHidden).toBe(true);
		expect(behind.points.length).toBeGreaterThan(0);
	});

	it("names the holes in one the same each time it's made, so they stay holes", () => {
		const moon = { ...small, style: "fading" as const };
		const orbs = withOrbs(large, { ...moon, x: 0.45 }, { ...moon, x: 0.55 });
		const planetOf = () =>
			shapesOf(withLand(orbs)).find((shape) => shape.name === "Sun or moon 1")?.surfaces ?? {};
		expect(Object.keys(planetOf())).toHaveLength(2);
		expect(planetOf()).toEqual(planetOf());
	});

	it("lights the slopes from where each of them is, and by each side light", () => {
		const filled = { landFill: "flat" as const, likeness: 0.9 };
		const landOf = (land: Partial<TLand>) =>
			JSON.stringify(
				linesOf(shapesOf(withLand({ ...filled, ...NO_ORBS, ...land }))).map(({ fill }) => fill),
			);
		const left = landOf(withOrbs({ x: 0.1, slopeLight: 0.8 }));
		const right = landOf(withOrbs({ x: 0.9, slopeLight: 0.8 }));
		const both = landOf(withOrbs({ x: 0.1, slopeLight: 0.8 }, { x: 0.9, slopeLight: 0.8 }));
		expect(new Set([landOf({}), left, right, both]).size).toBe(4);
		const light = start.ridgelines.lights[0];
		const one = landOf({ lights: [{ ...light, strength: -0.6 }] });
		const two = landOf({
			lights: [
				{ ...light, strength: -0.6 },
				{ ...light, id: "l2", strength: 0.6, tint: 1 },
			],
		});
		expect(two).not.toBe(one);
	});

	it.each(ORB_SETTINGS.map((one) => [one.path, one] as const))(
		"is changed by every setting of one of them: %s",
		(path, setting) => {
			const base = {
				...large,
				style: "lines" as const,
				size: 0.3,
				x: 0.4,
				tone: 0.5,
				halo: 0.3,
				slopeLight: 0.4,
				shine: 0.4,
			};
			const land = { landFill: "flat" as const };
			// There's something behind it, or it would have nothing to stand out from.
			const over = (orb: Partial<TOrb>) => withLand({ ...land, ...withOrbs({ size: 0.4 }, orb) });
			const before = drawn(over(base));
			const fromStart = start.ridgelines.orbs[0][path as "size"];
			const [least, most] =
				setting.type === "number"
					? [setting.min, setting.max].map((end) => end / (setting.by ?? 1))
					: ["ring", "ring"];
			const value = most === fromStart ? least : most;
			expect(drawn(over({ ...base, [path]: value }))).not.toBe(before);
		},
	);
});

describe("peaks and valleys put on a land", () => {
	/** How high the land is over its flat line at a place across, on the line nearest to a place down. */
	const highAt = (settings: TPatternSettings, x: number) => {
		const without = { ...settings.ridgelines, landforms: [] };
		const [at, flat] = [settings, { ...settings, ridgelines: without }].map((one) =>
			profilesOf({ ...one, count: 1 }).map((ys) => ys[Math.round(x * BOX.maxX)]),
		);

		return flat[0] - at[0];
	};
	const STILL = { tremble: 0, depth: 0 };

	it("each has a height of its own, and below 0 it's sunk", () => {
		const settings = withLand({ ...STILL, ...MET });
		expect(highAt(settings, 0.3)).toBeGreaterThan(highAt(settings, 0.5) * 1.3);
		expect(highAt(settings, 0.5)).toBeGreaterThan(5);
		expect(highAt(settings, 0.67)).toBeLessThan(-5);
	});

	it("goes from a peak to a valley with no jump", () => {
		const heights = Array.from({ length: 21 }, (_, i) => (i - 10) / 100);
		const at = heights.map((height) =>
			highAt(withLand({ ...STILL, ...withLandforms({ height, width: 0.4 }) }), 0.5),
		);

		for (let i = 1; i < at.length; i++) {
			expect(at[i]).toBeGreaterThanOrEqual(at[i - 1] - 0.01);
			expect(at[i] - at[i - 1]).toBeLessThan(4);
		}
	});

	it.each(["x", "y", "width"] as const)("moves no line far for a little more %s", (path) => {
		for (const value of [0.31, 0.5, 0.72]) {
			const [a, b] = [value, value + 0.0005].map((now) =>
				profilesOf(
					withLand({
						landforms: (MET.landforms ?? []).map((one, i) =>
							i === 0 ? { ...one, [path]: now } : one,
						),
					}),
				),
			);
			const furthest = Math.max(
				...a.map((ys, i) => Math.max(...ys.map((y, x) => Math.abs(y - b[i][x])))),
			);
			expect(furthest).toBeLessThan(5);
		}
	});

	it("leaves the land's own shape alone away from them", () => {
		const range = withLand({ tremble: 0 }, { variant: "range" });
		const with1 = withLand(
			{ tremble: 0, ...withLandforms({ x: 0.1, width: 0.1, height: 0.4 }) },
			{ variant: "range" },
		);
		const [bare, put] = [range, with1].map((one) => profilesOf(one).map((ys) => ys[BOX.maxX - 5]));
		put.forEach((y, i) => {
			expect(y).toBeCloseTo(bare[i], 1);
		});
	});

	it("start as their style does, and stay through another style once placed", () => {
		const shapesIn = (settings: TPatternSettings) =>
			settings.ridgelines.landforms.map((one) => one.shape);
		expect(shapesIn(start)).toEqual(["mountain"]);
		expect(shapesIn(withVariant(start, "crater"))).toEqual(["crater"]);
		expect(shapesIn(withVariant(start, "range"))).toEqual([]);
		const placed = withLand(MET);
		expect(withVariant(placed, "range").ridgelines.landforms).toEqual(MET.landforms);
	});

	it("a throw has one at most, on a plain, and Remix keeps those someone placed with the layout held", () => {
		for (let seed = 1; seed < 60; seed++) {
			const { variant, ridgelines } = randomPattern(seed, "ridgelines");
			const isPlain = variant === "massif" || variant === "crater";
			expect(ridgelines.landforms).toHaveLength(isPlain ? 1 : 0);
			expect(ridgelines.landforms.every((one) => one.height > 0 && !one.isPlaced)).toBe(true);
		}

		const placed = withLand(MET);

		for (const seed of [3, 4, 5]) {
			const held = { ...NOTHING_HELD, layout: true };
			const kept = thrownFrom(placed, seed, held, true).ridgelines.landforms;
			const thrown = thrownFrom(placed, seed, NOTHING_HELD, true).ridgelines.landforms;
			expect(thrown.some((one) => one.isPlaced)).toBe(false);
			// Where they stand in the picture goes by the new land's horizon and front.
			expect(kept.map(({ y, ...one }) => one)).toEqual(
				(MET.landforms ?? []).map(({ y, ...one }) => one),
			);
		}

		expect(thrownFrom(start, 5, NOTHING_HELD, true).ridgelines.landforms).toEqual(
			randomPattern(5, "ridgelines").ridgelines.landforms,
		);
	});

	it("are added, moved and removed by their ids, and their tips dragged to where they show", () => {
		const list = placedListsOf(start)[0];
		const added = list.withAdded(undefined, "valley");
		expect(added.id).toBe("p2");
		expect(added.patch.ridgelines?.landforms[1].height).toBeLessThan(0);
		const put = placedListsOf({ ...start, ...list.withAdded({ x: 0.2, y: 0.6 }).patch })[0];
		expect(put.items[1]).toMatchObject({ x: 0.2, y: 0.6, name: "Peak" });
		expect(list.without("p1").ridgelines?.landforms).toEqual([]);
		// Dragged into the sky, one stands on the horizon.
		expect(list.withMoved("p1", 0.4, 0).ridgelines?.landforms[0]).toMatchObject({
			x: 0.4,
			y: start.ridgelines.roomAbove,
			isPlaced: true,
		});
		const size = { width: 1600, height: 900 };

		for (const tip of [0.3, 0.6]) {
			const moved = placedListsOf({ ...start, ...list.withTip?.("p1", size, tip) })[0].items[0];
			expect(moved.tipIn?.(size)).toBeCloseTo(tip, 1);
			expect(moved.name).toBe(tip < 0.5 ? "Peak" : "Valley");
		}
	});

	it("are named by what they are in the timeline, and take keyframes", () => {
		const settings = withLand(MET);
		expect(patternSettingName(settings, "ridgelines.landforms.p1.height")).toBe("Peak 1 height");
		expect(patternSettingName(settings, "ridgelines.landforms.p3.x")).toBe("Valley 3 across");

		for (const { type, path } of LANDFORM_SETTINGS) {
			expect(isKeyframable(settings, `ridgelines.landforms.p2.${path}`)).toBe(type === "number");
		}
	});
});

describe("adding a sun or moon", () => {
	it("lists every setting one has", () => {
		const held = Object.keys(start.ridgelines.orbs[0]).filter(
			(key) => !["id", "isPlaced"].includes(key),
		);
		expect(ORB_SETTINGS.map((one) => one.path).sort()).toEqual(held.sort());
	});

	it("puts the first on the horizon, and others clear of those there and of the edge", () => {
		let settings = withLand(NO_ORBS);

		for (let i = 0; i < 5; i++) {
			const orb = newOrb(settings);
			const { orbs } = settings.ridgelines;
			const [across, down] = [orb.x * 960, orb.y * 540];
			const radius = (orb.size / 2) * 540;
			expect(across - radius).toBeGreaterThan(0);
			expect(across + radius).toBeLessThan(960);
			expect(down - radius).toBeGreaterThan(0);

			for (const other of orbs) {
				const apart = Math.hypot(across - other.x * 960, down - other.y * 540);
				expect(apart, `${orb.id} and ${other.id}`).toBeGreaterThan(radius + (other.size / 2) * 540);
			}

			settings = withLand({ orbs: [...orbs, orb] });
		}

		const sizes = settings.ridgelines.orbs.map((orb) => orb.size);
		expect(new Set(sizes).size).toBeGreaterThan(2);
	});

	it("gives one put before others a color that's told from theirs", () => {
		for (const [colors, tones] of [
			[
				["#0a1a1f", "#7fd0b0", "#f2f6d8"],
				[0, 1],
			],
			[
				["#1c1226", "#6b3a6e", "#f0715c", "#ffd39a"],
				[0.5, 1],
			],
		] as [string[], number[]][]) {
			for (const tone of tones) {
				const under = withLand(withOrbs({ size: 0.5, x: 0.5, y: 0.25, tone }), { colors });
				const marks = markColorsOf(colors);
				const added = newOrb(under, { x: 0.52, y: 0.2 });
				expect(alikeness(rampOf(marks, added.tone), rampOf(marks, tone))).toBeLessThan(0.2);
			}
		}
	});

	it("puts one where it's asked for, and moves and removes it by its id", () => {
		const settings = withLand(withOrbs({}, { x: 0.2 }));
		const list = placedListsOf(settings).find((one) => one.id === "orbs");
		const { patch, id } = list?.withAdded({ x: 0.7, y: 0.2 }) ?? { patch: {}, id: "" };
		expect(id).toBe("o3");
		expect(patch.ridgelines?.orbs[2]).toMatchObject({ x: 0.7, y: 0.2 });
		expect(list?.withMoved("o2", 0.4, 0.3).ridgelines?.orbs[1]).toMatchObject({ x: 0.4, y: 0.3 });
		expect(list?.without("o1").ridgelines?.orbs.map((orb) => orb.id)).toEqual(["o2"]);
		expect(placedListsOf(startingSettingsOf("waves"))).toEqual([]);
		const full = Array.from({ length: MOST_ORBS }, (_, i) => ({ id: `o${i + 1}` }));
		expect(RidgelinesSchema.safeParse({ orbs: full }).success).toBe(true);
		expect(RidgelinesSchema.safeParse({ orbs: [...full, { id: "o99" }] }).success).toBe(false);
	});

	it("names its settings by its place, and lets them take keyframes", () => {
		const settings = withLand(withOrbs({}, { x: 0.2 }));
		expect(patternSettingName(settings, "ridgelines.orbs.o2.slopeLight")).toBe(
			"Sun or moon 2 slope light",
		);
		expect(isKeyframable(settings, "ridgelines.orbs.o2.x")).toBe(true);
	});
});

describe("a land cut out as a slab", () => {
	const inside = { roomAbove: 0.2, roomBelow: 0.2, roomBeside: 0.2, backWidth: 0.5 };
	const slabOf = (more: Partial<TLand>, variant = "range") =>
		shapesOf(withLand({ ...inside, ...NO_ORBS, ...more }, { variant }));
	const widthOf = (shape: TShape) => {
		const xs = shape.points.map(({ x }) => x);

		return Math.max(...xs) - Math.min(...xs);
	};
	const RIMS = RidgelinesSchema.parse({
		rims: [
			{ id: "r1", drop: 0.1 },
			{ id: "r2", offset: 0.05 },
		],
	}).rims;

	it("narrows towards the back, every line as wide as the slab is there", () => {
		const lines = linesOf(slabOf({ hiddenLines: "shown" }));
		const widths = lines.map(widthOf);
		expect(widths[0]).toBeCloseTo(960 * 0.6 * 0.5, 0);
		expect(widths.at(-1)).toBeCloseTo(960 * 0.6, 0);
		expect(widths.every((width, i) => i === 0 || width > widths[i - 1])).toBe(true);
	});

	it.each(["none", "flat"] as const)(
		"draws as many rims as it's given, filled with %s",
		(landFill) => {
			expect(slabOf({ landFill }).filter(({ name }) => name.startsWith("Rim"))).toHaveLength(0);
			const shapes = slabOf({ landFill, rims: RIMS });
			const rims = shapes.filter(({ name }) => name.startsWith("Rim"));
			expect(rims).toHaveLength(2);
			// The front goes as far down as the rim says, and only filled land has one to fill.
			const lowest = Math.max(...rims[0].points.map(({ y }) => y));
			expect(lowest).toBeCloseTo(540 * 0.9, 0);
			expect(shapes.some(({ name }) => name === "Front")).toBe(landFill === "flat");
		},
	);
});

describe("a random land", () => {
	const thrown = Array.from({ length: 80 }, (_, seed) => randomPattern(seed + 1, "ridgelines"));

	it("leaves every sun and moon solid: seeing through one is for whoever wants it", () => {
		const orbs = thrown.flatMap(({ ridgelines }) => ridgelines.orbs);
		expect(new Set(orbs.map(({ fillOpacity }) => fillOpacity))).toEqual(new Set([1]));
	});

	it("comes in every style, filled and in lines, with a sun and without", () => {
		// All but Waves, which came later and would change what older throws are.
		expect(new Set(thrown.map((one) => one.variant)).size).toBe(STYLES.length - 1);
		expect(new Set(thrown.map((one) => one.ridgelines.landFill)).size).toBe(3);
		expect(new Set(thrown.map((one) => one.ridgelines.orbs[0]?.style)).size).toBeGreaterThan(3);
	});

	it("has more than one sun or moon now and then, each clear of the ground it's on", () => {
		const several = Array.from({ length: 300 }, (_, seed) =>
			randomPattern(seed + 1, "ridgelines"),
		).filter((one) => one.ridgelines.orbs.length > 1);
		expect(several.length).toBeGreaterThan(9);
		expect(several.length).toBeLessThan(60);

		for (const { ridgelines } of several) {
			expect(new Set(ridgelines.orbs.map((orb) => orb.id)).size).toBe(ridgelines.orbs.length);
			// Nobody placed them, so the next throw is free to make another sky.
			expect(ridgelines.orbs.some((orb) => orb.isPlaced)).toBe(false);
		}
	});

	it("holds what a land can hold, and glows on dark grounds only", () => {
		for (const { ridgelines, colors } of thrown) {
			expect(RidgelinesSchema.parse(ridgelines)).toEqual(ridgelines);

			if (ridgelines.glowStrength > 0 || ridgelines.orbs.some((orb) => orb.halo > 0)) {
				expect(lightnessOf(colors[0])).toBeLessThan(0.45);
			}
		}
	});
});
