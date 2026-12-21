import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { settingsAt } from "#/doc/patternMotion";
import { DEFAULT_PATTERN, makePattern } from "#/doc/patterns";
import { freshTopologyOf } from "#/doc/topology";

import { PATTERN_EXAMPLES } from "./patternExamples";
import { DEFAULT_GRID, patternFromLink, patternToLink } from "./patternLink";

const FOLDER = "examples/patterns";
const FALLBACK = { settings: DEFAULT_PATTERN, grid: DEFAULT_GRID, width: 1920, height: 1080 };
const NAMES = readdirSync(FOLDER)
	.filter((file) => file.endsWith(".json"))
	.map((file) => file.replace(/\.json$/, ""));
const README = readFileSync(`${FOLDER}/README.md`, "utf8");

const pictureOf = (name: string) => {
	const text = readFileSync(`${FOLDER}/${name}.json`, "utf8");
	const link = Buffer.from(JSON.stringify(JSON.parse(text))).toString("base64url");
	return { link, picture: patternFromLink(`#${link}`, FALLBACK) };
};

// Small, so every frame is quick to make; what moves moves the same at any size.
const BOX = { minX: 0, minY: 0, maxX: 640, maxY: 360 };

describe("the moving pattern examples", () => {
	it("are all offered on the patterns page", () => {
		expect(PATTERN_EXAMPLES.map((one) => one.id).sort()).toEqual([...NAMES].sort());
	});

	it.each(NAMES)("%s opens as a moving pattern and is in the list with its link", (name) => {
		const { link, picture } = pictureOf(name);
		expect(picture?.motion).toBeTruthy();
		const listed = README.match(new RegExp(`\\[${name}\\]\\([^)]*/patterns#([\\w-]+)\\)`, "i"));
		expect(listed, `${name} isn't listed in ${FOLDER}/README.md`).toBeTruthy();
		// The README's link opens the same picture as the file.
		expect(patternFromLink(`#${listed?.[1]}`, FALLBACK)).toEqual(picture);
		expect(picture && patternToLink(picture)).toBeTruthy();
		expect(link).toMatch(/^[\w-]+$/);
	});

	it.each(NAMES)("%s loops without a jump, and nothing drops out frame to frame", (name) => {
		const example = PATTERN_EXAMPLES.find((one) => one.id === name);
		if (!example || example.motion.tracks.length === 0) {
			throw new Error(`${name} doesn't move`);
		}
		const { settings, motion } = example;
		const shapesAt = (time: number) =>
			makePattern({ ...settingsAt(settings, motion, time), box: BOX }).shapes;
		const pointsOf = (time: number) =>
			JSON.stringify(
				shapesAt(time).map((shape) => shape.points.map((p) => [Math.round(p.x), Math.round(p.y)])),
			);
		expect(pointsOf(motion.duration)).toBe(pointsOf(0));
		for (const share of [0.2, 0.55, 0.85]) {
			const time = share * motion.duration;
			const namesAt = (at: number) => shapesAt(at).map((shape) => shape.name);
			expect(namesAt(time + 1 / 30)).toEqual(namesAt(time));
		}
	});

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
