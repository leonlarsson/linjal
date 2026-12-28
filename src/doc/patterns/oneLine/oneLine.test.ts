import { describe, expect, it } from "vitest";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { curveOfEdge, pointOnCurve } from "#/doc/geometry/bezier";
import { newDoc } from "#/doc/makers";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { makePattern } from "#/doc/patterns/makePattern";
import {
	MOST_SHAPES,
	OneLineCompanionSchema,
	OneLineFocusSchema,
	OneLineSchema,
} from "#/doc/patterns/oneLine/oneLineSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { PatternSchema } from "#/doc/patterns/patternSchema";
import { randomPattern } from "#/doc/patterns/random";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import type { TShape } from "#/doc/schema/shape";
import { displayListToSvg } from "#/doc/svg/svg";
import { lightnessOf } from "#/lib/color";
import type { TVec } from "#/lib/math";

import { placedListsOf } from "../settings/itemLists";
import type { TOwnSetting } from "../settings/kinds";
import { ownPatch, ownSettingsOf, ownValueOf } from "../settings/ownSettings";

import { drawnPartOf } from "./oneLine";
import { amountIn, amountsOf, lineOf as wholeLineOf } from "./oneLineCourse";
import { COMPANION_SETTINGS, companionListOf, lineShapeSettingsOf } from "./oneLineSettings";

const START = startingSettingsOf("oneLine");
const STYLES = (patternKindOf("oneLine").variants ?? []).map(({ value }) => value);
const FOCUS = OneLineFocusSchema.parse({ id: "f1" });
const COMPANION = OneLineCompanionSchema.parse({ id: "c1" });
const [PULSE] = START.oneLine.pulses;

type TOneLine = TPatternSettings["oneLine"];

const boxOf = (width: number, height: number) => ({ minX: 0, minY: 0, maxX: width, maxY: height });
const BOX = boxOf(640, 400);

const madeWith = (
	settings: Partial<TPatternSettings>,
	oneLine: Partial<TOneLine> = {},
	box = BOX,
): TShape[] =>
	makePattern({ ...START, ...settings, oneLine: { ...START.oneLine, ...oneLine }, box }).shapes;

const lineOf = (shapes: TShape[]) => {
	const found = shapes.find(({ name }) => name === "Line");

	if (!found) {
		throw new Error("No line");
	}

	return found;
};

/** A shape's edges walked from one end to the other, or once round; null when they're not one line. */
const walked = (shape: TShape) => {
	const at = new Map<string, typeof shape.edges>();

	for (const edge of shape.edges) {
		for (const id of [edge.a, edge.b]) {
			at.set(id, [...(at.get(id) ?? []), edge]);
		}
	}

	const ends = [...at].filter(([, edges]) => edges.length === 1).map(([id]) => id);
	const isPlain = [...at.values()].every(({ length }) => length <= 2);

	if (!isPlain || ![0, 2].includes(ends.length) || at.size !== shape.points.length) {
		return null;
	}

	let here = ends[0] ?? shape.edges[0].a;
	const seen = new Set<string>();
	const way: { edge: (typeof shape.edges)[number]; from: string }[] = [];

	while (way.length < shape.edges.length) {
		const next = at.get(here)?.find(({ id }) => !seen.has(id));

		if (!next) {
			return null;
		}

		seen.add(next.id);
		way.push({ edge: next, from: here });
		here = next.a === here ? next.b : next.a;
	}

	return { way, isClosed: ends.length === 0 };
};

/** Places along the line about `step` apart, each with how far along it is and how wide it is there. */
const placesOn = (shape: TShape, step: number) => {
	const line = walked(shape);

	if (!line) {
		throw new Error("Not one line");
	}

	const points = new Map(shape.points.map((point) => [point.id, point]));
	const places: { at: TVec; along: number; width: number }[] = [];
	let along = 0;

	for (const { edge, from } of line.way) {
		const [start, end] = [points.get(edge.a), points.get(edge.b)];

		if (!start || !end) {
			throw new Error("An edge to nowhere");
		}

		const curve = curveOfEdge(edge, [start.x, start.y], [end.x, end.y]);
		const [a, b] = [start, end].map(({ widthShare = 1 }) => widthShare * shape.stroke.width);
		const long = Math.hypot(curve[3][0] - curve[0][0], curve[3][1] - curve[0][1]);
		const count = Math.max(Math.ceil(long / step), 1);

		for (let i = 0; i < count; i++) {
			const t = from === edge.a ? i / count : 1 - i / count;
			const at = pointOnCurve(curve, t);
			const last = places[places.length - 1];
			along += last ? Math.hypot(at[0] - last.at[0], at[1] - last.at[1]) : 0;
			places.push({ at, along, width: a + (b - a) * t });
		}
	}

	return { places, length: along, isClosed: line.isClosed };
};

/** How much further it is round a turn than straight across it: a half circle, and a hair. */
const ROUND_A_TURN = (Math.PI / 2) * 1.04;
/** The same round the sharpest corner of a line that isn't rounded, where coarse runs into fine. */
const ROUND_A_CORNER = 3;

/** The least room there is between two parts of the line further along it than one of its turns. */
const leastGap = (shape: TShape, size: number, further = ROUND_A_TURN) => {
	const { places, length, isClosed } = placesOn(shape, size / 5);
	const cells = new Map<string, number[]>();
	const cellOf = (v: number) => Math.floor(v / size);
	places.forEach(({ at: [x, y] }, i) => {
		const key = `${cellOf(x)},${cellOf(y)}`;
		cells.set(key, [...(cells.get(key) ?? []), i]);
	});
	let least = Number.POSITIVE_INFINITY;
	places.forEach((one, i) => {
		const [cx, cy] = one.at.map(cellOf);

		for (let dx = -1; dx <= 1; dx++) {
			for (let dy = -1; dy <= 1; dy++) {
				for (const j of cells.get(`${cx + dx},${cy + dy}`) ?? []) {
					const other = places[j];
					const apart = other.along - one.along;
					const between = isClosed ? Math.min(apart, length - apart) : apart;
					const far = Math.hypot(one.at[0] - other.at[0], one.at[1] - other.at[1]);

					// Half round a turn from each other, two places are as far apart as it's wide: only
					// what's further along the line than that has come back beside it.
					if (j > i && between > far * further) {
						least = Math.min(least, far - (one.width + other.width) / 2);
					}
				}
			}
		}
	});

	return least;
};

// Every way through a grid is walked in `patternOneLineRoutes.test.ts`: these are the pictures.
const PROPORTIONS = [
	[1, 1],
	[16, 9],
	[9, 19.5],
	[8, 1],
	[1.05, 1],
].map(([across, down]) => {
	const by = Math.sqrt((500 * 320) / (across * down));

	return boxOf(Math.round(across * by), Math.round(down * by));
});

describe("One line", () => {
	it.each(STYLES)(
		"is a single line at any size and proportions: %s",
		{ timeout: 60_000 },
		(variant) => {
			for (const box of PROPORTIONS) {
				for (const size of [9, 40, 120]) {
					for (const detail of [0, 2]) {
						const focuses = [{ ...FOCUS, shape: "heart" as const, detail }];
						const shapes = madeWith({ variant, size, count: 3, stray: 0.5 }, { focuses }, box);
						const line = lineOf(shapes);
						const about = `${variant} ${box.maxX}x${box.maxY} at ${size}, ${detail}`;
						expect(walked(line), about).not.toBeNull();

						for (const { at, width } of placesOn(line, 40).places) {
							const room = Math.min(at[0], at[1], box.maxX - at[0], box.maxY - at[1]);
							expect(room - width / 2, about).toBeGreaterThan(-0.01);
						}
					}
				}
			}
		},
	);

	it.each(STYLES)(
		"never touches itself, however thick, bent, swollen or fine it is: %s",
		(variant) => {
			const looks: [string, Partial<TOneLine>][] = [
				["thickest", { thickness: 0.95 }],
				["square", { thickness: 0.95, roundness: 0 }],
				["wide open", { thickness: 0.95, roundness: 1 }],
				["zigzag", { thickness: 0.7, zigzag: 1 }],
				["swaying", { thickness: 0.9, sways: [{ id: "s1", strength: 1, scale: 0.4 }] }],
				[
					"swaying wide and close at once",
					{
						thickness: 0.9,
						sways: [
							{ id: "s1", strength: 1, scale: 0.6 },
							{ id: "s2", strength: 1, scale: 0.1 },
							{ id: "s3", strength: 1, scale: 0.05 },
						],
					},
				],
				[
					"pulled in",
					{ thickness: 0.9, focuses: [{ ...FOCUS, shape: "disc", detail: 0, pull: 1 }] },
				],
				[
					"pushed out",
					{ thickness: 0.9, focuses: [{ ...FOCUS, shape: "disc", detail: 0, pull: -1 }] },
				],
				[
					"pushed out, all of one thickness",
					{
						thickness: 0.95,
						focuses: [{ ...FOCUS, shape: "disc", detail: 0, pull: -1, swell: 0 }],
					},
				],
				["finer", { thickness: 0.95, focuses: [{ ...FOCUS, shape: "star", detail: 2 }] }],
				[
					"thicker",
					{ thickness: 0.6, focuses: [{ ...FOCUS, shape: "ball", detail: 0, swell: 1 }] },
				],
			];

			for (const [look, oneLine] of looks) {
				const size = 26;
				const line = lineOf(madeWith({ variant, size, count: 2 }, oneLine));
				const finest = look === "finer" ? size / 4 : size;
				expect(leastGap(line, finest), look).toBeGreaterThan(0);
			}
		},
	);

	it("is one stroke from end to end where it has one color and one width, as a plotter wants it", () => {
		for (const variant of STYLES) {
			const shapes = madeWith(
				{ variant, colors: ["#ffffff", "#000000"] },
				{ roundness: 0.5, endDots: [] },
			);
			expect(shapes.map(({ name }) => name)).toEqual(["Backdrop", "Line"]);
			const svg = displayListToSvg(buildDisplayList(newDoc({ ...BOX, shapes }), 0));
			const strokes = [...svg.matchAll(/<path[^>]*stroke-width[^>]*>/g)].map(([path]) => path);
			expect(strokes.length, variant).toBe(1);
			expect(strokes[0].match(/M/g)?.length, variant).toBe(1);
		}
	});

	it("runs from its first color at one end to its last at the other", () => {
		const { colors } = START;
		const line = walked(lineOf(madeWith({ variant: "folded" })));
		const found = line?.way.map(({ edge }) => edge.color) ?? [];
		expect([found[0], found.at(-1)].sort()).toEqual([colors[1], colors.at(-1)].sort());
		// A line that closes comes back to the color it began in.
		const ring = walked(lineOf(madeWith({ variant: "wander" })));
		expect(ring?.isClosed).toBe(true);
	});

	it("hides its joints: where it changes color, what's under it doesn't", () => {
		const looks: Partial<TOneLine>[] = [
			{},
			{ coloring: "bands", colorRuns: 7 },
			{ pulses: [{ ...PULSE, strength: 1 }] },
		];

		for (const oneLine of looks) {
			const shapes = madeWith({ variant: "keys", size: 40 }, oneLine);
			const under = shapes.find(({ name }) => name === "Under the line");
			const jointsOf = (shape: TShape | undefined) => {
				if (!shape) {
					throw new Error("Nothing under it");
				}

				const points = new Map(shape.points.map((point) => [point.id, point]));
				const { way } = walked(shape) ?? { way: [] };

				return way.flatMap(({ edge, from }, i) => {
					const before = way.at(i - 1);
					const point = points.get(from);

					return before && point && before.edge.color !== edge.color ? [point] : [];
				});
			};
			const [over, below] = [jointsOf(lineOf(shapes)), jointsOf(under)];
			expect(over.length).toBeGreaterThan(5);

			for (const joint of over) {
				const near = Math.min(...below.map((p) => Math.hypot(p.x - joint.x, p.y - joint.y)));
				expect(near).toBeGreaterThan(0.5);
			}
		}
	});

	it.each(["dotted", "dashed"] as const)(
		"reads as one line when it's %s: what's nearest is the next along it, not the row beside it",
		(lineStyle) => {
			for (const lineEnds of ["auto", "round", "square"] as const) {
				for (const size of [8, 90]) {
					for (const thickness of [0.05, 0.5, 0.95]) {
						const name = `${lineEnds} ${size} ${thickness}`;
						const { points, edges, stroke } = lineOf(
							madeWith({ variant: "folded", size, lineStyle, lineEnds }, { thickness }),
						);
						const at = new Map(points.map((point) => [point.id, point]));
						const reached = new Set(edges.map(({ b }) => b));
						const left = new Set(edges.map(({ a }) => a));
						// Each dash or dot from where it begins to where it ends, in order along the line.
						const starts = points.filter(({ id }) => left.has(id) && !reached.has(id));
						const ends = points.filter(({ id }) => reached.has(id) && !left.has(id));
						expect(starts.length, name).toBeGreaterThan(3);
						expect(ends.length, name).toBe(starts.length);
						const reach = stroke.cap === "butt" ? 0 : stroke.width;
						// The bare room between it and the row beside it.
						const beside = stroke.width / thickness - stroke.width;

						for (let i = 1; i < starts.length; i++) {
							const [from, to] = [at.get(ends[i - 1].id), at.get(starts[i].id)];
							const gap = Math.hypot((to?.x ?? 0) - (from?.x ?? 0), (to?.y ?? 0) - (from?.y ?? 0));
							expect(gap - reach, name).toBeLessThan(beside * 0.55 + 0.02);
						}
					}
				}
			}
		},
	);

	it("comes back to where it started as each of its motions goes round once", () => {
		const settings = { variant: "folded", size: 40, lineStyle: "dashed" as const };
		// Two of each, every one at a pace of its own.
		const oneLine = OneLineSchema.parse({
			pulses: [
				{ id: "p1", strength: 1 },
				{ id: "p2", strength: 0.7, count: 2, length: 0.1, speed: 3 },
				{ id: "p3", strength: 0.5, count: 5, speed: -2 },
			],
			swells: [
				{ id: "s1", strength: 0.5 },
				{ id: "s2", strength: 0.3, spacing: 2 },
			],
			sways: [
				{ id: "s1", strength: 0.3 },
				{ id: "s2", strength: 0.2, scale: 0.1 },
			],
		});
		const placesOf = (top: Partial<TPatternSettings>, own: Partial<TOneLine>) =>
			madeWith({ ...settings, ...top }, { ...oneLine, ...own }).map(({ points, edges }) => [
				points.map(({ x, y, widthShare = 1 }) =>
					[x, y, widthShare].map((v) => Math.round(v * 100)),
				),
				edges.map(({ color }) => color),
			]);
		const still = placesOf({}, {});

		for (const property of ["flowShift", "lineDashOffset", "colorOffset", "fieldShift"] as const) {
			expect(placesOf({ [property]: 1 }, {}), property).toEqual(still);
			expect(placesOf({ [property]: 0.4 }, {}), property).not.toEqual(still);
		}

		expect(placesOf({}, { drawShift: 1 })).toEqual(still);
	});

	it("runs slow long pulses and quick short ones at once, and back where they're told to", () => {
		const looksOf = (pulses: Partial<TOneLine["pulses"][number]>[], flowShift = 0) =>
			lineOf(
				madeWith(
					{ variant: "spiral", colors: ["#000000", "#ff0000"], flowShift },
					{ pulses: pulses.map((one, i) => ({ ...PULSE, id: `p${i + 1}`, strength: 1, ...one })) },
				),
			).edges.map(({ color }) => color);
		const [slow, quick] = [
			{ count: 2, length: 0.9 },
			{ count: 3, length: 0.1, speed: 2 },
		];
		const both = new Set(looksOf([slow, quick]));
		expect(looksOf([slow, quick])).not.toEqual(looksOf([slow]));
		expect(looksOf([slow, quick])).toEqual(looksOf([{ ...quick }, { ...slow }]));
		expect(both.size).toBeGreaterThan(20);
		// One that's off changes nothing, and a turn of Flow moves each on by its own speed.
		expect(looksOf([slow, { ...quick, strength: 0 }])).toEqual(looksOf([slow]));
		expect(looksOf([quick], 0.25)).toEqual(looksOf([{ ...quick, speed: 1 }], 0.5));
		expect(looksOf([{ ...slow, speed: 0 }], 0.4)).toEqual(looksOf([slow]));
		const back = looksOf([{ ...slow, speed: -1 }], 0.2);
		expect(back).not.toEqual(looksOf([slow], 0.2));
	});

	it("throws each sway and each stretch of hills by its id, so taking one away leaves the rest", () => {
		const bent = (ids: string[]) =>
			JSON.stringify(
				lineOf(
					madeWith({ size: 60 }, { sways: ids.map((id) => ({ id, strength: 0.4, scale: 0.4 })) }),
				).points.map(({ x, y }) => [Math.round(x * 10), Math.round(y * 10)]),
			);
		expect(bent(["s1"])).not.toBe(bent(["s2"]));
		expect(bent(["s1", "s2"])).toBe(bent(["s2", "s1"]));
		const hills = (id: string) => amountIn({ ...FOCUS, id, shape: "hills" }, BOX, 1, "#000000");
		const places: TVec[] = [
			[90, 80],
			[320, 200],
			[500, 330],
		];
		expect(places.map(hills("f1"))).not.toEqual(places.map(hills("f2")));
	});

	it("glows tight and wide at once, and has a dot at the ends it's asked for", () => {
		const glows = [
			{ id: "g1", strength: 0.6, reach: 60 },
			{ id: "g2", strength: 1, reach: 8 },
		];
		const lit = madeWith({ variant: "spiral" }, { glows });
		expect(lit.map(({ name, glow }) => [name, glow.enabled && glow.radius])).toEqual([
			["Backdrop", false],
			["Glow", 60],
			["Under the line", false],
			["Line", 8],
			["Start", false],
			["End", false],
		]);
		// The one below is the very same line, so nothing of it shows but its glow.
		expect(lit[1].edges.map(({ color }) => color)).toEqual(lit[3].edges.map(({ color }) => color));
		const widthOf = (at: "both" | "start" | "end") =>
			madeWith({ variant: "spiral" }, { endDots: [{ id: "d1", at, size: 1 }] })
				.filter(({ name }) => ["Start", "End"].includes(name))
				.map(({ points }) => {
					const xs = points.map(({ x }) => x);

					return Math.max(...xs) - Math.min(...xs);
				});
		const [both, start, end] = [widthOf("both"), widthOf("start"), widthOf("end")];
		expect(start[0]).toBeCloseTo(both[0], 5);
		expect(start[1]).toBeLessThan(both[1] * 0.8);
		expect(end[1]).toBeCloseTo(both[1], 5);
		expect(end[0]).toBeLessThan(both[0] * 0.8);
	});

	it("is taken back from its start, down to a dot, and drawn from its start again", () => {
		const part = (drawShift: number) => drawnPartOf({ ...START.oneLine, drawShift });
		expect(part(0)).toEqual([0, 1]);
		expect(part(0.25)).toEqual([0.5, 1]);
		expect(part(0.75)).toEqual([0, 0.5]);
		const [from, to] = part(0.5);
		expect(to - from).toBeGreaterThan(0);
		expect(to - from).toBeLessThan(1e-5);
		const count = (drawShift: number) => madeWith({ variant: "folded" }, { drawShift }).length;
		expect(count(0.5)).toBe(count(0.2));
	});

	it("runs finer in a shape, and thicker or thinner by how much it's in it", () => {
		const shape = { ...FOCUS, shape: "disc" as const, size: 0.8, softness: 0 };
		const stepsNear = (detail: number) =>
			lineOf(madeWith({ size: 40 }, { focuses: [{ ...shape, detail }] })).points.filter(
				({ x, y }) => Math.hypot(x - 320, y - 200) < 100,
			).length;
		expect(stepsNear(2)).toBeGreaterThan(stepsNear(0) * 4);
		const swollen = lineOf(
			madeWith({ size: 20 }, { focuses: [{ ...shape, detail: 0, swell: 1 }], thickness: 0.3 }),
		);
		const widthsWhere = (isIn: boolean) =>
			swollen.points
				.filter(({ x, y }) => Math.hypot(x - 320, y - 200) < 120 === isIn)
				.map(({ widthShare = 1 }) => widthShare);
		expect(Math.min(...widthsWhere(true))).toBeGreaterThan(Math.min(...widthsWhere(false)) * 1.5);
	});

	it("draws a ball by its shade on paper, and by its light in the dark", () => {
		const ball = { ...FOCUS, shape: "ball" as const };
		const [onPaper, atNight] = ["#ffffff", "#000000"].map((ground) =>
			amountIn(ball, BOX, 1, ground),
		);
		const [lit, shaded]: TVec[] = [
			[270, 140],
			[400, 250],
		];
		expect(onPaper(lit)).toBeLessThan(onPaper(shaded));
		expect(atNight(lit)).toBeGreaterThan(atNight(shaded));
	});

	it("keeps a second line to the first all the way", () => {
		for (const style of ["inline", "casing", "shadow", "track"] as const) {
			const companions = [{ ...COMPANION, style, width: 0.4 }];
			const shapes = madeWith({ variant: "spiral" }, { companions, drawnShare: 0.5 });
			const second = shapes.find(({ name }) => name.toLowerCase() === style);
			expect(second && walked(second), style).toBeTruthy();
			const [long, whole] = [second, lineOf(shapes)].map((one) =>
				one ? placesOn(one, 10).length : 0,
			);
			expect(long / whole, style).toBeCloseTo(style === "track" ? 2 : 1, 1);
		}
	});

	it("is thrown so that the line can be read on its ground", () => {
		for (let seed = 1; seed <= 150; seed++) {
			const { colors, oneLine, lineStyle } = randomPattern(seed, "oneLine");
			const [ground, ...marks] = colors.map(lightnessOf);
			expect(Math.max(...marks.map((mark) => Math.abs(mark - ground))), `${seed}`).toBeGreaterThan(
				0.25,
			);
			expect(lineStyle).toBe("solid");

			// Light only shines in the dark.
			if ([...oneLine.glows, ...oneLine.pulses].some(({ strength }) => strength > 0)) {
				expect(ground, `${seed}`).toBeLessThan(0.4);
			}
		}
	});

	it("has its shapes placed, moved, sized and taken away by hand, wherever they are", () => {
		const size = { width: 1600, height: 900 };
		const withPatch = (settings: TPatternSettings, patch: Partial<TPatternSettings>) => ({
			...settings,
			...patch,
		});
		let settings: TPatternSettings = START;
		// There's none to begin with.
		expect(placedListsOf(settings)[0].items).toEqual([]);

		for (const [i, [x, y]] of [
			[0, 0],
			[1, 1],
			[0.5, 0.5],
			[0.5, 0.5],
		].entries()) {
			const { patch, id } = placedListsOf(settings)[0].withAdded({ x, y }, "star");
			settings = withPatch(settings, patch);
			expect(id).toBe(`f${i + 1}`);
			expect(placedListsOf(settings)[0].items[i]).toMatchObject({ x, y, name: "Star" });
		}

		expect(walked(lineOf(madeWith(settings, settings.oneLine)))).not.toBeNull();
		// Its other handle is as far from its middle as it reaches, whichever side it's shown on.
		const list = placedListsOf(settings)[0];

		for (const [id, tip] of [
			["f1", 0.4],
			["f2", 0.4],
		] as const) {
			const sized = placedListsOf(withPatch(settings, list.withTip?.(id, size, tip) ?? {}))[0];
			expect(sized.items.find((one) => one.id === id)?.tipIn?.(size)).toBeCloseTo(tip, 1);
		}

		const moved = withPatch(settings, list.withMoved("f3", 0.25, 0.75));
		expect(moved.oneLine.focuses[2]).toMatchObject({ x: 0.25, y: 0.75, isPlaced: true });
		// Hills are all over the picture: there's no place to take them by, but they have their number.
		const [first, ...rest] = settings.oneLine.focuses;
		const hilly = {
			...settings,
			oneLine: { ...settings.oneLine, focuses: [{ ...first, shape: "hills" as const }, ...rest] },
		};
		expect(placedListsOf(hilly)[0].items.map((one) => !!one.isEverywhere)).toEqual([
			...[true, false, false, false],
		]);

		// With all of them gone it's a plain line again, and the next one is the first.
		for (const { id } of list.items) {
			settings = withPatch(settings, placedListsOf(settings)[0].without(id));
		}

		expect(settings.oneLine.focuses).toEqual([]);
		expect(placedListsOf(settings)[0].withAdded().id).toBe("f1");
	});
});

/* ------------------------------ every setting, everywhere ------------------------------ */

const { oneLine: PLAIN } = START;

const withShapes = (settings: TPatternSettings, ...shapes: string[]): TPatternSettings => {
	const { oneLine, ...rest } = shapes.reduce<TPatternSettings>(
		(next, shape) => ({ ...next, ...placedListsOf(next)[0].withAdded(undefined, shape).patch }),
		settings,
	);
	// Not at their finest, which takes many times as long and says no more.
	const focuses = oneLine.focuses.map((one) => ({ ...one, detail: Math.min(one.detail, 1) }));

	return { ...rest, oneLine: { ...oneLine, focuses } };
};
const withLines = (settings: TPatternSettings, ...styles: string[]) =>
	styles.reduce<TPatternSettings>(
		(next, style) => ({ ...next, ...companionListOf(next).withAdded(undefined, style).patch }),
		settings,
	);

/** As it starts, but as fine as a small picture takes: what's added to it goes by that. */
const FINE: TPatternSettings = { ...START, size: 30 };

const STATES: Record<string, TPatternSettings> = {
	"as it starts": FINE,
	"with everything on": withLines(
		withShapes(
			{
				...FINE,
				oneLine: {
					...PLAIN,
					nib: 0.4,
					drawnShare: 0.8,
					sways: [{ ...PLAIN.sways[0], strength: 0.3 }],
					swells: [{ ...PLAIN.swells[0], strength: 0.4 }],
					pulses: [{ ...PLAIN.pulses[0], strength: 0.6 }],
					glows: [{ ...PLAIN.glows[0], strength: 0.5 }],
				},
			},
			"heart",
		),
		"inline",
		"casing",
		"shadow",
		"track",
	),
	"with its colors by a shape": withShapes(
		{ ...FINE, oneLine: { ...PLAIN, coloring: "focus" } },
		"band",
		"moon",
	),
	"in one color, with nothing in its lists": {
		...FINE,
		colors: FINE.colors.slice(0, 2),
		oneLine: {
			...PLAIN,
			...{ pulses: [], sways: [], swells: [], glows: [], endDots: [] },
		},
	},
	"dashed, its colors across the picture": {
		...FINE,
		lineStyle: "dashed",
		oneLine: { ...PLAIN, coloring: "place" },
	},
};

/** Small, since each of them draws hundreds. */
const SMALL = boxOf(300, 200);

/** What settings draw, as one text: the same for two that draw alike, to a thousandth of a px. */
const lookOf = (shapes: TShape[]) =>
	JSON.stringify(shapes, (key, value) => {
		if (["id", "groupId", "a", "b"].includes(key)) {
			return undefined;
		}

		return typeof value === "number" ? Math.round(value * 1000) : value;
	});

/** What's wrong with the line as settings draw it, or null: it's one, and never touches itself. */
const faultOf = (settings: TPatternSettings, shapes: TShape[]): string | null => {
	const line = lineOf(shapes);
	const numbers = line.points.flatMap(({ x, y, widthShare = 1 }) => [x, y, widthShare]);

	if (![line.stroke.width, ...numbers].every(Number.isFinite)) {
		return "not a number";
	}

	if (line.points.some(({ x, y }) => x < 0 || y < 0 || x > SMALL.maxX || y > SMALL.maxY)) {
		return "outside the picture";
	}

	if (settings.lineStyle !== "solid") {
		return null;
	}

	if (!walked(line)) {
		return "not one line";
	}

	const further = settings.oneLine.roundness < 0.3 ? ROUND_A_CORNER : ROUND_A_TURN;

	return leastGap(line, settings.size, further) > 0 ? null : "touches itself";
};

/** The values a setting's field can give it: both ends, and some between. */
const valuesOf = <T>(one: TOwnSetting<T>, now: unknown): unknown[] => {
	if (one.type === "switch") {
		return [!now];
	}

	if (one.type === "choice") {
		return one.options.map(({ value }) => value);
	}

	if (one.type === "color") {
		return [null, "#c04030"];
	}

	const { min, max, step, by = 1 } = one;

	return [0, 0.35, 0.5, 0.8, 1].map(
		(share) => (min + Math.round((share * (max - min)) / step) * step) / by,
	);
};

describe("every setting of One line", () => {
	// Between them these reach every reason to leave a setting out, and each style once.
	it.each([
		["keys", "as it starts"],
		["folded", "with everything on"],
		["switchback", "with its colors by a shape"],
		["spiral", "in one color, with nothing in its lists"],
		["wander", "dashed, its colors across the picture"],
	])(
		"changes %s %s, or isn't shown, and never breaks it",
		{ timeout: 60_000 },
		(variant, state) => {
			const base: TPatternSettings = { ...STATES[state], variant };
			const drawn = (settings: TPatternSettings) => makePattern({ ...settings, box: SMALL }).shapes;
			const now = lookOf(drawn(base));
			const bad: string[] = [];
			// Most settings leave the line where it was, and once is enough to look at each.
			const looked = new Map<string, string | null>();
			const faultIn = (settings: TPatternSettings, shapes: TShape[]) => {
				const { points, stroke } = lineOf(shapes);
				const { size, lineStyle, oneLine } = settings;
				const line = JSON.stringify([
					points.map(({ x, y, widthShare }) => [x, y, widthShare]),
					[stroke.width, size, lineStyle, oneLine.roundness < 0.3],
				]);
				const fault = looked.has(line) ? looked.get(line) : faultOf(settings, shapes);
				looked.set(line, fault ?? null);

				return fault;
			};
			const check = (name: string, isLeftOut: boolean, all: TPatternSettings[]) => {
				// Its ends first, which are looked at closer: where it goes wrong if it does.
				const ends = [all[0], all[all.length - 1]].map((next) => ({ next, shapes: drawn(next) }));
				const changes =
					ends.some(({ shapes }) => lookOf(shapes) !== now) ||
					all.slice(1, -1).some((next) => lookOf(drawn(next)) !== now);

				if (changes === isLeftOut) {
					bad.push(`${name}: ${isLeftOut ? "left out, but does something" : "does nothing"}`);
				}

				for (const { next, shapes } of isLeftOut ? [] : ends) {
					const fault = faultIn(next, shapes);

					if (fault) {
						bad.push(`${name}: ${fault}`);
					}
				}
			};

			for (const one of ownSettingsOf("oneLine")) {
				// Pulses go at their speed only as Flow plays.
				if (!one.path.endsWith(".speed")) {
					check(
						one.path,
						!!one.isLeftOut?.(base),
						valuesOf(one, ownValueOf(base, one.path)).map((value) => ({
							...base,
							...ownPatch(base, one.path, value),
						})),
					);
				}
			}

			const { focuses, companions } = base.oneLine;

			for (const item of focuses) {
				for (const one of lineShapeSettingsOf(base)) {
					check(
						`${item.shape} ${one.path}`,
						!!one.isLeftOut?.(item),
						valuesOf(one, null).map((value) => ({
							...base,
							oneLine: {
								...base.oneLine,
								focuses: focuses.map((other) =>
									other === item ? { ...item, [one.path]: value } : other,
								),
							},
						})),
					);
				}
			}

			for (const item of companions) {
				for (const one of COMPANION_SETTINGS) {
					check(
						`${item.style} ${one.path}`,
						!!one.isLeftOut?.(item),
						valuesOf(one, null).map((value) => ({
							...base,
							oneLine: {
								...base.oneLine,
								companions: companions.map((other) =>
									other === item ? { ...item, [one.path]: value } : other,
								),
							},
						})),
					);
				}
			}

			expect(bad.join("\n")).toBe("");
		},
	);

	it("holds with none, one, two and the most of each list", () => {
		const spots = [
			[0, 0],
			[1, 1],
			[0.5, 0.5],
			[0.55, 0.5],
			[1, 0],
			[0, 1],
		];
		const kinds = ["heart", "star", "ball", "moon", "band", "hills"];

		for (const count of [0, 1, 2, MOST_SHAPES]) {
			let settings: TPatternSettings = { ...START, size: 40 };

			for (let i = 0; i < count; i++) {
				const [x, y] = spots[i];
				const [list] = placedListsOf(settings);
				settings = { ...settings, ...list.withAdded({ x, y }, kinds[i]).patch };
			}

			settings = withLines(settings, ...["casing", "inline", "shadow", "track"].slice(0, count));
			const [shapes, lines] = [placedListsOf(settings)[0], companionListOf(settings)];
			expect([shapes.items.length, lines.items.length]).toEqual([count, Math.min(count, 4)]);
			expect(PatternSchema.safeParse({ ...settings, box: BOX }).success).toBe(true);
			expect(
				faultOf(settings, makePattern({ ...settings, box: SMALL }).shapes),
				`${count}`,
			).toBeNull();
			expect(new Set(shapes.items.map(({ id }) => id)).size).toBe(count);
		}
	});
});

describe("a shape in a line that sways", () => {
	it("keeps its outline, and stays where it was put", () => {
		const heart = (strength: number) => {
			const settings = PatternSchema.parse({
				kind: "oneLine",
				box: BOX,
				colors: ["#0a0f1e", "#f6efc6"],
				oneLine: { sways: [{ id: "s1", strength }], focuses: [{ id: "f1", shape: "heart" }] },
			});
			// What's in it on the page, found through where the line there comes from.
			const [{ amountAt }] = amountsOf(settings, BOX);
			const found = wholeLineOf(settings).pieces.flatMap(({ curve, places }) =>
				amountAt(places[0]) >= 0.5 ? [curve[0]] : [],
			);
			const straight = amountIn(settings.oneLine.focuses[0], BOX, settings.seed, "#0a0f1e");

			return { count: found.length, outside: found.filter((at) => straight(at) < 0.5).length };
		};

		for (const strength of [0, 0.5, 1]) {
			const { count, outside } = heart(strength);
			expect(count).toBeGreaterThan(20);
			expect(outside / count, `sway ${strength}`).toBeLessThan(0.02);
		}
	});
});
