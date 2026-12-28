import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { colorsSeen } from "#/doc/finishes/finishReading";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { randomPattern } from "#/doc/patterns/random";
import {
	docOfOverprint,
	docOfPlate,
	FARTHEST,
	heldOnSheet,
	INK_SCALES,
	isDarkPaper,
	OverprintSchema,
	plateAlone,
	savedSizeOf,
	type TOverprint,
	type TOverprintInk,
} from "#/doc/print/overprint";
import { DocSchema } from "#/doc/schema";
import { agentIndex, EXAMPLE_OVERPRINT } from "#/lib/agentGuide";
import { lightnessOf } from "#/lib/color";

import { DEFAULT_GRID, heldToLink } from "../patterns/patternLink";

import {
	FIRST_PATTERN_VERSION,
	OVERPRINT_LINK_VERSION,
	overprintFromLink,
	overprintOfHeld,
	overprintToLink,
} from "./overprintLink";
import {
	framedPrint,
	INK_SETS,
	inColorsOf,
	inksSaidOf,
	inkToAdd,
	nameOfOverprint,
	namesOfInks,
	OFFERED_PRINTS,
	PAPERS,
	PLATE_PATTERNS,
	patternForPlate,
	platePatternIn,
	printAround,
	randomOverprint,
	SHEETS,
	turnedSheet,
} from "./overprints";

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

	const quiet = new Set(["plain", "rings", "land"]);
	/** How many there are, one that's printed again counted once. */
	const loudIn = ({ inks }: TOverprint) =>
		new Set(
			inks
				.map(({ pattern }) => platePatternIn(pattern))
				.filter((plate) => !quiet.has(plate?.part ?? ""))
				.map((plate) => plate?.id),
		).size;

	test("has no more than one pattern that isn't quiet, or one printed again", () => {
		for (const print of prints) {
			expect(loudIn(print)).toBeLessThan(2);
		}
	});

	test("has only quiet ones round a loud one that's held, someone's own among them", () => {
		const [poppy, , , signal] = OFFERED_PRINTS;
		const own = printAround({ ...DEFAULT_PATTERN, kind: "guilloche" }, 3);

		for (const [before, held] of [
			[poppy.print, "ink-3"],
			[signal.print, "ink-2"],
			[own, own.inks[2].id],
		] as const) {
			for (let seed = 0; seed < 200; seed++) {
				const next = randomOverprint(seed, { before, heldIds: [held] });
				expect(loudIn(next)).toBe(1);
				expect(next.inks.length).toBeGreaterThan(1);
			}
		}
	});

	test("cuts no disc or ring at its margin, on any sheet", () => {
		for (const { value, width, height } of SHEETS) {
			const { inks } = turnedSheet(OFFERED_PRINTS[0].print, value);
			expect(inks[0].pattern.center).toEqual([0.5, 0.5]);
			const plate = { width: width * 0.85, height: height * 0.85 };
			const far = Math.hypot(plate.width, plate.height) / 2;
			expect(far / 2).toBeLessThan(Math.min(plate.width, plate.height) / 2);
		}
	});
});

/** How much of its sheet a plate prints, from 0 to 1. */
const coverOf = (plate: ReturnType<typeof plateAlone>) => {
	const { groups } = buildDisplayList(docOfPlate(plate), 0);
	const bounds = { minX: 0, minY: 0, maxX: plate.width, maxY: plate.height };

	return colorsSeen(groups, bounds).colors.reduce(
		(sum, { color, share }) => sum + share * (1 - lightnessOf(color)),
		0,
	);
};

test.each(PLATE_PATTERNS)(
	"$name prints neither next to nothing nor a slab",
	{ timeout: 30_000 },
	({ settings }) => {
		const [{ print }] = OFFERED_PRINTS;

		for (let i = 0; i < 15; i++) {
			const sheet = turnedSheet(print, i % 3 === 2 ? "landscape" : "portrait");
			const pattern = { ...settings, seed: i * 41_233 + 13 };
			const cover = coverOf(plateAlone({ ...print.inks[0], pattern }, sheet));
			expect(cover, `seed ${pattern.seed}`).toBeGreaterThan(0.03);
			expect(cover, `seed ${pattern.seed}`).toBeLessThan(0.7);
		}
	},
);

test("a frame goes round the sheet as it's saved, and leaves the sheet itself alone", () => {
	const [{ print }] = OFFERED_PRINTS;
	const framed = {
		...print,
		frames: [
			{ id: "mat", color: "#ffffff", width: 0.05 },
			{ id: "wood", color: "#5b3a26", width: 0.025 },
		],
	};
	expect(savedSizeOf(framed)).toEqual({ width: 1380, height: 1780 });
	const sheet = docOfOverprint(framed);
	const saved = docOfOverprint(framed, { framed: true });
	expect([sheet.width, sheet.height]).toEqual([1200, 1600]);
	expect([saved.width, saved.height]).toEqual([1380, 1780]);
	expect(saved.shapes.length).toBe(sheet.shapes.length + 2);
	expect(DocSchema.safeParse(saved).success).toBe(true);
	const { groups } = buildDisplayList(saved, 0);
	const bounds = { minX: 0, minY: 0, maxX: 1380, maxY: 20 };
	expect(colorsSeen(groups, bounds).colors[0].color).toBe("#5b3a26");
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

test("a pattern brought in is printed as it's cropped, and one that repeats whole", () => {
	const [{ print: before }] = OFFERED_PRINTS;
	const crop = { zoom: 2.5, x: 0.2, y: 0.7, rotation: 30 };
	const cropped = { ...randomPattern(3, "triangles"), crop };
	const inkOfOne = (settings: typeof cropped) => {
		const picture = { settings, grid: DEFAULT_GRID, width: 800, height: 450 };

		return printAround(patternForPlate(picture, before), 5, before).inks[2];
	};
	const ink = inkOfOne(cropped);
	expect(ink.pattern.crop).toEqual(crop);
	// Turned with its plate, it's turned by both.
	const turned = docOfOverprint({ ...before, inks: [{ ...ink, turn: 15, scale: 2 }] });
	const mesh = turned.shapes.find(({ points }) => points.length > 20);
	expect(mesh?.transform.rotation).toBeCloseTo(45);
	expect(mesh?.transform.scaleX).toBeCloseTo(5);
	expect(inkOfOne({ ...cropped, repeats: true }).pattern.crop.zoom).toBe(1);
});

test("a print is called after its patterns, as the page calls them", () => {
	const [poppy, summit] = OFFERED_PRINTS;
	expect(nameOfOverprint(poppy.print)).toBe("Disc and flower");
	expect(nameOfOverprint(summit.print)).toBe("Peaks, disc and range");
	expect(nameOfOverprint({ inks: [] })).toBe("Blank paper");
});

test("inks are called by their colors, and told apart where two are of one", () => {
	const [{ print }] = OFFERED_PRINTS;
	expect(namesOfInks(print)).toEqual(["Yellow", "Red", "Blue"]);
	expect(inksSaidOf(print)).toBe("Yellow, red and blue on cream paper");
	const [yellow, , blue] = print.inks;
	expect(namesOfInks({ inks: [blue, yellow, blue] })).toEqual(["Blue 1", "Yellow", "Blue 2"]);
	expect(inksSaidOf({ ...print, inks: [blue, blue] })).toBe("Blue on cream paper");
	expect(inksSaidOf({ ...print, inks: [] })).toBe("Cream paper");

	for (const set of INK_SETS) {
		expect(PAPERS.map(({ color }) => color)).toContain(set.paperColor);
	}
});

test("an ink stays on the sheet, however far it's sent and however small it is", () => {
	const [{ print }] = OFFERED_PRINTS;
	const [ink] = print.inks;

	for (const scale of [INK_SCALES.min, 1, INK_SCALES.max]) {
		const { x, y } = heldOnSheet({ ...ink, x: 5, y: -5, scale });
		// The disc's own edge, a quarter of the sheet's diagonal from its middle at full size.
		const reach = (Math.hypot(print.width, print.height) / 4) * scale;
		expect((x - 0.5) * print.width).toBeLessThan(reach);
		expect((-0.5 - y) * print.height).toBeLessThan(reach);
	}

	expect(heldOnSheet(ink)).toEqual(ink);
});

describe("a margin", () => {
	const [{ print }] = OFFERED_PRINTS;
	const [disc, , flower] = print.inks;
	const loose = { ...print, clipsToMargin: false };
	const plateMargin = (ink: TOverprintInk, on: TOverprint) => plateAlone(ink, on).margin;

	test("cuts the inks off unless the sheet or the ink says otherwise", () => {
		expect(overprintOfHeld({ inks: [{ pattern: {} }] })).toMatchObject({
			clipsToMargin: true,
			inks: [{ clipsToMargin: null }],
		});
		expect(plateMargin(flower, print)).toBe(print.margin);
		expect(plateMargin(flower, loose)).toBe(0);
		expect(plateMargin({ ...flower, clipsToMargin: false }, print)).toBe(0);
		expect(plateMargin({ ...flower, clipsToMargin: true }, loose)).toBe(print.margin);
		// It lies inside the margin as it is, and is no larger for having none.
		expect(plateMargin(disc, loose)).toBe(print.margin);
	});

	test("is the same on the plate the page lays down as in the print's document", () => {
		for (const ink of print.inks) {
			for (const on of [print, loose]) {
				const { groups } = docOfPlate(plateAlone(ink, on));
				const made = groups.find(({ pattern }) => pattern)?.pattern;
				const inDoc = docOfOverprint({ ...on, inks: [ink] }).groups.find(({ pattern }) => pattern);
				expect(made?.margin).toBe(inDoc?.pattern?.margin);
			}
		}
	});

	test("that isn't kept has a tiling go on to the sheet's edge", () => {
		const stripes = { ...flower, pattern: { ...DEFAULT_PATTERN, kind: "stripes" as const } };
		const reach = (on: TOverprint) => {
			const { shapes } = docOfPlate(plateAlone(stripes, on));

			return Math.min(...shapes.flatMap(({ points }) => points.map(({ x }) => x)));
		};
		expect(reach(loose)).toBeLessThan(reach(print));
	});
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
	test.each([
		[
			"two inks, all of it said",
			{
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
			},
			"083bf048b911003f",
		],
		// The margin, texture, paper, ink and the pattern's version are all what a link leaves out.
		[
			"nothing but patterns",
			{
				inks: [
					{ pattern: { kind: "rings", count: 2, colors: ["#ffffff", "#000000"], seed: 4 } },
					{ pattern: { kind: "chevrons", colors: ["#ffffff", "#000000"], seed: 2 } },
				],
			},
			"2a47b4d30eabe20e",
		],
		[
			"light inks on dark paper",
			{
				v: 1,
				paper: { color: "#14163a" },
				inks: [
					{
						color: "#ff6b9d",
						patternV: 15,
						pattern: { kind: "rings", count: 4, colors: ["#ffffff", "#000000"], seed: 1 },
					},
					{
						color: "#35c4c0",
						patternV: 15,
						pattern: { kind: "stripes", size: 90, colors: ["#ffffff", "#000000"], seed: 5 },
					},
				],
			},
			"3639ee31d0aa0d54",
		],
		// Paper just to either side of where inks go from darkening it to lighting it up.
		[
			"a paper barely pale",
			{ paper: { color: "#646464" }, inks: [{ pattern: {} }] },
			"a26c53d909f6ce3c",
		],
		[
			"a paper barely dark",
			{ paper: { color: "#626262" }, inks: [{ pattern: {} }] },
			"df05d57903a77cae",
		],
		// What's ground, what's all but it, and how thick a coat each of the rest is.
		[
			"patterns of many tones",
			{
				v: 1,
				inks: [
					{
						color: "#3563cf",
						patternV: 15,
						pattern: {
							kind: "hexagons",
							size: 160,
							coloring: "tiled",
							colors: ["#1d2030", "#22263a", "#7a4b8c", "#d98a4e", "#f3e3b5"],
							seed: 8,
						},
					},
					{
						color: "#e4452f",
						prints: "dark",
						patternV: 15,
						pattern: {
							kind: "stripes",
							size: 60,
							colors: ["#f2f2ee", "#e3dccb", "#8f8a7d", "#2b2b2b"],
							seed: 3,
						},
					},
				],
			},
			"91059ed522d74978",
		],
	])("of the first version, with %s, prints what it did", (_, held, fingerprint) => {
		const list = buildDisplayList(docOfOverprint(overprintOfHeld(held) as TOverprint), 0);
		// What it's called inside is new each time.
		const named = list.groups.map(({ shapeId, drawnWithId, layers, ...rest }) => ({
			...rest,
			layers: layers?.map(({ id, ...layer }) => layer),
		}));
		const drawn = JSON.stringify([list.backdrop, named]).replace(
			/-?\d+\.\d+(e-?\d+)?/g,
			(number) => `${Math.round(Number(number) * 100) / 100 || 0}`,
		);
		expect(createHash("sha256").update(drawn).digest("hex").slice(0, 16)).toBe(fingerprint);
	});

	test("of a framed print says so, and one that doesn't has none", () => {
		const [{ print }] = OFFERED_PRINTS;
		const framed = framedPrint(print, true);
		expect(overprintFromLink(overprintToLink(framed))?.frames).toEqual(framed.frames);
		const { frames, ...before } = print;
		expect(overprintOfHeld(before)?.frames).toEqual([]);
	});

	test("without its patterns' version has them of the version prints began with, for good", () => {
		expect(FIRST_PATTERN_VERSION).toBe(15);
	});

	test("can't be of a sheet that's all but a line", () => {
		const print = (width: number, height: number) =>
			overprintOfHeld({ width, height, inks: [{ pattern: {} }] });
		expect(print(16, 8192)).toBeNull();
		expect(print(400, 1600)?.height).toBe(1600);
	});
});
