import { describe, expect, it } from "vitest";

import { WeaveSchema } from "#/doc/patterns/weave/weaveSchema";
import { mod, seededRandom } from "#/lib/math";

import {
	draftOf,
	floatsOf,
	holdsTogether,
	type IDraft,
	MOST_OWN_STRANDS,
	randomDraft,
	readOwnDraft,
	resizedRows,
	rowsOfDraft,
	satinTies,
	showsHookedCross,
	type TDraftSettings,
	WEAVE_STYLES,
	withCrossing,
} from "./weaveDrafts";
import { OWN_DRAFTS } from "./weaveLooks";

const settings = (own: Partial<TDraftSettings> = {}): TDraftSettings => ({
	...WeaveSchema.parse({}),
	...own,
});

/** One repeat of a draft as a weaver draws it: `#` where the warp is on top. */
const drawn = ({ columns, rows, isWarpOver }: IDraft) =>
	Array.from({ length: rows }, (_, j) =>
		Array.from({ length: columns }, (_, i) => (isWarpOver(i, j) ? "#" : ".")).join(""),
	);

/** The longest any strand floats, over or under. */
const longest = ({ columns, rows, isWarpOver }: IDraft) => {
	const along = (repeat: number, isOver: (n: number) => boolean) =>
		[isOver, (n: number) => !isOver(n)].flatMap((is) =>
			floatsOf(repeat, is).map(({ length }) => length),
		);

	return Math.max(
		...Array.from({ length: columns }, (_, i) => along(rows, (j) => isWarpOver(i, j))).flat(),
		...Array.from({ length: rows }, (_, j) => along(columns, (i) => isWarpOver(i, j))).flat(),
	);
};

const COUNTS = Array.from({ length: 12 }, (_, n) => n + 1);

describe("woven structures", () => {
	it("are what a weaver calls them", () => {
		expect(drawn(draftOf("plain", settings()))).toEqual(["#.", ".#"]);
		// A two and two twill, climbing to the right.
		expect(drawn(draftOf("twill", settings()))).toEqual(["##..", "#..#", "..##", ".##."]);
		expect(drawn(draftOf("twill", settings({ leansLeft: true })))).toEqual([
			"#..#",
			"##..",
			".##.",
			"..##",
		]);
		expect(drawn(draftOf("twill", settings({ overCount: 3, underCount: 1 })))).toEqual([
			"###.",
			"##.#",
			"#.##",
			".###",
		]);
		expect(drawn(draftOf("basket", settings()))).toEqual(["##..", "##..", "..##", "..##"]);
		// An oxford: two down as one, one across.
		expect(drawn(draftOf("basket", settings({ underCount: 1 })))).toEqual(["##..", "..##"]);
	});

	it("hold together, however many strands they go over and under", () => {
		for (const { value: style } of WEAVE_STYLES) {
			for (const overCount of COUNTS) {
				for (const underCount of COUNTS) {
					for (const twillStep of [1, 2, 3, 4, 16]) {
						const draft = draftOf(style, settings({ overCount, underCount, twillStep }));
						expect(
							holdsTogether(draft),
							`${style} ${overCount}/${underCount} step ${twillStep}`,
						).toBe(true);
					}
				}
			}
		}
	});

	it("float no further than they're asked to, where a herringbone turns too", () => {
		for (const [overCount, underCount] of [
			[2, 2],
			[3, 3],
			[3, 1],
			[1, 2],
			[4, 4],
		]) {
			const most = Math.max(overCount, underCount);
			expect(longest(draftOf("twill", settings({ overCount, underCount })))).toBe(most);

			for (const turnEvery of [3, 4, 7, 8]) {
				const turning = draftOf("herringbone", settings({ overCount, underCount, turnEvery }));

				if (overCount === underCount) {
					expect(longest(turning), `${overCount} turning every ${turnEvery}`).toBe(most);
				}
			}
		}

		for (const overCount of [4, 6, 7, 11]) {
			const satin = draftOf("satin", settings({ overCount, underCount: 1 }));
			expect(longest(satin)).toBe(overCount);
		}
	});

	it("break a herringbone where it turns: the next strand does the opposite of the last", () => {
		for (const count of [2, 3, 4]) {
			for (const turnEvery of [4, 5, 8]) {
				const draft = draftOf(
					"herringbone",
					settings({ overCount: count, underCount: count, turnEvery }),
				);
				const column = (i: number) =>
					Array.from({ length: draft.rows }, (_, j) => draft.isWarpOver(mod(i, draft.columns), j));

				for (const turn of [turnEvery, draft.columns]) {
					expect(column(turn)).toEqual(column(turn - 1).map((isOver) => !isOver));
				}
			}
		}
	});

	it("mirror a diamond both ways", () => {
		const draft = draftOf("diamond", settings({ turnEvery: 6 }));

		for (let i = 0; i < draft.columns; i++) {
			for (let j = 0; j < draft.rows; j++) {
				const isOver = draft.isWarpOver(i, j);
				expect(draft.isWarpOver(mod(-i, draft.columns), j)).toBe(isOver);
				expect(draft.isWarpOver(i, mod(-j, draft.rows))).toBe(isOver);
			}
		}
	});

	it("tie a satin down once a repeat, never side by side", () => {
		for (let repeat = 5; repeat <= 24; repeat++) {
			const ties = satinTies(repeat);
			expect([...ties].sort((a, b) => a - b)).toEqual(ties.map((_, i) => i));

			for (const [i, tie] of ties.entries()) {
				const apart = mod(ties[(i + 1) % repeat] - tie, repeat);

				// No satin of six has them all apart, which is why weavers order that one by hand.
				if (repeat !== 6) {
					expect(Math.min(apart, repeat - apart), `${repeat} at ${i}`).toBeGreaterThan(1);
				}
			}
		}

		// The two everyone weaves.
		expect(satinTies(5)).toEqual([0, 2, 4, 1, 3]);
		expect(satinTies(8)).toEqual([0, 3, 6, 1, 4, 7, 2, 5]);
	});
});

describe("floats", () => {
	it("cover what a strand is over and nothing else, whole where the repeat begins", () => {
		expect(floatsOf(4, (n) => n === 3 || n === 0)).toEqual([{ from: 3, length: 2 }]);
		expect(floatsOf(3, () => true)).toEqual([{ from: 0, length: 3 }]);
		expect(floatsOf(3, () => false)).toEqual([]);
		const random = seededRandom(3);

		for (let n = 0; n < 200; n++) {
			const over = Array.from({ length: 1 + Math.floor(random() * 12) }, () => random() < 0.5);
			const found = floatsOf(over.length, (at) => over[at]).flatMap(({ from, length }) =>
				Array.from({ length }, (_, k) => (from + k) % over.length),
			);
			expect(found.sort((a, b) => a - b)).toEqual(
				over.flatMap((isOver, at) => (isOver ? [at] : [])),
			);
		}
	});
});

describe("a draft of one's own", () => {
	it("is read as it's drawn, short rows filled up, and an empty one is plain", () => {
		expect(drawn(readOwnDraft(["11", "0"]) as IDraft)).toEqual(["##", ".."]);
		expect(readOwnDraft([])).toBeNull();
		expect(drawn(draftOf("own", settings({ ownDraft: [] })))).toEqual(["#.", ".#"]);
	});

	it("starts from any style as that style is woven, in whole repeats where they fit", () => {
		for (const { value: style } of WEAVE_STYLES.filter(({ value }) => value !== "own")) {
			const draft = draftOf(style, settings({ turnEvery: 4 }));
			const rows = rowsOfDraft(draft);
			expect(rows.length % draft.rows).toBe(0);
			expect(rows.length).toBeLessThanOrEqual(MOST_OWN_STRANDS);
			const own = readOwnDraft(rows) as IDraft;

			for (let i = 0; i < own.columns * 2; i++) {
				for (let j = 0; j < own.rows * 2; j++) {
					expect(own.isWarpOver(i % own.columns, j % own.rows)).toBe(
						draft.isWarpOver(i % draft.columns, j % draft.rows),
					);
				}
			}

			expect(WeaveSchema.parse({ ownDraft: rows }).ownDraft).toEqual(rows);
		}

		// One too large for it is cut off, but still opens.
		const large = rowsOfDraft(draftOf("herringbone", settings({ turnEvery: 40 })));
		expect(WeaveSchema.parse({ ownDraft: large }).ownDraft).toEqual(large);
	});

	it("changes a crossing at a time, and goes on repeating as it's made larger", () => {
		expect(withCrossing(["10", "01"], 1, 0, true)).toEqual(["11", "01"]);
		expect(withCrossing(["11", "01"], 0, 0, false)).toEqual(["01", "01"]);
		expect(resizedRows(["10", "01"], 3, 4)).toEqual(["101", "010", "101", "010"]);
		expect(resizedRows(["101", "010"], 2, 1)).toEqual(["10"]);
	});

	it("can be one of a few known ones, each different, and cloth", () => {
		expect(new Set(OWN_DRAFTS.map(({ rows }) => rows.join())).size).toBe(OWN_DRAFTS.length);

		for (const { name, rows } of OWN_DRAFTS) {
			expect(WeaveSchema.parse({ ownDraft: rows }).ownDraft).toEqual(rows);
			const draft = readOwnDraft(rows) as IDraft;
			expect(new Set(rows.map((row) => row.length)).size, name).toBe(1);
			expect(holdsTogether(draft), name).toBe(true);
			expect(showsHookedCross(draft), name).toBe(false);
		}
	});
});

describe("a random draft", () => {
	it("is cloth nobody could take for a mark, the same for the same seed", () => {
		const drafts = Array.from({ length: 300 }, (_, seed) => randomDraft(seededRandom(seed)));

		for (const [seed, draft] of drafts.entries()) {
			expect(holdsTogether(draft), `seed ${seed}`).toBe(true);
			expect(longest(draft), `seed ${seed}`).toBeLessThanOrEqual(5);
			// Never plain cloth, which has a style of its own.
			expect(longest(draft), `seed ${seed}`).toBeGreaterThan(1);
			expect(showsHookedCross(draft), `seed ${seed}`).toBe(false);
			expect(drawn(randomDraft(seededRandom(seed)))).toEqual(drawn(draft));
			expect(WeaveSchema.parse({ ownDraft: rowsOfDraft(draft) }).ownDraft.length).toBeGreaterThan(
				3,
			);
		}

		// Hardly two alike.
		expect(new Set(drafts.map((draft) => drawn(draft).join())).size).toBeGreaterThan(200);
	});

	it("knows a hooked cross when it sees one, either way round and in either strand", () => {
		const cross = ["1011100", "1010000", "1111100", "0010100", "1110100", "0000000", "0000000"];
		const mirrored = cross.map((row) => [...row].reverse().join(""));
		const inverse = cross.map((row) => [...row].map((mark) => (mark === "1" ? "0" : "1")).join(""));

		for (const rows of [cross, mirrored, inverse]) {
			expect(showsHookedCross(readOwnDraft(rows) as IDraft)).toBe(true);
		}
	});
});
