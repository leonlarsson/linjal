import { describe, expect, it } from "vitest";

import { lightnessOf } from "#/lib/color";
import type { TVec } from "#/lib/math";

import { curveOfEdge, pointOnCurve } from "./bezier";
import { buildDisplayList } from "./displayList";
import { newDoc } from "./makers";
import { drawnPartOf } from "./patternOneLine";
import { amountIn } from "./patternOneLineCourse";
import {
	makePattern,
	patternKindOf,
	randomPattern,
	startingSettingsOf,
	type TPatternOptions,
} from "./patterns";
import { OneLineSchema, type TShape } from "./schema";
import { displayListToSvg } from "./svg";

const START = startingSettingsOf("oneLine");
const STYLES = (patternKindOf("oneLine").variants ?? []).map(({ value }) => value);
const [FOCUS] = START.oneLine.focuses;
const [COMPANION] = START.oneLine.companions;
const [PULSE] = START.oneLine.pulses;

type TSettings = Omit<TPatternOptions, "box">;
type TOneLine = TSettings["oneLine"];

const boxOf = (width: number, height: number) => ({ minX: 0, minY: 0, maxX: width, maxY: height });
const BOX = boxOf(640, 400);

const madeWith = (
	settings: Partial<TSettings>,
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

/** The least room there is between two parts of the line further along it than one of its turns. */
const leastGap = (shape: TShape, size: number) => {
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
					if (j > i && between > far * (Math.PI / 2) * 1.04) {
						least = Math.min(least, far - (one.width + other.width) / 2);
					}
				}
			}
		}
	});
	return least;
};

const PROPORTIONS = [
	[1, 1],
	[4, 3],
	[3, 4],
	[16, 9],
	[9, 16],
	[21, 9],
	[9, 19.5],
	[3, 1],
	[1, 3],
	[8, 1],
	[1.05, 1],
	[7, 5],
].map(([across, down]) => {
	const by = Math.sqrt((500 * 320) / (across * down));
	return boxOf(Math.round(across * by), Math.round(down * by));
});

describe("One line", () => {
	// A hundred pictures or so a style.
	it.each(STYLES)(
		"is a single line at any size and proportions: %s",
		{ timeout: 60_000 },
		(variant) => {
			for (const box of PROPORTIONS) {
				for (const size of [9, 17, 40, 120]) {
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
				for (const size of [8, 20, 38, 90]) {
					for (const thickness of [0.05, 0.2, 0.5, 0.8, 0.95]) {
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
		const placesOf = (top: Partial<TSettings>, own: Partial<TOneLine>) =>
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
});
