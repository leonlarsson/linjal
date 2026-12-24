import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { STILL, settingsAt, withDuration } from "#/doc/patternMotion";
import { paintPixelLand } from "#/doc/patternPixelLand";
import { DEFAULT_PATTERN, makePattern, PATTERN_FAMILIES, PATTERN_KINDS } from "#/doc/patterns";
import { freshTopologyOf } from "#/doc/topology";
import { APP_URL } from "#/lib/app";

import {
	EXAMPLE_SIZE,
	EXAMPLES_SHOWN,
	exampleInHand,
	examplesOf,
	examplesToShow,
	type IPatternExample,
	type IPatternExampleFile,
	MOVING_EXAMPLES,
	mixedExamples,
	PATTERN_EXAMPLES,
} from "./patternExamples";
import { DEFAULT_GRID, patternFromLink } from "./patternLink";

const FOLDER = "examples/patterns";
const FALLBACK = { settings: DEFAULT_PATTERN, grid: DEFAULT_GRID, width: 1920, height: 1080 };
const NAMES = readdirSync(FOLDER)
	.filter((file) => file.endsWith(".json"))
	.map((file) => file.replace(/\.json$/, ""));
const fileOf = (name: string): IPatternExampleFile & Record<string, unknown> =>
	JSON.parse(readFileSync(`${FOLDER}/${name}.json`, "utf8"));

/** What follows `/patterns#` in its link: the file, but for what only the list says about it. */
const linkOf = (name: string) => {
	const { name: _name, note: _note, ...held } = fileOf(name);
	return Buffer.from(JSON.stringify(held)).toString("base64url");
};

const pictureOf = (name: string) => patternFromLink(`#${linkOf(name)}`, FALLBACK);

const lineOf = ({ id, name, kindName, styleName, seconds, note }: IPatternExample) => {
	const details = [kindName, styleName, seconds > 0 && `${seconds} s`].filter(Boolean).join(", ");
	return `- **[${name}](${APP_URL}/patterns#${linkOf(id)})** (${details})${note && `: ${note}`}`;
};

/** The README, written from the files: every example with its link, by its kind's family. */
const readmeOf = (examples: IPatternExample[]) =>
	[
		"# Pattern examples",
		"Patterns to start from, still and moving, offered on the patterns page and in the editor's pattern settings (one click puts one in hand to change), and kept to look back at and to check against. Each file is what follows `/patterns#` in a link, as JSON (`{ v, pattern, width, height, motion }`, see `/llms.txt`), with a `name` and a `note` on what makes it work.",
		"**To add one**, put its file here, named by its name in lower case with dashes for spaces, and run `pnpm examples`, which writes this list and checks every file: that it opens, that a moving one loops without a jump and that nothing drops out between its frames. There's no other list to put it in. What it has to be to get in is in `AGENTS.md`, under *Pattern examples*; what was learned making the moving ones is in `docs/drawing-documents.md`, under *Patterns that move*.",
		...PATTERN_FAMILIES.map(({ id, name }) => ({
			name,
			found: examples.filter((one) => one.family === id),
		}))
			.filter(({ found }) => found.length > 0)
			.flatMap(({ name, found }) => [`## ${name}`, found.map(lineOf).join("\n")]),
	]
		.join("\n\n")
		.concat("\n");

// Small, so every frame is quick to make; what moves moves the same at any size.
const BOX = { minX: 0, minY: 0, maxX: 640, maxY: 360 };

describe("the pattern examples", () => {
	it("are all offered, each file by itself", () => {
		expect(PATTERN_EXAMPLES.map((one) => one.id).sort()).toEqual([...NAMES].sort());
		expect(new Set(PATTERN_EXAMPLES.map((one) => one.name)).size).toBe(NAMES.length);
	});

	it.each(NAMES)("%s opens as it's listed, at the size examples are made for", (name) => {
		const picture = pictureOf(name);
		const file = fileOf(name);
		expect(file.name, `${name}.json has no name`).toBeTruthy();
		expect(file.note, `${name}.json has no note`).toBeTruthy();
		expect(PATTERN_KINDS.map((kind) => kind.id)).toContain(file.pattern?.kind);
		expect(picture).toMatchObject(EXAMPLE_SIZE);
		const example = PATTERN_EXAMPLES.find((one) => one.id === name);
		expect(example?.settings).toEqual(picture?.settings);
		expect(example?.kind).toBe(picture?.settings.kind);
		expect(example?.seconds).toBe(picture?.motion?.duration ?? 0);
	});

	// `pnpm examples` writes it.
	it("are listed in their README, which is written from the files", async () => {
		await expect(readmeOf(PATTERN_EXAMPLES)).toMatchFileSnapshot(`../../${FOLDER}/README.md`);
	});

	it("are each settings of their own", () => {
		const nameBySettings = new Map<string, string>();
		for (const { id, settings } of PATTERN_EXAMPLES) {
			const key = JSON.stringify(settings);
			expect(nameBySettings.get(key), `${id} is the same as this one`).toBeUndefined();
			nameBySettings.set(key, id);
		}
	});
});

// Settled by eye, pixel by pixel: whatever's added to the kind, these two don't change.
describe("the two lakes", () => {
	it.each([
		["mountain-lake", 0, "aeb30c031774"],
		["mountain-lake", 80 / 192, "05f51fd54a39"],
		["forest-shore", 0, "84fbdb5ee967"],
	])("%s is drawn as it was, %f of the way round", (name, flowShift, print) => {
		const settings = PATTERN_EXAMPLES.find((one) => one.id === name)?.settings;
		const box = { minX: 0, minY: 0, maxX: 1920, maxY: 1080 };
		const { pixels, palette } = paintPixelLand({
			...DEFAULT_PATTERN,
			...settings,
			flowShift,
			box,
		});
		const drawn = createHash("sha1").update(new Uint8Array(pixels.buffer));
		expect(drawn.update(palette.colors.join()).digest("hex").slice(0, 12)).toBe(print);
	});
});

describe("the moving pattern examples", () => {
	it("are there, and are only those with a motion", () => {
		expect(MOVING_EXAMPLES.length).toBeGreaterThan(0);
		expect(MOVING_EXAMPLES.map((one) => one.id).sort()).toEqual(
			NAMES.filter((name) => fileOf(name).motion).sort(),
		);
	});

	it.each(MOVING_EXAMPLES.map((one) => one.id))(
		"%s loops without a jump, and nothing drops out frame to frame",
		(name) => {
			const example = PATTERN_EXAMPLES.find((one) => one.id === name);
			if (!example || example.motion.tracks.length === 0) {
				throw new Error(`${name} doesn't move`);
			}
			const { settings, motion } = example;
			const shapesAt = (time: number) =>
				makePattern({ ...settingsAt(settings, motion, time), box: BOX }).shapes;
			const pointsOf = (time: number) =>
				JSON.stringify(
					shapesAt(time).map((shape) =>
						shape.points.map((p) => [Math.round(p.x), Math.round(p.y)]),
					),
				);
			expect(pointsOf(motion.duration)).toBe(pointsOf(0));
			for (const share of [0.2, 0.55, 0.85]) {
				const time = share * motion.duration;
				const namesAt = (at: number) => shapesAt(at).map((shape) => shape.name);
				expect(namesAt(time + 1 / 30)).toEqual(namesAt(time));
			}
		},
	);

	// A ray's outline can touch itself where it meets the box's edge, for a frame: found by looking
	// at every one, these are where a ray lost its color, or would by leaving the touch out.
	it("vortex keeps every ray's color, on the frames where one touches itself at the edge", () => {
		const vortex = PATTERN_EXAMPLES.find((one) => one.id === "vortex");
		const box = { minX: 0, minY: 0, maxX: 1920, maxY: 1080 };
		for (const frame of [156, 189, 196, 224, 256, 284, 291, 324]) {
			const settings = vortex && settingsAt(vortex.settings, vortex.motion, frame / 30);
			const [mesh] = makePattern({ ...DEFAULT_PATTERN, ...settings, box }).shapes;
			const surfaces = freshTopologyOf(mesh).surfaces;
			expect(surfaces.length).toBeGreaterThan(30);
			expect(
				surfaces.filter(({ key }) => !mesh.surfaces[key]).length,
				`rays without a color on frame ${frame}`,
			).toBe(0);
		}
	});
});

describe("examples as a list", () => {
	const fileOfKind = (kind: string, more: Partial<IPatternExampleFile> = {}) => ({
		pattern: { kind, colors: ["#0b0b0d", "#ff5fa2"] },
		...more,
	});

	it("takes a file with nothing in it but a link's JSON", () => {
		const [example] = examplesOf({
			"../x/night-tide.json": fileOfKind("waves", {
				motion: { duration: 8, tracks: [{ property: "angle" }] },
			}),
		});
		expect(example).toMatchObject({
			id: "night-tide",
			name: "Night tide",
			note: "",
			kindName: "Waves",
			family: "layers",
			seconds: 8,
			groundColor: "#0b0b0d",
		});
		for (const word of ["Night tide", "Waves", "Layers", "moving", "black", "pink"]) {
			expect(example.words).toContain(word);
		}
	});

	it("is found by how dark it is: by its ground for marks and lines, by all its colors for the rest", () => {
		const list = examplesOf({
			"lines.json": fileOfKind("flow"),
			"tiles.json": fileOfKind("triangles"),
		});
		expect(list.map((one) => [one.id, one.words.includes("dark")])).toEqual([
			["tiles", false],
			["lines", true],
		]);
	});

	it("comes in the order of the kinds, by name within one", () => {
		const list = examplesOf({
			"b.json": fileOfKind("flow"),
			"z.json": fileOfKind("triangles"),
			"a.json": fileOfKind("flow"),
		});
		expect(list.map((one) => one.id)).toEqual(["z", "a", "b"]);
	});

	it("puts six on show, of six kinds while there are, those named first and none seen before", () => {
		const kinds = ["triangles", "waves", "bubbles", "flow", "contours", "dots", "cells"] as const;
		const list = examplesOf(
			Object.fromEntries(
				kinds.flatMap((kind) => [1, 2].map((n) => [`${kind}${n}.json`, fileOfKind(kind)])),
			),
		);
		const first = examplesToShow(list, new Set(), () => 0, ["waves2", "gone", "triangles1"]);
		expect(first.map((one) => one.id).slice(0, 2)).toEqual(["waves2", "triangles1"]);
		expect(first).toHaveLength(EXAMPLES_SHOWN);
		expect(new Set(first.map((one) => one.kind)).size).toBe(EXAMPLES_SHOWN);
		const seen = new Set(first.map((one) => one.id));
		const next = examplesToShow(list, seen, () => 0.99);
		expect(next).toHaveLength(EXAMPLES_SHOWN);
		expect(next.filter((one) => seen.has(one.id))).toEqual([]);
	});

	it("knows the one in hand, whatever the loop's length, until something is changed", () => {
		const [example] = MOVING_EXAMPLES;
		const { settings, motion } = example;
		const inHand = (...held: [typeof settings, typeof motion?]) =>
			exampleInHand(PATTERN_EXAMPLES, ...held);
		expect(inHand(settings, motion)).toBe(example);
		expect(inHand(settings, withDuration(motion, 3))).toBe(example);
		expect(inHand(settings)).toBe(example);
		expect(inHand(settings, STILL)).toBeNull();
		expect(inHand({ ...settings, seed: settings.seed + 1 }, motion)).toBeNull();
	});

	it("mixes families and kinds, however many there are of one", () => {
		const list = examplesOf(
			Object.fromEntries(
				[...Array(12).keys()].flatMap((n) => [
					[`f${n}.json`, fileOfKind("flow")],
					[`t${n}.json`, fileOfKind("triangles")],
					[`h${n}.json`, fileOfKind("heatmap")],
					[`w${n}.json`, fileOfKind("waves")],
				]),
			),
		);
		const mixed = mixedExamples(list);
		expect([...mixed].sort()).toHaveLength(list.length);
		expect(new Set(mixed)).toEqual(new Set(list));
		const next = mixed.slice(1).filter((one, at) => one.kind === mixed[at].kind);
		expect(next.length, "two of a kind side by side").toBeLessThanOrEqual(2);
	});
});
