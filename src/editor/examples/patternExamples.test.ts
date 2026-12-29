import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { freshTopologyOf } from "#/doc/geometry/topology/findSurfaces";
import { copyOfShape } from "#/doc/operations";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { PATTERN_FAMILIES } from "#/doc/patterns/kinds/kindTypes";
import { makePattern } from "#/doc/patterns/makePattern";
import { withDuration } from "#/doc/patterns/motion/keys";
import { STILL, settingsAt } from "#/doc/patterns/motion/patternMotion";
import { withPatternsAt } from "#/doc/patterns/motion/patternsAt";
import { addressOfExample } from "#/doc/patterns/pages";
import { paintPixelLand } from "#/doc/patterns/pixelLand/pixelLand";
import { APP_URL } from "#/lib/app";
import { FULL_HD } from "#/lib/size";
import { inThisPart, itOnce } from "#/testParts";

import { DEFAULT_GRID, docOfPicture, patternFromLink } from "../patterns/patternLink";

import { exampleOfAddress } from "./exampleLinks";
import { mixedExamples } from "./exampleList";
import {
	exampleInHand,
	examplesOf,
	type IPatternExample,
	type IPatternExampleFile,
	MOVING_EXAMPLES,
	PATTERN_EXAMPLES,
	rowOfExamples,
} from "./patternExamples";

const FOLDER = "examples/patterns";
const FALLBACK = { settings: DEFAULT_PATTERN, grid: DEFAULT_GRID, width: 1920, height: 1080 };
const NAMES = readdirSync(FOLDER)
	.filter((file) => file.endsWith(".json"))
	.map((file) => file.replace(/\.json$/, ""));
const fileOf = (name: string): IPatternExampleFile & Record<string, unknown> =>
	JSON.parse(readFileSync(`${FOLDER}/${name}.json`, "utf8"));

/** What follows `/patterns#` in a link of it: the file, but for what only the list says about it. */
const linkOf = (name: string) => {
	const { name: _name, note: _note, formerIds: _formerIds, ...held } = fileOf(name);

	return Buffer.from(JSON.stringify(held)).toString("base64url");
};

const pictureOf = (name: string) => patternFromLink(`#${linkOf(name)}`, FALLBACK);

const lineOf = (example: IPatternExample) => {
	const { name, kindName, styleName, seconds, note } = example;
	const details = [kindName, styleName, seconds > 0 && `${seconds} s`].filter(Boolean).join(", ");

	return `- **[${name}](${APP_URL}${addressOfExample(example)})** (${details})${note && `: ${note}`}`;
};

const readmeOf = (examples: IPatternExample[]) =>
	[
		"# Pattern examples",
		"Patterns to start from, still and moving, offered on the patterns page and in the editor's pattern settings (one click puts one in hand to change), and kept to look back at and to check against. Each file is what follows `/patterns#` in a link, as JSON (`{ v, pattern, width, height, motion }`, see `/llms.txt`), with a `name` and a `note` on what makes it work.",
		"**To add one**, put its file here, named by its name in lower case with dashes for spaces, and run `pnpm examples`, which writes this list and checks every file: that it opens, that a moving one loops without a jump and that nothing drops out between its frames. There's no other list to put it in. Then `node scripts/bake-previews.mjs`, with the dev server up, makes the picture its link is previewed with; run it with `examples/<id>` after changing one. What it has to be to get in is in `docs/code/pattern-pages.md`, under *Pattern examples*; what was learned making the moving ones is in `docs/drawing-documents.md`, under *Patterns that move*.",
		`**Each has a page**, \`${APP_URL}/patterns/<kind>/<id>\`, its kind as its page's address has it and its id being its file's name, and links to it are sent about, so an id never stops working. Rename a file, or take one out, and its id goes in the \`formerIds\` of the one it now leads to (\`"formerIds": ["old-name"]\`): the same one renamed, or the nearest to it. \`public-ids.txt\` has every id there's been, which \`pnpm examples\` adds to and never takes from, and a test fails when one of them leads nowhere.`,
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
	itOnce("are all offered, each file by itself", () => {
		expect(PATTERN_EXAMPLES.map((one) => one.id).sort()).toEqual([...NAMES].sort());
		expect(new Set(PATTERN_EXAMPLES.map((one) => one.name)).size).toBe(NAMES.length);
	});

	it.each(inThisPart(NAMES))(
		"%s opens as it's listed, at the size examples are made for",
		(name) => {
			const picture = pictureOf(name);
			const file = fileOf(name);
			expect(file.name, `${name}.json has no name`).toBeTruthy();
			expect(file.note, `${name}.json has no note`).toBeTruthy();
			expect(PATTERN_KINDS.map((kind) => kind.id)).toContain(file.pattern?.kind);
			expect(picture).toMatchObject(FULL_HD);
			const example = PATTERN_EXAMPLES.find((one) => one.id === name);
			expect(example?.settings).toEqual(picture?.settings);
			expect(example?.kind).toBe(picture?.settings.kind);
			expect(example?.seconds).toBe(picture?.motion?.duration ?? 0);
		},
	);

	// `pnpm examples` writes it.
	itOnce("are listed in their README, which is written from the files", async () => {
		await expect(readmeOf(PATTERN_EXAMPLES)).toMatchFileSnapshot(`../../../${FOLDER}/README.md`);
	});

	// `pnpm examples` adds the new ones. Links to them are out there, so none is ever taken off.
	itOnce("lead somewhere from every id there's been", async () => {
		const file = `${FOLDER}/public-ids.txt`;
		const listed = readFileSync(file, "utf8").split("\n").filter(Boolean);

		for (const id of listed) {
			expect(
				exampleOfAddress(id),
				`${id} is gone: put it in the formerIds of the example its link should open`,
			).not.toBeNull();
		}

		const all = new Set([
			...listed,
			...PATTERN_EXAMPLES.flatMap((one) => [one.id, ...one.formerIds]),
		]);
		await expect(`${[...all].sort().join("\n")}\n`).toMatchFileSnapshot(`../../../${file}`);
	});

	itOnce("are each settings of their own", () => {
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
	it.each(
		inThisPart([
			["mountain-lake", 0, "aeb30c031774"],
			["mountain-lake", 80 / 192, "05f51fd54a39"],
			["forest-shore", 0, "84fbdb5ee967"],
		] as const),
	)("%s is drawn as it was, %f of the way round", (name, flowShift, print) => {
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
	itOnce("are there, and are only those with a motion", () => {
		expect(MOVING_EXAMPLES.length).toBeGreaterThan(0);
		expect(MOVING_EXAMPLES.map((one) => one.id).sort()).toEqual(
			NAMES.filter((name) => fileOf(name).motion).sort(),
		);
	});

	it.each(inThisPart(MOVING_EXAMPLES).map((one) => one.id))(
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
				// A dither has a shape to each size of dot, Flux to each strength of light, Carved to each stretch of wall.
				// One of those can be empty for a frame: a color can't.
				const isSized = ["dither", "flux", "carved"].includes(settings.kind);
				const namesAt = (at: number) => {
					const names = shapesAt(at).map(({ name }) => name.replace(/^Light .*/, "Light"));

					// What's solid can go behind another as it turns, which is no loss.
					return (isSized ? [...new Set(names)] : names).sort();
				};
				expect(namesAt(time + 1 / 30)).toEqual(namesAt(time));
			}
		},
	);

	it.each(inThisPart(MOVING_EXAMPLES).map((one) => one.id))(
		"%s has the same shapes under the same ids all the way, so what's selected stays so",
		{ timeout: 60_000 },
		(name) => {
			const picture = pictureOf(name);
			const doc = docOfPicture({ ...(picture ?? FALLBACK), width: 480, height: 270 });
			const idsAt = (share: number, of = doc) => {
				const { shapes, groups } = withPatternsAt(of, share * doc.animation.duration);
				const ids = shapes.map((shape) => shape.id);
				expect(new Set(ids).size).toBe(ids.length);
				expect(groups.map((group) => group.id)).toEqual(doc.groups.map((group) => group.id));
				// Dots in several sizes are a shape to a size, and each size keeps its own.
				const sizesOf = (of: string) =>
					new Set(
						shapes.flatMap(({ name, dots }) => (name === of && dots.enabled ? dots.size : [])),
					);
				const byName = new Map<string, string[]>();

				for (const { id, name, dots } of shapes) {
					const key = sizesOf(name).size > 1 ? `${name} of ${dots.size.toFixed(1)}` : name;
					byName.set(key, [...(byName.get(key) ?? []), id]);
				}

				return byName;
			};
			const moments = [0, 0.17, 0.31, 0.5, 0.68, 0.93].map((share) => idsAt(share));

			for (const one of moments) {
				for (const other of moments) {
					for (const [key, ids] of one) {
						const now = other.get(key) ?? [];

						if (now.length === ids.length) {
							expect(now, key).toEqual(ids);
						}
					}
				}
			}

			expect(idsAt(0.31, structuredClone(doc))).toEqual(moments[2]);
		},
	);

	// Whatever they're called, since anyone can rename a shape, and a copy is called one.
	it.each(inThisPart(MOVING_EXAMPLES).map((one) => one.id))(
		"%s keeps the same ids when it's duplicated and its shapes are renamed",
		{ timeout: 60_000 },
		(name) => {
			const picture = pictureOf(name);
			const doc = docOfPicture({ ...(picture ?? FALLBACK), width: 480, height: 270 });
			const [renamed, ...rest] = doc.shapes.map((shape) => copyOfShape(shape));
			const copies = [{ ...renamed, name: "Mine" }, ...rest];
			const groups = doc.groups.map((group) => ({ ...group, name: `${group.name} copy` }));
			const copy = { ...doc, shapes: copies, groups };
			const idOfCopy = new Map(doc.shapes.map((shape, i) => [shape.id, copies[i].id]));
			const time = 0.31 * doc.animation.duration;
			const ids = withPatternsAt(doc, time).shapes.map(({ id }) => idOfCopy.get(id) ?? id);
			const posed = withPatternsAt(copy, time);
			expect(posed.shapes.map(({ id }) => id)).toEqual(ids);
			expect(posed.groups.map(({ id }) => id)).toEqual(groups.map(({ id }) => id));
			// Most of them were there: a few come only as it moves.
			expect(ids.filter((id) => copies.some((shape) => shape.id === id)).length).toBeGreaterThan(0);
		},
	);

	itOnce(
		"vortex keeps every ray's color, on the frames where one touches itself at the edge",
		() => {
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
		},
	);
});

describe("examples as a list", () => {
	const fileOfKind = (kind: string, more: Partial<IPatternExampleFile> = {}) => ({
		pattern: { kind, colors: ["#0b0b0d", "#ff5fa2"] },
		...more,
	});

	itOnce("takes a file with nothing in it but a link's JSON", () => {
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

	itOnce(
		"is found by how dark it is: by its ground for marks and lines, by all its colors for the rest",
		() => {
			const list = examplesOf({
				"lines.json": fileOfKind("flow"),
				"tiles.json": fileOfKind("triangles"),
			});
			expect(list.map((one) => [one.id, one.words.includes("dark")])).toEqual([
				["tiles", false],
				["lines", true],
			]);
		},
	);

	itOnce("comes in the order of the kinds, by name within one", () => {
		const list = examplesOf({
			"b.json": fileOfKind("flow"),
			"z.json": fileOfKind("triangles"),
			"a.json": fileOfKind("flow"),
		});
		expect(list.map((one) => one.id)).toEqual(["z", "a", "b"]);
	});

	itOnce(
		"has a row for a kind: four at most, moving among still, the one in hand always there",
		() => {
			const list = examplesOf(
				Object.fromEntries(
					[...Array(9).keys()].map((n) => [
						`e${n}.json`,
						fileOfKind("flow", n > 6 ? { motion: { duration: 4, tracks: [{}] } } : {}),
					]),
				),
			);
			const row = rowOfExamples(list, null);
			expect(row).toHaveLength(4);
			expect(row.some((one) => one.seconds > 0)).toBe(true);
			const last = list.find((one) => !row.includes(one)) ?? null;
			expect(rowOfExamples(list, last)).toHaveLength(4);
			expect(rowOfExamples(list, last)).toContain(last);
			expect(rowOfExamples([], last)).toEqual([]);
		},
	);

	itOnce("knows the one in hand, whatever the loop's length, until something is changed", () => {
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

	itOnce("mixes families and kinds, however many there are of one", () => {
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
