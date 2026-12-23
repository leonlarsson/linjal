import { describe, expect, it } from "vitest";

import { lightnessOf } from "#/lib/color";

import { type IOwnNumber, ownPatch, ownSettingsOf, ownValueOf } from "./patternOwnSettings";
import {
	makePattern,
	patternKindOf,
	randomPattern,
	startingSettingsOf,
	type TPatternOptions,
} from "./patterns";
import { type RidgelinesDiscSchema, RidgelinesSchema, type TShape } from "./schema";

type TSettings = Omit<TPatternOptions, "box">;
type TLand = TPatternOptions["ridgelines"];
type TDisc = ReturnType<typeof RidgelinesDiscSchema.parse>;

const BOX = { minX: 0, minY: 0, maxX: 960, maxY: 540 };
const STYLES = (patternKindOf("ridgelines").variants ?? []).map((one) => one.value);

const start: TSettings = {
	...startingSettingsOf("ridgelines"),
	size: 120,
	count: 20,
	lineWidth: 1,
};
const withLand = (land: Partial<TLand>, more: Partial<TSettings> = {}): TSettings => ({
	...start,
	...more,
	ridgelines: { ...start.ridgelines, ...land },
});
const withDisc = (disc: Partial<TDisc>): Partial<TLand> => ({
	discs: [{ ...start.ridgelines.discs[0], ...disc }],
});
const shapesOf = (settings: TSettings, box = BOX) => makePattern({ ...settings, box }).shapes;
const linesOf = (shapes: TShape[]) => shapes.filter((shape) => shape.name.startsWith("Line "));

/** What settings draw, as one text: the same for two that draw alike. */
const drawn = (settings: TSettings, box = BOX) =>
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
const profilesOf = (settings: TSettings) =>
	linesOf(
		shapesOf({ ...settings, ridgelines: { ...settings.ridgelines, hiddenLines: "shown" } }),
	).map(profileOf);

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
		const flat = withLand({ tremble: 0, depth: 0 }, { height: 0, count: 5 });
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

	it.each(STYLES)("draws a line where it's in sight, and nowhere else: %s", (variant) => {
		const settings = withLand({ hiddenLines: "cut" }, { variant, height: 0.7, stray: 0.7 });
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
		const alone = shapesOf(withLand({ hiddenLines: "cut", ...withDisc({ style: "none" }) }));
		expect(alone.some((shape) => shape.name === "Ground")).toBe(false);
	});

	it("takes few curves: a flat line only as many as it's long, and never too many in all", () => {
		const box = { minX: 0, minY: 0, maxX: 1920, maxY: 1080 };
		const pointsIn = (settings: TSettings) =>
			shapesOf(settings, box).reduce((sum, shape) => sum + shape.points.length, 0);
		const flat = withLand({ tremble: 0, ...withDisc({ style: "none" }) }, { height: 0, count: 10 });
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

describe("a flight over the land", () => {
	const inFlight = (settings: TSettings, lines: number) => ({
		...settings,
		flowShift: lines / (settings.count + 1),
	});

	it.each(STYLES)("ends where it began, however often it goes round: %s", (variant) => {
		const settings = withLand({ winding: 0.6, crossLineCount: 6 }, { variant });
		for (const turns of [1, 2, -1]) {
			expect(drawn({ ...settings, flowShift: turns }) === drawn(settings)).toBe(true);
		}
		expect(drawn({ ...settings, flowShift: 0.4 }) === drawn(settings)).toBe(false);
	});

	it.each(STYLES)("lets no line pop in or out, nor jump: %s", (variant) => {
		const settings = withLand({ winding: 0.6 }, { variant, height: 0.7 });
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
	const states = STYLES.flatMap((variant): [string, TSettings][] => {
		const land = (own: Partial<TLand>, more: Partial<TSettings> = {}) =>
			withLand(own, { variant, size: 50, count: 8, ...more });
		return [
			[`${variant}, lines`, land({})],
			[
				`${variant}, peaks and glow`,
				land({ colorsBy: "peaks", glowStrength: 1, crossLineCount: 6, peakLine: 0.3 }),
			],
			[
				`${variant}, mist in a block`,
				land({
					landFill: "mist",
					colorsBy: "height",
					roomBeside: 0.1,
					...withDisc({ style: "none" }),
				}),
			],
			[
				`${variant}, one color`,
				land({ landFill: "flat" }, { colors: ["#101010", "#f0f0f0"], lineOpacity: 0 }),
			],
			[`${variant}, a line color`, land({ roomAbove: 0 }, { lineColor: "#ff0000" })],
		];
	});

	it.each(states)(
		"changes the picture, or says why it doesn't: %s",
		{ timeout: 30_000 },
		(_, base) => {
			const now = drawn(base, small);
			const bad: string[] = [];
			for (const one of ownSettingsOf("ridgelines")) {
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

	it("draws every sun there is, each behind the land", () => {
		const [disc] = start.ridgelines.discs;
		const discs = [
			{ ...disc, halo: 0.5 },
			{ ...disc, id: "d2", style: "ring" as const, x: 0.2 },
			{ ...disc, id: "d3", style: "lines" as const, x: 0.8 },
		];
		const names = shapesOf(withLand({ discs })).map((shape) => shape.name);
		expect(names.filter((name) => name === "Sun")).toHaveLength(3);
		expect(names.filter((name) => name === "Halo")).toHaveLength(1);
		expect(names.lastIndexOf("Sun")).toBeLessThan(names.indexOf("Line 1"));
		expect(shapesOf(withLand({ discs: [] })).some((shape) => shape.name === "Sun")).toBe(false);
	});

	it("begins the peaks' color at one height, with no blend", () => {
		const lines = linesOf(
			shapesOf(
				withLand(
					{ colorsBy: "peaks", peakLine: 0.35, ...withDisc({ style: "none" }) },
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

	it.each(["mist", "flat"] as const)("lets snow thin out over land filled with %s", (landFill) => {
		const settings = withLand(
			{ colorsBy: "peaks", peakLine: 0.35, landFill },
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

describe("a random land", () => {
	const thrown = Array.from({ length: 80 }, (_, seed) => randomPattern(seed + 1, "ridgelines"));

	it("comes in every style, filled and in lines, with a sun and without", () => {
		expect(new Set(thrown.map((one) => one.variant)).size).toBe(STYLES.length);
		expect(new Set(thrown.map((one) => one.ridgelines.landFill)).size).toBe(3);
		expect(new Set(thrown.map((one) => one.ridgelines.discs[0].style)).size).toBeGreaterThan(3);
	});

	it("holds what a land can hold, and glows on dark grounds only", () => {
		for (const { ridgelines, colors } of thrown) {
			expect(RidgelinesSchema.parse(ridgelines)).toEqual(ridgelines);
			if (ridgelines.glowStrength > 0 || ridgelines.discs[0].halo > 0) {
				expect(lightnessOf(colors[0])).toBeLessThan(0.45);
			}
		}
	});
});
