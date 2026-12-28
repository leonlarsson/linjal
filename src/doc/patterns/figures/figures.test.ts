import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { FIGURES, FigureCardSchema, FiguresSchema } from "#/doc/patterns/figures/figureSchema";
import { makePattern } from "#/doc/patterns/makePattern";

import type { TPattern } from "../patternSchema";
import { ownSettingsOf } from "../settings/ownSettings";

import { FIGURE_SHAPES } from "./figureShapes";
import { figureCardsIn } from "./figures";

const BOX = { minX: 0, minY: 0, maxX: 960, maxY: 540 };

const optionsOf = (figures: object = {}, more: Partial<TPattern> = {}): TPattern => ({
	...DEFAULT_PATTERN,
	kind: "figures",
	variant: "rosette",
	count: 1,
	colors: ["#efede6", "#1c1c1a", "#e4472b", "#2456e0"],
	box: BOX,
	figures: FiguresSchema.parse(figures),
	...more,
});

/** Everything drawn, without the ids that are new each time. */
const looksOf = (options: TPattern) =>
	makePattern(options).shapes.map(({ id: _id, groupId: _groupId, points, edges, ...shape }) => ({
		...shape,
		surfaces: Object.values(shape.surfaces),
		at: points.map(({ x, y }) => [x, y]),
		edges: edges.length,
	}));

const namesOf = (options: TPattern) => makePattern(options).shapes.map(({ name }) => name);

describe("Figures", () => {
	it.each(FIGURES)("%s comes back where it started, and moves on the way", (one) => {
		const at = (flowShift: number) =>
			looksOf(optionsOf({ accentShare: 0.2 }, { variant: one, flowShift }));
		expect(at(1)).toEqual(at(0));
		expect(at(0.37)).not.toEqual(at(0));
	});

	it.each(FIGURES)("%s has the same shapes all through its loop", (one) => {
		const at = (flowShift: number) =>
			namesOf(optionsOf({ accentShare: 0.2 }, { variant: one, flowShift }));
		const still = at(0);

		for (let i = 1; i < 24; i++) {
			expect(at(i / 24)).toEqual(still);
		}
	});

	it.each(FIGURES)("%s stays inside its room, and says what's true of it", (one) => {
		const { shapes } = makePattern(optionsOf({ size: 2.4, captions: 0 }, { variant: one }));

		for (const { points } of shapes) {
			for (const { x, y } of points) {
				expect(x).toBeGreaterThanOrEqual(-0.5);
				expect(x).toBeLessThanOrEqual(960.5);
				expect(y).toBeGreaterThanOrEqual(-0.5);
				expect(y).toBeLessThanOrEqual(540.5);
			}
		}

		expect(FIGURE_SHAPES[one].words.length).toBeGreaterThan(2);
	});

	it("lays as many cards out as asked, over the whole picture, and none on another", () => {
		for (const layout of ["sheet", "strip", "board"]) {
			for (const count of [2, 5, 8, 13]) {
				const cards = figureCardsIn(optionsOf({ layout }, { count }));
				expect(cards).toHaveLength(count);
				const area = cards.reduce((sum, { width, height }) => sum + width * height, 0);
				expect(area).toBeCloseTo(1, 2);
			}
		}
	});

	it("shows every other figure once before one comes up twice", () => {
		const cards = figureCardsIn(optionsOf({ mixedFigures: 1 }, { count: 13 }));
		expect(new Set(cards.map(({ figure }) => figure)).size).toBe(13);
	});

	it("cuts holes in its letters, and in nothing else of the word", () => {
		const wordsOf = (word: string) =>
			makePattern(optionsOf({ word })).shapes.filter(({ name }) => name === "Word");
		// One in the D; two in the B and one in each O.
		expect(wordsOf("DUSK").flatMap(({ surfaces }) => Object.values(surfaces))).toEqual([null]);
		expect(wordsOf("BLOOM").flatMap(({ surfaces }) => Object.values(surfaces))).toHaveLength(4);
	});

	it("puts another word on each card beside the last", () => {
		const { shapes } = makePattern(optionsOf({ captions: 0 }, { count: 4 }));
		const words = shapes.filter(({ name }) => name === "Word").map(({ points }) => points.length);
		expect(new Set(words).size).toBeGreaterThan(1);
	});

	it("draws the same when the cards it dealt are taken over", () => {
		const more = { variant: "orb", count: 6 };
		const cards = figureCardsIn(optionsOf({ layout: "board" }, more));
		const looks = (figures: object) =>
			looksOf(optionsOf({ layout: "board", gap: 0, word: "NOON", ...figures }, more));
		expect(looks({ dealsCards: false, cards })).toEqual(looks({}));
	});

	it("draws its heaviest lines however large the picture is", () => {
		const large = { minX: 0, minY: 0, maxX: 7680, maxY: 4320 };
		const { shapes } = makePattern({
			...optionsOf({ weight: 8, size: 4 }, { variant: "knot" }),
			box: large,
		});
		expect(shapes.length).toBeGreaterThan(0);
	});

	it("says which settings the cards someone placed don't go by", () => {
		const swell = ownSettingsOf("figures").find(({ path }) => path === "figures.swell");
		const whyOff = (figure: string) =>
			swell?.whyOff?.(
				optionsOf({ dealsCards: false, cards: [FigureCardSchema.parse({ id: "a", figure })] }),
			) ?? null;
		expect(whyOff("rosette")).not.toBeNull();
		expect(whyOff("rings")).toBeNull();
	});
});
