import { beforeAll, describe, expect, it } from "vitest";

import { buildDisplayList } from "#/doc/displayList";
import { newDoc } from "#/doc/makers";
import { isRepeating, whyNoRepeat } from "#/doc/patternRepeats";
import { DEFAULT_PATTERN, makePattern, type TPatternOptions } from "#/doc/patterns";
import { type TRepeatLayout, wrapOf } from "#/doc/patternWrap";
import { type TWordGround, WordGroundSchema } from "#/doc/schema";
import { colorsAcross, seamFault, sheetFault } from "#/doc/seamTesting";

import { readWords } from "../wordLetters";
import { wordWith } from "../wordLooks";

import { readFontsFromDisk } from "./fontsFromDisk";

const LAYOUTS: TRepeatLayout[] = ["straight", "halfDrop", "brick"];

const worded = (
	word: Parameters<typeof wordWith>[1],
	ground: Partial<TWordGround> = {},
): TPatternOptions => ({
	...DEFAULT_PATTERN,
	kind: "squares",
	coloring: "tiled",
	size: 32,
	colors: ["#1b1b3a", "#f15bb5", "#fee440"],
	repeats: true,
	box: { minX: 0, minY: 0, maxX: 240, maxY: 160 },
	words: [wordWith("Anna", { id: "w1", ...word })],
	wordGround: WordGroundSchema.parse(ground),
});

const drawn = (options: TPatternOptions, shown?: TPatternOptions["box"]) =>
	colorsAcross(
		buildDisplayList(newDoc({ width: 256, height: 256, ...makePattern(options, shown) }), 0),
	);

describe("a word on a tile that repeats", () => {
	beforeAll(async () => {
		readFontsFromDisk();
		await readWords([worded({})]);
	});

	it.each(LAYOUTS)("comes in again at the other edge where it's over one (%s)", (repeatLayout) => {
		const outlines = [{ id: "o1", width: 0.08, color: "#ffffff" }];
		for (const word of [
			{ x: 0.95, y: 0.9, rotation: 20, outlines },
			{ x: 0.1, y: 0.5, fill: "color" as const, outlines },
		]) {
			const options = { ...worded(word), repeatLayout };
			expect(makePattern(options).lacksWords).toBeUndefined();
			const wrap = wrapOf(options.box, repeatLayout);
			// A little past the tile's edges, where what crosses them is looked at.
			const tile = drawn(options, { minX: -1, minY: -1, maxX: 241, maxY: 161 });
			const far = { minX: 90, minY: 70, maxX: 330, maxY: 230 };
			expect(seamFault(tile, wrap)).toBeNull();
			expect(sheetFault(tile, drawn(options, far), wrap, far)).toBeNull();
		}
	});

	it("says why it can't be one where it would be cut at the tile's edge", () => {
		const [plain, rows, rings, going] = [
			worded({}),
			worded({ layout: "rows" }),
			worded({ layout: "rings" }),
			worded({ outlinesRepeat: true }),
		];
		expect(whyNoRepeat(plain)).toBeNull();
		expect(whyNoRepeat(rows)).toMatch(/rows or rings/);
		expect(whyNoRepeat(rings)).toMatch(/rows or rings/);
		expect(whyNoRepeat(going)).toMatch(/Outlines/);
		expect(isRepeating(rows)).toBe(false);
		const behind = (kind: TPatternOptions["kind"]) => {
			const { words: _words, wordGround: _ground, ...another } = { ...DEFAULT_PATTERN, kind };
			return worded({}, { kind: "another", another });
		};
		expect(whyNoRepeat(behind("dots"))).toBeNull();
		expect(whyNoRepeat(behind("rays"))).toMatch(/behind/);
	});
});
