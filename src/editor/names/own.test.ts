import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";

import { buildDisplayList } from "#/doc/displayList";
import { PATTERN_MOTIONS, STILL, withPreset } from "#/doc/patternMotion";
import { DEFAULT_PATTERN, withPatternAdded } from "#/doc/patterns";
import type { TDoc, TShape } from "#/doc/schema";

import {
	DEFAULT_GRID,
	docOfPicture,
	type IPatternPicture,
	patternFromLink,
	patternToLink,
	settingsIn,
} from "../patternLink";
import { patternsInStep } from "../patternsInStep";
import { readWords } from "../wordLetters";
import { withoutWords } from "../wordLooks";

import { readFontsFromDisk } from "./fontsFromDisk";
import { ownPictureOf, wordOwning } from "./own";

const DESKTOP = { width: 1920, height: 1080 };

const reopened = (picture: IPatternPicture) => {
	const opened = patternFromLink(patternToLink(picture), picture);
	if (!opened) {
		throw new Error("the link didn't open");
	}
	return opened;
};

/** The settings a word gives, which its link promises, shortened to a few letters. */
const printOf = (word: string) => {
	// Settings that came since, which no word's own picture sets, aren't in the prints.
	const { repeats, repeatLayout, sashiko, ...settings } = reopened(
		ownPictureOf(word, DESKTOP),
	).settings;
	expect({ repeats, repeatLayout, sashiko }).toEqual({
		repeats: DEFAULT_PATTERN.repeats,
		repeatLayout: DEFAULT_PATTERN.repeatLayout,
		sashiko: DEFAULT_PATTERN.sashiko,
	});
	return createHash("sha256").update(JSON.stringify(settings)).digest("hex").slice(0, 12);
};

/** What `/name#<word>` gives: links with only a word are out there, so these never change. */
const OWN_PRINTS = [
	["Anna", "979a2d15bbcd"],
	["Mary Jane", "98263b4aabd3"],
	["Tom", "a05b36cba013"],
	["Zoë", "7d3a5d57742b"],
	["Łukasz", "cf2ee5db335d"],
	["愛", "677ce0b58aea"],
];

beforeAll(async () => {
	readFontsFromDisk();
	await readWords(settingsIn(ownPictureOf("Tom", DESKTOP)));
	await readWords(settingsIn(ownPictureOf("Anna", DESKTOP)));
});

describe("a word's own picture", () => {
	it("stays what it was for good", () => {
		expect(OWN_PRINTS.map(([word]) => [word, printOf(word)])).toEqual(OWN_PRINTS);
	});

	it("is the same however the word's letters are cased", () => {
		const { words: _small, ...small } = ownPictureOf("anna", DESKTOP).settings;
		const { words: _large, ...large } = ownPictureOf("ANNA", DESKTOP).settings;
		expect(small).toEqual(large);
	});

	it("is known as its own till anything on it is changed", () => {
		const own = ownPictureOf("Anna", DESKTOP);
		expect(wordOwning(own)).toBe("Anna");
		expect(wordOwning({ ...own, settings: { ...own.settings, seed: 1 } })).toBeNull();
	});
});

describe("a pattern with words", () => {
	it("comes back from its link as it was", () => {
		const own = ownPictureOf("Anna", DESKTOP);
		expect(reopened(own).settings).toEqual(own.settings);
	});

	it("leaves a pattern without words, and its link, as they were", () => {
		const picture = { settings: DEFAULT_PATTERN, grid: DEFAULT_GRID, ...DESKTOP };
		const held = JSON.parse(Buffer.from(patternToLink(picture), "base64url").toString());
		expect(held.pattern).not.toHaveProperty("words");
		expect(held.pattern).not.toHaveProperty("wordGround");
		expect(withoutWords(ownPictureOf("Anna", DESKTOP).settings).words).toEqual([]);
	});

	it("moves its rings once Run is picked", async () => {
		const run = PATTERN_MOTIONS.find((preset) => preset.id === "run");
		const own = ownPictureOf("Tom", DESKTOP);
		const [word] = own.settings.words;
		const settings = { ...own.settings, words: [{ ...word, layout: "rings" as const }] };
		await readWords([settings]);
		if (!run) {
			throw new Error("there's no Run");
		}
		expect(run.whyOff(settings)).toBeNull();
		const motion = withPreset(STILL, settings, run, { speed: 1, amount: 0 });
		const doc = docOfPicture({ ...own, settings, motion });
		const at = (time: number) =>
			JSON.stringify(buildDisplayList(doc, time)).replace(/-?\d+\.\d+/g, (n) =>
				Number(n).toFixed(0).replace("-0", "0"),
			);
		expect(at(motion.duration / 2)).not.toBe(at(0));
	});
});

describe("a pattern in the editor", () => {
	const docWith = (picture: IPatternPicture): TDoc => docOfPicture(picture);
	const textIn = (doc: TDoc) => doc.shapes.find((shape) => shape.text) as TShape;
	const retyped = (doc: TDoc, content: string): TDoc => ({
		...doc,
		shapes: doc.shapes.map((shape) =>
			shape === textIn(doc) && shape.text ? { ...shape, text: { ...shape.text, content } } : shape,
		),
	});

	it("takes the word its text is changed to", async () => {
		const own = ownPictureOf("Tom", DESKTOP);
		const [word] = own.settings.words;
		const doc = docWith({
			...own,
			settings: { ...own.settings, words: [{ ...word, layout: "once", outlines: [] }] },
		});
		const next = patternsInStep(doc, retyped(doc, "TIM"));
		const group = next.groups.find((one) => one.pattern);
		expect(group?.pattern?.words[0].text).toBe("TIM");
		expect(textIn(next).text?.content.replace(/\s/g, "")).toBe("TIM");
	});

	it("goes in a text itself, whose holes stay empty", () => {
		const own = ownPictureOf("Tom", DESKTOP);
		const [word] = own.settings.words;
		const text = {
			...textIn(
				docWith({
					...own,
					settings: { ...own.settings, words: [{ ...word, layout: "once", outlines: [] }] },
				}),
			),
			id: "text",
			groupId: null,
		};
		const added = withPatternAdded(
			{ shapes: [text], groups: [] },
			{ ...DEFAULT_PATTERN, box: { minX: 0, minY: 0, maxX: 1920, maxY: 1080 } },
			false,
			text,
		);
		const [mask] = added.shapes;
		expect(mask.id).toBe("text");
		expect(mask.text?.content).toBe(text.text?.content);
		expect(mask.fill).not.toBeNull();
		expect(added.groups[0].isClipped).toBe(true);
		expect(added.shapes.filter((shape) => shape.text)).toHaveLength(1);
		expect(Object.values(mask.surfaces)).toContain(null);
	});
});
