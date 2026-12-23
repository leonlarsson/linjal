import { describe, expect, it } from "vitest";

import { add, dot, mod, scale, type TVec } from "#/lib/math";

import { checkDoc } from "./check";
import { newDoc } from "./makers";
import {
	makePattern,
	randomPattern,
	startingSettingsOf,
	type TPatternOptions,
	withKind,
} from "./patterns";
import {
	draftOf,
	hasDraft,
	readOwnDraft,
	showsHookedCross,
	WEAVE_STYLES,
} from "./patternWeaveDrafts";
import { type ILay, type IPass, type IStrand, passesOf } from "./patternWeaveLays";
import { dealtStripes } from "./patternWeaveStripes";
import { WeaveSchema } from "./schema";

type TSettings = Omit<TPatternOptions, "box">;

const BOX = { minX: 0, minY: 0, maxX: 960, maxY: 540 };
const STYLES = WEAVE_STYLES.map(({ value }) => value);

const settingsOf = (
	patch: Partial<Omit<TSettings, "weave">> = {},
	weave: Partial<TSettings["weave"]> = {},
): TSettings => {
	const start = startingSettingsOf("weave");
	return { ...start, ...patch, weave: { ...start.weave, ...weave } };
};

const shapesOf = (settings: TSettings, box = BOX) => makePattern({ ...settings, box }).shapes;

/** Every shape's lines and how they're stroked, to a hundredth of a px. */
const drawn = (settings: TSettings) =>
	JSON.stringify(
		shapesOf(settings).map(({ points, edges, stroke }) => ({
			points: points.map(({ x, y }) => [x, y]),
			edges: edges.map(({ color, width }) => [color, width]),
			stroke,
		})),
		(_, value) => (typeof value === "number" ? Math.round(value * 100) / 100 + 0 : value),
	);

/** Whether a strand is on top of those it crosses at a place along it. */
const floatsAt = ({ floats }: IStrand, at: number) =>
	floats.some(({ from, length, period, count }) =>
		Number.isFinite(count)
			? Array.from({ length: count }, (_, n) => at - from - (n && n * period)).some(
					(into) => into >= 0 && into < length,
				)
			: mod(at - from, period) < length,
	);

/**
 * The lay whose strand is seen on top at a place, as the passes are painted one over another: the
 * last whose strand is there, whole or, over the rest, where it floats. Of the lays `among` alone,
 * where a third may lie on the two in question.
 */
const topIn = (passes: IPass[], place: TVec, among?: string[]) => {
	let top: { lay: ILay; strand: IStrand } | null = null;
	for (const { lay, isFloats } of passes) {
		if (among && !among.includes(lay.name)) {
			continue;
		}
		const [along, across] = [dot(place, lay.along), dot(place, lay.across)];
		const strand = lay.strands.find((one) => Math.abs(across - one.offset) < one.width / 2);
		if (strand && (!isFloats || floatsAt(strand, along))) {
			top = { lay, strand };
		}
	}
	return top;
};

const topAt = (options: TPatternOptions, place: TVec, among?: string[]) =>
	topIn(passesOf(options), place, among);

/** Where two strands cross, from the middle of the picture. */
const crossingOf = (a: ILay, one: IStrand, b: ILay, other: IStrand): TVec => {
	const slant = dot(a.along, b.across);
	const at = (other.offset - one.offset * dot(a.across, b.across)) / slant;
	return add(scale(a.along, at), scale(a.across, one.offset));
};

/** The strands nearest the middle. */
const middleOnes = (lay: ILay, reach = 6) =>
	lay.strands.filter(({ index }) => Math.abs(index) <= reach);

describe("Weave", () => {
	it.each(STYLES.filter(hasDraft))(
		"has the strand on top that its draft says, at every crossing: %s",
		(variant) => {
			for (const angle of [0, 30, -45]) {
				for (const own of [{}, { overCount: 3, underCount: 1, turnEvery: 5 }, { weftScale: 1.7 }]) {
					const settings = settingsOf({ variant, angle, stray: 0.5, cellGap: 0.15 }, own);
					const options = { ...settings, box: BOX };
					const draft = draftOf(variant, settings.weave);
					const [warp, weft] = passesOf(options).map(({ lay }) => lay);
					for (const down of middleOnes(warp)) {
						for (const across of middleOnes(weft)) {
							const isWarpOver = draft.isWarpOver(
								mod(down.index, draft.columns),
								mod(across.index, draft.rows),
							);
							const top = topAt(options, crossingOf(warp, down, weft, across));
							expect(top?.lay.name, `${down.index} over ${across.index}`).toBe(
								isWarpOver ? "Warp" : "Weft",
							);
						}
					}
				}
			}
		},
	);

	it("goes over one and under the next all along every strand, three ways", () => {
		const options = { ...settingsOf({ variant: "hexagonal", size: 20 }), box: BOX };
		const lays = [...new Set(passesOf(options).map(({ lay }) => lay))];
		expect(lays.length).toBe(3);
		for (const lay of lays) {
			for (const strand of middleOnes(lay, 3)) {
				const crossings = lays
					.filter((other) => other !== lay)
					.flatMap((other) => other.strands.map((one) => crossingOf(lay, strand, other, one)))
					.filter(([x, y]) => Math.abs(x) < 300 && Math.abs(y) < 200)
					.map((place) => ({
						at: dot(place, lay.along),
						isOn: topAt(options, place)?.lay.name === lay.name,
					}))
					.sort((a, b) => a.at - b.at);
				expect(crossings.length).toBeGreaterThan(4);
				for (const [i, { isOn }] of crossings.slice(1).entries()) {
					expect(isOn).toBe(!crossings[i].isOn);
				}
			}
		}
	});

	it("weaves cane as a chair is: each strand aslant over all that go one way and under the other", () => {
		const options = { ...settingsOf({ variant: "cane", size: 20 }), box: BOX };
		const lays = [...new Set(passesOf(options).map(({ lay }) => lay))];
		const layCalled = (name: string) => lays.find((one) => one.name === name) as ILay;
		const [down, across] = [layCalled("Down"), layCalled("Across")];
		for (const [name, over, under] of [
			["Falling", down, across],
			["Rising", across, down],
		] as const) {
			const aslant = layCalled(name);
			for (const strand of middleOnes(aslant, 3)) {
				for (const [other, wanted] of [
					[over, name],
					[under, under.name],
				] as const) {
					for (const one of middleOnes(other, 5)) {
						const place = crossingOf(aslant, strand, other, one);
						expect(topAt(options, place, [name, other.name])?.lay.name).toBe(wanted);
					}
				}
			}
		}
		// The pairs themselves are plain cloth.
		for (const one of middleOnes(down, 5)) {
			for (const other of middleOnes(across, 5)) {
				const top = topAt(options, crossingOf(down, one, across, other), ["Down", "Across"]);
				expect(top?.lay.name).toBe(mod(one.index + other.index, 2) === 0 ? "Down" : "Across");
			}
		}
	});

	it("shows houndstooth when a two and two twill takes two colors four by four", () => {
		const colors = ["#ffffff", "#000000", "#ff0000"];
		const options = {
			...settingsOf(
				{ colors, variant: "twill", size: 20, cellGap: 0 },
				{ warpOrder: "turns", warpRun: 4, splitsColors: false },
			),
			box: BOX,
		};
		const [warp, weft] = passesOf(options).map(({ lay }) => lay);
		const strandAt = (lay: ILay, index: number) =>
			lay.strands.find((one) => one.index === index) as IStrand;
		const cloth = Array.from({ length: 8 }, (_, j) =>
			Array.from({ length: 8 }, (_, i) => {
				const place = crossingOf(warp, strandAt(warp, i), weft, strandAt(weft, j));
				return topAt(options, place)?.strand.color === "#000000" ? "#" : ".";
			}).join(""),
		);
		expect(cloth).toEqual([
			"####..##",
			"####.##.",
			"######..",
			"#####..#",
			"##......",
			"#..#....",
			"..##....",
			".##.....",
		]);
	});

	it.each(STYLES)(
		"comes back to where it was after a whole turn of Flow, and of its colors: %s",
		{ timeout: 30_000 },
		(variant) => {
			const { streaks } = settingsOf().weave;
			const still = settingsOf(
				{ variant, size: 40, stray: 0.4 },
				{ streaks: [{ ...streaks[0], share: 0.6, softness: 0.4, speed: -2 }] },
			);
			const now = drawn(still);
			for (const turn of [{ flowShift: 1 }, { flowShift: 3 }, { colorOffset: 1 }]) {
				expect(drawn({ ...still, ...turn }) === now, JSON.stringify(turn)).toBe(true);
			}
			for (const turn of [{ flowShift: 0.4 }, { colorOffset: 0.1 }]) {
				expect(drawn({ ...still, ...turn }) === now, JSON.stringify(turn)).toBe(false);
			}
		},
	);

	it.each(STYLES)(
		"spins some strands another way than the rest, each finish by itself: %s",
		(variant) => {
			const { finishes } = WeaveSchema.parse({
				finishes: [
					{ id: "f1", strands: "weft", gloss: 0.1, widthShare: 0.5 },
					{ id: "f2", strands: "both", share: 0.3, gloss: 0.9 },
				],
			});
			const glossOf = (list: typeof finishes) =>
				passesOf({ ...settingsOf({ variant, size: 40 }, { finishes: list }), box: BOX }).flatMap(
					({ lay }) => lay.strands.map(({ finish }) => ({ sort: lay.sort, gloss: finish?.gloss })),
				);
			const both = glossOf(finishes);
			const second = glossOf(finishes.slice(1));
			expect(new Set(both.map((one) => one.gloss))).toEqual(new Set([undefined, 0.1, 0.9]));
			for (const [i, { sort, gloss }] of both.entries()) {
				// The last lies over the ones before, on the strands it's on without them.
				const under = sort === 0 ? undefined : 0.1;
				expect(gloss).toBe(second[i].gloss ?? under);
			}
			// A stripe with a finish of its own keeps it.
			const { warpStripes } = WeaveSchema.parse({
				warpStripes: [{ id: "t1", finish: { enabled: true, gloss: 0.4 } }],
			});
			const own = { finishes, warpStripes, splitsColors: true };
			const [warp] = passesOf({ ...settingsOf({ variant, size: 40 }, own), box: BOX });
			const { lay } =
				passesOf({ ...settingsOf({ variant, size: 40 }, own), box: BOX }).find(
					(one) => one.lay.sort === 0,
				) ?? warp;
			expect(new Set(lay.strands.map((one) => one.finish?.gloss))).toEqual(new Set([0.4]));
		},
	);

	it("turns its colors a strand at a time, never through one between two of them", () => {
		const settings = settingsOf(
			{ colors: ["#000000", "#ff0000", "#00ff00", "#0000ff"], size: 40 },
			{ warpOrder: "turns", splitsColors: false },
		);
		for (let step = 0; step <= 30; step++) {
			const options = { ...settings, colorOffset: step / 30, box: BOX };
			for (const { lay } of passesOf(options)) {
				for (const { color, next } of lay.strands) {
					expect(settings.colors.slice(1)).toContain(color);
					expect([...settings.colors.slice(1), undefined]).toContain(next?.color);
				}
			}
		}
		// A step on, every strand is in its next color and none is on its way.
		const strandsAt = (colorOffset: number) =>
			passesOf({ ...settings, colorOffset, box: BOX })[0].lay.strands;
		const [before, after] = [strandsAt(0), strandsAt(1 / 3)];
		const marks = settings.colors.slice(1);
		for (const [i, strand] of after.entries()) {
			expect(strand.next).toBeNull();
			expect(strand.color).toBe(marks[(marks.indexOf(before[i].color) + 1) % marks.length]);
		}
	});

	it("opens as it is in every style, still and on its way", { timeout: 60_000 }, () => {
		for (const variant of STYLES) {
			for (const patch of [{}, { flowShift: 0.3, colorOffset: 0.1, angle: 20, hasLines: true }]) {
				const settings = settingsOf(
					{ variant, ...patch },
					{ fiberCount: 3, endRoundness: patch.angle ? 0.5 : 0 },
				);
				const made = makePattern({ ...settings, box: BOX });
				const doc = newDoc({
					width: 960,
					height: 540,
					shapes: made.shapes,
					groups: made.groups,
				});
				const checked = checkDoc(JSON.parse(JSON.stringify(doc)));
				expect(checked.errors, variant).toEqual([]);
				expect(checked.warnings, variant).toEqual([]);
				expect(JSON.parse(JSON.stringify(doc)), variant).toEqual(doc);
			}
		}
	});

	it("gathers thousands of crossings into few shapes, however fine it's asked for", () => {
		const box = { minX: 0, minY: 0, maxX: 1920, maxY: 1080 };
		for (const variant of STYLES) {
			for (const size of [2, 12, 60]) {
				const shapes = shapesOf(
					settingsOf({ variant, size }, { warpOrder: "single", shines: [] }),
					box,
				);
				const lines = shapes.reduce((sum, shape) => sum + shape.edges.length, 0);
				expect(shapes.length, `${variant} at ${size}`).toBeLessThan(400);
				expect(lines, `${variant} at ${size}`).toBeLessThan(60_000);
			}
		}
	});

	it("draws nothing that can't be seen, whichever way it lies", () => {
		for (const angle of [0, 45, 20]) {
			for (const { points, stroke, edges } of shapesOf(settingsOf({ angle })).slice(2)) {
				const width = Math.max(stroke.width, ...edges.map((edge) => edge.width ?? 0));
				const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
				expect(Math.max(...xs) + width / 2).toBeGreaterThan(BOX.minX);
				expect(Math.min(...xs) - width / 2).toBeLessThan(BOX.maxX);
				expect(Math.max(...ys) + width / 2).toBeGreaterThan(BOX.minY);
				expect(Math.min(...ys) - width / 2).toBeLessThan(BOX.maxY);
			}
		}
	});

	it("is flat at no depth: each strand in its own color and nothing else", () => {
		const settings = settingsOf({}, { depth: 0, gloss: 0, shines: [] });
		const colors = new Set(
			shapesOf(settings).flatMap(({ stroke, edges }) =>
				stroke.enabled && stroke.paint.kind === "solid"
					? [stroke.paint.color, ...edges.flatMap(({ color }) => color ?? [])]
					: [],
			),
		);
		expect([...colors].sort()).toEqual([...settings.colors.slice(1)].sort());
	});

	it("is drawn in the same shades made larger along with its picture", () => {
		const shadesAt = (seed: number, by: number) => {
			const settings = randomPattern(seed, "weave");
			const { size, lineWidth, margin } = settings;
			const shapes = shapesOf(
				{ ...settings, size: size * by, lineWidth: lineWidth * by, margin: margin * by },
				{ minX: 0, minY: 0, maxX: BOX.maxX * by, maxY: BOX.maxY * by },
			);
			return [
				...new Set(
					shapes.flatMap(({ name, stroke, edges }) => [
						`${name} ${stroke.paint.kind === "solid" ? stroke.paint.color : stroke.paint.kind}`,
						...edges.map(({ color }) => `${name} ${color}`),
					]),
				),
			].sort();
		};
		for (let seed = 0; seed < 60; seed++) {
			expect([seed, shadesAt(seed, 2)]).toEqual([seed, shadesAt(seed, 0.5)]);
		}
	}, 60_000);

	it("grows smoothly with its size, so it can breathe", () => {
		const at = (size: number) => passesOf({ ...settingsOf({ size }), box: BOX })[0].lay;
		const [small, large] = [at(40), at(40.4)];
		for (const strand of middleOnes(small)) {
			const same = large.strands.find((one) => one.index === strand.index);
			expect(same?.color).toBe(strand.color);
			expect(same?.offset).toBeCloseTo(strand.offset * 1.01, 1);
		}
	});

	it("keeps its strands' own numbers as others come and go", () => {
		const wide = passesOf({ ...settingsOf({ stray: 1 }), box: { ...BOX, maxX: 1920 } })[0].lay;
		const narrow = passesOf({ ...settingsOf({ stray: 1 }), box: BOX })[0].lay;
		for (const strand of narrow.strands) {
			expect(wide.strands.find((one) => one.index === strand.index)?.width).toBe(strand.width);
		}
	});

	it("starts as itself when it's picked, and leaves nothing behind on the next kind", () => {
		const { stray, cellGap, angle } = startingSettingsOf("weave");
		const picked = withKind({ ...startingSettingsOf("triangles"), stray: 1, angle: 77 }, "weave");
		expect(picked).toMatchObject({ kind: "weave", stray, cellGap, angle });
	});
});

describe("a Weave's stripes and areas", () => {
	const stripes = (...list: [number, number, number?][]) =>
		WeaveSchema.parse({
			warpStripes: list.map(([colorNumber, strandCount, widthScale], i) => ({
				id: `t${i + 1}`,
				colorNumber,
				strandCount,
				widthScale,
			})),
		}).warpStripes;
	const areas = (...list: object[]) =>
		WeaveSchema.parse({ areas: list.map((one, i) => ({ id: `a${i + 1}`, ...one })) }).areas;
	const passesFor = (settings: TSettings) => passesOf({ ...settings, box: BOX });
	const laysOf = (settings: TSettings) =>
		passesFor(settings)
			.slice(0, 2)
			.map(({ lay }) => lay);
	/** Whether the warp is on top where each of these strands down crosses each across. */
	const warpTops = (settings: TSettings, isSeen: (strand: IStrand, half: number) => boolean) => {
		const passes = passesFor(settings);
		const [warp, weft] = passes.map(({ lay }) => lay);
		return warp.strands
			.filter((strand) => isSeen(strand, (BOX.maxX - BOX.minX) / 2))
			.flatMap((down) =>
				weft.strands
					.filter((strand) => isSeen(strand, (BOX.maxY - BOX.minY) / 2))
					.map((across) => ({
						down,
						across,
						isWarp: topIn(passes, crossingOf(warp, down, weft, across))?.lay.name === "Warp",
					})),
			);
	};

	it("lie side by side in their colors and widths, over and over", () => {
		const warpStripes = stripes([2, 3], [4, 2, 2], [1, 1, 0.5]);
		const settings = settingsOf({ size: 10, stray: 0, cellGap: 0.1 }, { warpStripes, shines: [] });
		const [warp] = laysOf(settings);
		const shown = warp.strands.filter(({ index }) => index >= 0 && index < 8);
		const { colors } = settings;
		expect(shown.map(({ color }) => colors.indexOf(color) + 1)).toEqual([2, 2, 2, 4, 4, 1, 2, 2]);
		// The fine one laps its neighbors a hair, its gap being too small to see.
		expect(shown.map(({ width }) => Math.round(width * 10) / 10)).toEqual([
			9, 9, 9, 19, 19, 4.7, 9, 9,
		]);
		for (const [i, { offset, width }] of shown.slice(1).entries()) {
			expect(offset - width / 2).toBeGreaterThan(shown[i].offset + shown[i].width / 2);
		}
	});

	it.each(["single", "turns", "tartan", "cabin"] as const)(
		"draw what was dealt once it's listed: %s",
		(warpOrder) => {
			for (const splitsColors of [true, false]) {
				for (const variant of ["twill", "hexagonal"]) {
					const settings = settingsOf(
						{ variant, seed: 5 },
						{ warpOrder, warpRun: 3, splitsColors },
					);
					const [warp, weft] = ([0, 1] as const).map((sort) => dealtStripes(settings, sort));
					if (typeof warp === "string" || typeof weft === "string") {
						throw new Error("not listed");
					}
					const listed = {
						...settings.weave,
						warpStripes: warp.stripes,
						mirrorsWarpStripes: warp.isMirrored,
					};
					const withWarp = { ...settings, weave: listed };
					expect(drawn(withWarp)).toBe(drawn(settings));
					// Three ways split their colors three ways, which one list for two of them can't say.
					if (variant === "twill" || !splitsColors) {
						const both = {
							...listed,
							weftStripes: weft.stripes,
							mirrorsWeftStripes: weft.isMirrored,
						};
						expect(drawn({ ...settings, weave: both })).toBe(drawn(settings));
					}
				}
			}
		},
	);

	it("are the weft's too where it's the same, unless the colors are split", () => {
		const own = { warpStripes: stripes([2, 4, 2]), weftOrder: "same" as const };
		const weftOf = (splitsColors: boolean) =>
			laysOf(settingsOf({ size: 10, stray: 0 }, { ...own, splitsColors }))[1].strands[0].width;
		expect(weftOf(false)).toBeGreaterThan(weftOf(true) * 1.9);
	});

	it("have a finish of their own, and leave the rest theirs", () => {
		const warpStripes = stripes([2, 2], [3, 2]);
		const finished = warpStripes.map((one, i) =>
			i === 0 ? one : { ...one, finish: { ...one.finish, enabled: true, fiberCount: 4 } },
		);
		const namesOf = (list: typeof warpStripes) =>
			shapesOf(settingsOf({ size: 40 }, { warpStripes: list })).map((shape) => shape.name);
		expect(namesOf(warpStripes)).not.toContain("Warp fibers");
		expect(namesOf(finished)).toContain("Warp fibers");
		const [warp] = laysOf(settingsOf({ size: 40 }, { warpStripes: finished }));
		for (const { index, finish } of warp.strands) {
			expect(finish !== null).toBe(mod(index, 4) >= 2);
		}
	});

	it("are woven each their own way, one over another, the rest as it was", () => {
		const list = areas(
			{ shape: "checks", strandCount: 5, spacing: 5, style: "basket" },
			{ shape: "border", strandCount: 4, style: "plain" },
		);
		const size = 20;
		for (const uneven of [false, true]) {
			const settings = settingsOf(
				{ variant: "twill", size, stray: 0 },
				uneven ? { warpStripes: stripes([2, 3], [3, 2, 1.5]), areas: list } : { areas: list },
			);
			const isInBand = (n: number) => mod(n + 2, 10) < 5;
			const over = (style: string, a: number, b: number) => {
				const draft = draftOf(style, style === "twill" ? settings.weave : list[0]);
				return draft.isWarpOver(mod(a, draft.columns), mod(b, draft.rows));
			};
			const wrong = warpTops(settings, ({ offset }, half) => Math.abs(offset) < half).filter(
				({ down, across, isWarp }) => {
					const [i, j] = [down.index, across.index];
					const toEdge = Math.min(
						(BOX.maxX - BOX.minX) / 2 - Math.abs(down.offset),
						(BOX.maxY - BOX.minY) / 2 - Math.abs(across.offset),
					);
					return (
						isWarp !==
						(toEdge < size * 4
							? over("plain", i, j)
							: isInBand(i) !== isInBand(j)
								? over("basket", mod(i + 2, 10), mod(j + 2, 10))
								: over("twill", i, j))
					);
				},
			);
			expect(wrong.map(({ down, across }) => `${down.index} over ${across.index}`)).toEqual([]);
		}
	});

	it("leave the others as they are when one goes", () => {
		const list = areas(
			{ shape: "border", strandCount: 3 },
			{ shape: "squares", strandCount: 4, spacing: 9, style: "satin" },
		);
		const settings = settingsOf({ variant: "plain", size: 20 }, { areas: list });
		const without = settingsOf({ variant: "plain", size: 20 }, { areas: list.slice(1) });
		const middleOf = (one: TSettings) =>
			warpTops(one, ({ index }) => Math.abs(index) < 8).map(({ isWarp }) => isWarp);
		expect(middleOf(without)).toEqual(middleOf(settings));
		const none = settingsOf({ variant: "plain", size: 20 }, { areas: [] });
		expect(drawn(none)).toBe(drawn(settingsOf({ variant: "plain", size: 20 })));
	});
});

describe("a random Weave", () => {
	const throws = Array.from({ length: 400 }, (_, seed) => randomPattern(seed, "weave"));

	it("comes in every style, with a woven structure and no mark anyone could mistake", () => {
		expect(new Set(throws.map(({ variant }) => variant))).toEqual(new Set(STYLES));
		for (const { variant, weave } of throws) {
			expect(showsHookedCross(draftOf(variant, weave)), variant).toBe(false);
			expect(readOwnDraft(weave.ownDraft)).toBeTruthy();
		}
	});

	it("is the same each time, and mostly in colors made for it", () => {
		expect(randomPattern(31, "weave")).toEqual(throws[31]);
		expect(throws.every(({ colors }) => new Set(colors).size === colors.length)).toBe(true);
	});

	it("loops, whatever was thrown", { timeout: 30_000 }, () => {
		for (const settings of throws.slice(0, 12)) {
			expect(drawn({ ...settings, flowShift: 1 }) === drawn(settings)).toBe(true);
		}
	});
});
