import { describe, expect, it } from "vitest";

import {
	NOTHING_HELD,
	OWN_COLOR_SETTINGS,
	PATTERN_HOLDS,
	seedMatters,
	thrownFrom,
	withFrameOf,
} from "./patternHolds";
import {
	companionListOf,
	newHotspot,
	ownPatch,
	ownSettingsOf,
	ownValueOf,
	placedListsOf,
} from "./patternOwnSettings";
import {
	DEFAULT_PATTERN,
	makePattern,
	PATTERN_KINDS,
	patternKindOf,
	randomPattern,
	type TPatternKind,
} from "./patterns";
import { draftOf, hasDraft, showsHookedCross } from "./patternWeaveDrafts";
import { OneLineFocusSchema, WeaveSchema } from "./schema";

const EVERYTHING_HELD = { kind: true, colors: true, layout: true };
/** Those a hold treats each in a way of its own, and one of each sort of the rest. */
const KINDS = PATTERN_KINDS.map(({ id }) => id).filter(
	(id) => ownSettingsOf(id).length > 0 || ["triangles", "waves", "confetti"].includes(id),
);

describe.each(KINDS)("%s held", (id: TPatternKind) => {
	const from = randomPattern(6, id);
	const throws = [1, 2, 3, 4, 5, 6];

	it("keeps its kind, style and marks through a throw of the rest", () => {
		for (const seed of throws) {
			const thrown = thrownFrom(from, seed, { ...NOTHING_HELD, kind: true });
			expect([thrown.kind, thrown.variant, thrown.markShape]).toEqual([
				from.kind,
				from.variant,
				from.markShape,
			]);
		}
		const palettes = throws.map((seed) =>
			thrownFrom(from, seed, { ...NOTHING_HELD, kind: true }).colors.join(),
		);
		expect(new Set(palettes).size).toBeGreaterThan(2);
	});

	it("keeps its colors, and how they're laid where that's its own to say", () => {
		const laysColors = patternKindOf(id).uses.includes("coloring");
		for (const seed of throws) {
			const thrown = thrownFrom(from, seed, { ...NOTHING_HELD, colors: true });
			expect([thrown.colors, thrown.colorShares, thrown.lineColor]).toEqual([
				from.colors,
				from.colorShares,
				from.lineColor,
			]);
			if (laysColors) {
				expect([thrown.coloring, thrown.gradientShape]).toEqual([
					from.coloring,
					from.gradientShape,
				]);
			} else if (thrown.kind !== id) {
				// Facets shade the first color alone: the rest would be held and never seen.
				expect(thrown.coloring).not.toBe("facets");
			}
		}
	});

	it("keeps its layout through a remix, which then changes the look alone", () => {
		for (const seed of throws) {
			const thrown = thrownFrom(from, seed, { ...NOTHING_HELD, layout: true }, true);
			// How a kind deals its own colors is the look too, and thrown with it.
			const dealt = OWN_COLOR_SETTINGS.reduce(
				(next, path) => ({ ...next, ...ownPatch(next, path, ownValueOf(from, path)) }),
				thrown,
			);
			expect({ ...from, seed: 0 }).toEqual({
				...dealt,
				seed: 0,
				variant: from.variant,
				markShape: from.markShape,
				colors: from.colors,
				colorShares: from.colorShares,
				coloring: from.coloring,
				gradientShape: from.gradientShape,
				shadeStrength: from.shadeStrength,
				lineColor: from.lineColor,
				// How a weave's strands take the colors is a matter of color, and a draft of its style.
				weave: {
					...thrown.weave,
					warpOrder: from.weave.warpOrder,
					warpRun: from.weave.warpRun,
					weftOrder: from.weave.weftOrder,
					weftRun: from.weave.weftRun,
					splitsColors: from.weave.splitsColors,
					ownDraft: from.weave.ownDraft,
				},
			});
		}
	});

	it("keeps its layout on another kind, as large and as many for that one, and one that can be drawn", () => {
		for (const seed of throws) {
			const thrown = thrownFrom(from, seed, { ...NOTHING_HELD, layout: true });
			const [, most] = patternKindOf(thrown.kind).countRange ?? [1, 100];
			expect(thrown.count).toBeGreaterThanOrEqual(1);
			expect(thrown.count).toBeLessThanOrEqual(most * 1.5);
			expect(thrown.lineWidth).toBe(from.lineWidth);
			expect(thrown.angle).toBe(from.angle);
			const box = { minX: 0, minY: 0, maxX: 320, maxY: 200 };
			expect(makePattern({ ...thrown, box }).shapes.length).toBeGreaterThan(0);
		}
	});

	it("held whole, leaves the seed alone to change", () => {
		for (const seed of throws) {
			for (const keepsKind of [false, true]) {
				const thrown = thrownFrom(from, seed, EVERYTHING_HELD, keepsKind);
				expect({ ...thrown, seed: from.seed }).toEqual(from);
			}
		}
		const seeds = throws.map((seed) => thrownFrom(from, seed, EVERYTHING_HELD).seed);
		expect(new Set(seeds).size).toBe(throws.length);
	});
});

describe("throws with holds", () => {
	it("are Randomize and Remix as ever with nothing held", () => {
		for (const seed of [1, 20, 300]) {
			expect(thrownFrom(DEFAULT_PATTERN, seed, NOTHING_HELD)).toEqual({
				...DEFAULT_PATTERN,
				...randomPattern(seed),
			});
			expect(thrownFrom(DEFAULT_PATTERN, seed, NOTHING_HELD, true)).toEqual({
				...DEFAULT_PATTERN,
				...randomPattern(seed, DEFAULT_PATTERN.kind),
			});
		}
	});

	it("keep hotspots someone placed, as Remix does", () => {
		const heat = randomPattern(2, "heatmap");
		const point = newHotspot(heat.heat.points, { x: 0.2, y: 0.3 });
		const placed = { ...heat, heat: { ...heat.heat, points: [point] } };
		expect(thrownFrom(placed, 9, NOTHING_HELD, true).heat.points).toEqual([point]);
		expect(thrownFrom(placed, 9, { ...NOTHING_HELD, kind: true }).heat.points).toEqual([point]);
	});

	it("keep a shape or a line someone put in One line, as Remix does, and make thrown ones anew", () => {
		const start = randomPattern(2, "oneLine");
		const plain = { ...start, oneLine: { ...start.oneLine, focuses: [], companions: [] } };
		const [list] = placedListsOf(plain);
		const { patch, id } = list.withAdded({ x: 0.2, y: 0.7 }, "star");
		const shaped = { ...plain, ...patch };
		const placed = { ...shaped, ...companionListOf(shaped).withAdded(undefined, "shadow").patch };
		expect(id).toBe("f1");
		expect(placed.oneLine.focuses).toMatchObject([{ shape: "star", x: 0.2, y: 0.7 }]);
		for (const seed of [3, 9]) {
			for (const [held, keepsKind] of [
				[NOTHING_HELD, true],
				[{ ...NOTHING_HELD, kind: true }, false],
				[{ ...NOTHING_HELD, colors: true }, true],
			] as const) {
				const { focuses, companions } = thrownFrom(placed, seed, held, keepsKind).oneLine;
				expect(focuses).toEqual(placed.oneLine.focuses);
				expect(companions).toEqual(placed.oneLine.companions);
			}
			// One a throw put there is its look's, which the next throw makes anew.
			const thrown = {
				...plain,
				oneLine: { ...plain.oneLine, focuses: [OneLineFocusSchema.parse({ id: "f1", x: 0.2 })] },
			};
			const [next] = thrownFrom(thrown, seed, NOTHING_HELD, true).oneLine.focuses;
			expect(next?.x).not.toBe(0.2);
		}
	});

	it("hold how One line's colors lie on it with its colors, but never by a shape it hasn't", () => {
		const runs = { ...DEFAULT_PATTERN, kind: "oneLine" as const };
		const bands = {
			...runs,
			oneLine: { ...runs.oneLine, coloring: "bands" as const, colorRuns: 7 },
		};
		const byShape = { ...runs, oneLine: { ...runs.oneLine, coloring: "focus" as const } };
		for (let seed = 1; seed < 30; seed++) {
			const held = { ...NOTHING_HELD, colors: true };
			const { coloring, colorRuns } = thrownFrom(bands, seed, held, true).oneLine;
			expect([coloring, colorRuns]).toEqual(["bands", 7]);
			for (const thrown of [
				thrownFrom(byShape, seed, held, true),
				thrownFrom(bands, seed, { ...NOTHING_HELD, layout: true }, true),
			]) {
				const hasShape = thrown.oneLine.focuses.length > 0;
				expect(thrown.oneLine.coloring === "focus" && !hasShape).toBe(false);
			}
		}
	});

	it("keep motifs someone chose, as Remix does, and leave them behind with the kind", () => {
		const cloth = randomPattern(2, "sashiko");
		const motifs = [{ id: "m1", motif: "waves" as const, share: 0.5, scale: 1.5, turn: 0 }];
		const chosen = { ...cloth, sashiko: { ...cloth.sashiko, motifs } };
		expect(thrownFrom(chosen, 9, NOTHING_HELD, true).sashiko.motifs).toEqual(motifs);
		expect(thrownFrom(chosen, 9, { ...NOTHING_HELD, kind: true }).sashiko.motifs).toEqual(motifs);
		for (const seed of [1, 2, 3]) {
			const other = thrownFrom(chosen, seed, { ...NOTHING_HELD, layout: true });
			expect(other.sashiko).toEqual(
				other.kind === "sashiko" ? chosen.sashiko : randomPattern(seed).sashiko,
			);
		}
	});

	it("keep how a kind deals its own colors with the colors, and not with the layout", () => {
		const cloth = randomPattern(2, "sashiko");
		const { threadColoring, accentShare, shadeVariation } = {
			threadColoring: "line" as const,
			accentShare: 0.77,
			shadeVariation: 0.03,
		};
		const sewn = {
			...cloth,
			sashiko: { ...cloth.sashiko, threadColoring, accentShare, shadeVariation },
		};
		for (const seed of [1, 2, 3]) {
			const own = randomPattern(seed, "sashiko").sashiko;
			expect(thrownFrom(sewn, seed, { ...NOTHING_HELD, colors: true }, true).sashiko).toEqual({
				...own,
				threadColoring,
				accentShare,
				shadeVariation,
			});
			expect(thrownFrom(sewn, seed, { ...NOTHING_HELD, layout: true }, true).sashiko).toEqual({
				...sewn.sashiko,
				threadColoring: own.threadColoring,
				accentShare: own.accentShare,
				shadeVariation: own.shadeVariation,
			});
		}
	});

	it("keep a sky someone changed, and lights of their own, but throw one that was thrown", () => {
		const land = randomPattern(2, "ridgelines");
		const placed = { ...land, ...placedListsOf(land)[1].withAdded({ x: 0.2, y: 0.3 }).patch };
		const { orbs } = placed.ridgelines;
		expect(orbs.length).toBe(land.ridgelines.orbs.length + 1);
		// Each is what it was; where it is goes by the new land (`patternSky.test.ts`).
		const kept = thrownFrom(placed, 9, NOTHING_HELD, true).ridgelines.orbs;
		expect(kept.map((orb, i) => ({ ...orb, x: orbs[i].x, y: orbs[i].y }))).toEqual(orbs);
		expect(thrownFrom(land, 9, NOTHING_HELD, true).ridgelines).toEqual(
			randomPattern(9, "ridgelines").ridgelines,
		);
		const [light] = land.ridgelines.lights;
		const lights = [light, { ...light, id: "l2", strength: -0.5 }];
		const lit = { ...land, ridgelines: { ...land.ridgelines, lights } };
		expect(thrownFrom(lit, 9, NOTHING_HELD, true).ridgelines.lights).toEqual(lights);
	});

	it("hold how a land lays its colors with the colors", () => {
		const land = randomPattern(2, "ridgelines");
		const peakBands = [
			{ id: "b1", from: 0.3, tone: 0.5 },
			{ id: "b2", from: 0.7, tone: 1 },
		];
		const byPeaks = {
			...land,
			ridgelines: { ...land.ridgelines, colorsBy: "peaks" as const, peakLine: 0.42, peakBands },
		};
		for (const seed of [1, 2, 3, 4]) {
			const { ridgelines } = thrownFrom(byPeaks, seed, { ...NOTHING_HELD, colors: true }, true);
			expect([ridgelines.colorsBy, ridgelines.peakLine]).toEqual(["peaks", 0.42]);
			expect(ridgelines.peakBands).toEqual(peakBands);
		}
	});

	it("give a land its own settings when the layout of another kind is held", () => {
		for (let seed = 1, seen = 0; seen < 3; seed++) {
			const thrown = thrownFrom(randomPattern(4, "waves"), seed, { ...NOTHING_HELD, layout: true });
			if (thrown.kind === "ridgelines") {
				seen++;
				expect(thrown.ridgelines).toEqual(randomPattern(seed).ridgelines);
			}
		}
	});

	it("keep a weave's stripes and areas whatever is held, and how its strands take the colors with those", () => {
		const { warpStripes, areas } = WeaveSchema.parse({
			warpStripes: [{ id: "t1" }, { id: "t2", colorNumber: 4, widthScale: 2 }],
			areas: [{ id: "a1", shape: "checks" }],
		});
		const plain = randomPattern(2, "weave");
		const own = { mirrorsWarpStripes: true, weftOrder: "same", splitsColors: false } as const;
		const listed = { ...plain, weave: { ...plain.weave, ...own, warpStripes, areas } };
		const drawn = { ...plain, variant: "own", weave: { ...plain.weave, ownDraft: ["110", "011"] } };
		for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
			for (const hold of [null, ...PATTERN_HOLDS]) {
				const held = { ...NOTHING_HELD, ...(hold && { [hold]: true }) };
				const { weave } = thrownFrom(listed, seed, held, true);
				expect(weave).toMatchObject({ ...own, warpStripes, areas });
			}
			const colored = thrownFrom(plain, seed, { ...NOTHING_HELD, colors: true }, true).weave;
			const { warpOrder, warpRun, weftOrder, weftRun, splitsColors } = plain.weave;
			expect(colored).toMatchObject({ warpOrder, warpRun, weftOrder, weftRun, splitsColors });
			const styled = thrownFrom(drawn, seed, { ...NOTHING_HELD, kind: true });
			expect([styled.variant, styled.weave.ownDraft]).toEqual(["own", ["110", "011"]]);
		}
	});

	it("show no hooked cross in a weave, whatever is held of one thrown and joined to another", () => {
		for (let seed = 1; seed <= 60; seed++) {
			const from = randomPattern(seed, "weave");
			for (const hold of PATTERN_HOLDS) {
				const { variant, weave } = thrownFrom(
					from,
					seed * 77,
					{ ...NOTHING_HELD, [hold]: true },
					true,
				);
				if (hasDraft(variant)) {
					expect(showsHookedCross(draftOf(variant, weave)), `${seed} ${hold}`).toBe(false);
				}
			}
		}
	});

	it("put out a glow thrown for a dark ground when the held colors are on paper", () => {
		const paper = { ...randomPattern(3, "heatmap"), colors: ["#fbf7ef", "#d0482f", "#1f3a5f"] };
		let putOut = 0;
		for (let seed = 1; seed < 30; seed++) {
			const thrown = thrownFrom(paper, seed, { ...NOTHING_HELD, colors: true }, true);
			const own = randomPattern(seed, "heatmap");
			if (own.colors[0] < "#404040" && own.heat.glowStrength > 0) {
				putOut++;
				expect(thrown.heat.glowStrength).toBe(0);
			}
		}
		expect(putOut).toBeGreaterThan(0);
	});

	it("carry a frame over", () => {
		const framed = { ...DEFAULT_PATTERN, margin: 40, clipsToMargin: true };
		const { margin, clipsToMargin } = withFrameOf(framed, randomPattern(3));
		expect([margin, clipsToMargin]).toEqual([40, true]);
	});

	it("know when another seed changes nothing: strict hexagons are the same every time", () => {
		const strict = {
			...DEFAULT_PATTERN,
			kind: "hexagons" as const,
			stray: 0,
			coloring: "gradient" as const,
		};
		expect(seedMatters(strict)).toBe(false);
		expect(seedMatters({ ...strict, kind: "cells", stray: 0.8 })).toBe(true);
	});
});
