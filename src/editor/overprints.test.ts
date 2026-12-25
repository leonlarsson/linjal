import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";

import { buildDisplayList } from "#/doc/displayList";
import {
	docOfOverprint,
	FARTHEST,
	isDarkPaper,
	OverprintSchema,
	type TOverprint,
} from "#/doc/overprint";
import { DEFAULT_PATTERN, PATTERN_KINDS, randomPattern } from "#/doc/patterns";
import { DocSchema } from "#/doc/schema";
import { agentIndex, EXAMPLE_OVERPRINT } from "#/lib/agentGuide";

import {
	OVERPRINT_LINK_VERSION,
	overprintFromLink,
	overprintOfHeld,
	overprintToLink,
} from "./overprintLink";
import {
	INK_SETS,
	inColorsOf,
	inkToAdd,
	OFFERED_PRINTS,
	patternForPlate,
	printAround,
	randomOverprint,
	turnedSheet,
} from "./overprints";
import { DEFAULT_GRID, heldToLink } from "./patternLink";

const isPrintable = (print: TOverprint) => {
	const read = OverprintSchema.safeParse(print);
	expect(read.success, JSON.stringify(read.error?.issues)).toBe(true);
	expect(DocSchema.safeParse(docOfOverprint(print)).success).toBe(true);
	expect(new Set(print.inks.map(({ id }) => id)).size).toBe(print.inks.length);
};

describe("a random print", () => {
	const prints = Array.from({ length: 200 }, (_, seed) => randomOverprint(seed));

	test("is one that can be printed, whatever the seed", () => {
		for (const [seed, print] of prints.entries()) {
			const read = OverprintSchema.safeParse(print);
			expect(read.success, `${seed}: ${JSON.stringify(read.error?.issues)}`).toBe(true);
			expect(print.inks.length).toBeGreaterThan(1);
			for (const { x, y } of print.inks) {
				expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(FARTHEST);
			}
		}
	});

	test("leaves the inks that are held as they are, on a paper like the one they're on", () => {
		const [{ print: before }] = OFFERED_PRINTS;
		const [, held] = before.inks;
		for (let seed = 0; seed < 40; seed++) {
			const next = randomOverprint(seed, { before, heldIds: [held.id] });
			expect(next.inks).toContainEqual(held);
			expect(isDarkPaper(next.paper.color)).toBe(isDarkPaper(before.paper.color));
		}
	});
});

test.each(OFFERED_PRINTS)(
	"$name can be printed, in every set of inks and on every sheet",
	({ print }) => {
		isPrintable(print);
		isPrintable({ ...print, inks: [...print.inks, inkToAdd(print)] });
		isPrintable(turnedSheet(print, "landscape"));
		for (const set of INK_SETS) {
			const inSet = inColorsOf(print, set);
			expect(inSet.paper.color).toBe(set.paperColor);
			expect(inSet.inks.map(({ pattern }) => pattern)).toEqual(
				print.inks.map(({ pattern }) => pattern),
			);
		}
	},
);

test("a pattern of any kind the generator has makes a print", () => {
	const [{ print: before }] = OFFERED_PRINTS;
	for (const { id } of PATTERN_KINDS) {
		const picture = {
			settings: { ...randomPattern(3, id), lineWidth: 40 },
			grid: DEFAULT_GRID,
			width: 800,
			height: 450,
		};
		const print = printAround(patternForPlate(picture, before), 5, before);
		expect(OverprintSchema.safeParse(print).success, id).toBe(true);
	}
});

describe("a print's link", () => {
	test("gives back the print it was made of", () => {
		for (const { print } of OFFERED_PRINTS) {
			expect(overprintFromLink(overprintToLink(print))).toEqual(print);
		}
	});

	test("is what the index for programs says it is", () => {
		const index = agentIndex("https://example.com", [], []);
		const [, link] = index.match(/\/patterns\/overprint#([\w-]+)/) ?? [];
		const print = overprintFromLink(link);
		expect(print?.inks.map(({ color }) => color)).toEqual(
			EXAMPLE_OVERPRINT.inks.map(({ color }) => color),
		);
		isPrintable(print as TOverprint);
		expect(EXAMPLE_OVERPRINT.v).toBe(OVERPRINT_LINK_VERSION);
	});

	test("may leave out all but the inks' patterns", () => {
		const print = overprintOfHeld({ inks: [{ pattern: { kind: "rings" } }, { pattern: {} }] });
		expect(print?.inks.map(({ id }) => id)).toEqual(["ink-1", "ink-2"]);
		expect(print?.inks[1].pattern.kind).toBe(DEFAULT_PATTERN.kind);
		expect(print?.width).toBe(1200);
	});

	test.each([
		["nothing", ""],
		["words", "not a print"],
		["a pattern's link", heldToLink({ v: 1, settings: {} })],
		["an ink without a pattern", heldToLink({ inks: [{ color: "#ff0000" }] })],
		["a pattern that can't be", heldToLink({ inks: [{ pattern: { size: "large" } }] })],
		[
			"two inks of one name",
			heldToLink({
				inks: [
					{ id: "a", pattern: {} },
					{ id: "a", pattern: {} },
				],
			}),
		],
	])("holds no print when it's %s", (_, link) => {
		expect(overprintFromLink(link)).toBeNull();
	});

	/**
	 * Links are public. When this fails, the same link prints something else than it did: raise
	 * `OVERPRINT_LINK_VERSION` and have an older link's print drawn as it was, instead of writing
	 * the new fingerprint here.
	 */
	test("of the first version prints what it did", () => {
		const print = overprintOfHeld({
			v: 1,
			paper: { color: "#f6ecd6" },
			margin: 0.1,
			texture: 0.5,
			inks: [
				{
					id: "sun",
					color: "#ffc526",
					strength: 0.9,
					x: -0.1,
					y: 0.2,
					turn: 30,
					scale: 0.8,
					patternV: 15,
					pattern: { kind: "rings", count: 2, colors: ["#ffffff", "#000000"], seed: 4 },
				},
				{
					id: "lines",
					color: "#3563cf",
					prints: "light",
					patternV: 15,
					pattern: { kind: "stripes", size: 80, colors: ["#ffffff", "#000000"], seed: 2 },
				},
			],
		});
		const list = buildDisplayList(docOfOverprint(print as TOverprint), 0);
		// What it's called inside is new each time.
		const named = list.groups.map(({ shapeId, drawnWithId, layers, ...rest }) => ({
			...rest,
			layers: layers?.map(({ id, ...layer }) => layer),
		}));
		const drawn = JSON.stringify([list.backdrop, named]).replace(
			/-?\d+\.\d+(e-?\d+)?/g,
			(number) => `${Math.round(Number(number) * 100) / 100 || 0}`,
		);
		expect(createHash("sha256").update(drawn).digest("hex").slice(0, 16)).toBe("083bf048b911003f");
	});
});
