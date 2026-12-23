import { describe, expect, it } from "vitest";

import { capitalsOf } from "#/doc/patternWords";

import { nameFromLink, nameToLink } from "./link";
import { NAME_PALETTES } from "./palettes";
import { keyOfWord, MOST_NAME_LENGTH, wordOf } from "./word";

describe("a word", () => {
	it("is the same whatever its case and the spaces round it", () => {
		expect(keyOfWord("  ANNA ")).toBe(keyOfWord("anna"));
		expect(keyOfWord("Mary   Jane")).toBe(keyOfWord("mary jane"));
		expect(keyOfWord("Anna")).not.toBe(keyOfWord("Hanna"));
	});

	it("is another with an accent, however the accent was typed", () => {
		expect(keyOfWord("Zoe\u0308")).toBe(keyOfWord("Zoë"));
		expect(keyOfWord("Zoë")).not.toBe(keyOfWord("Zoe"));
	});

	it("is as long as a picture has room for, and nothing when there's nothing to see", () => {
		expect(wordOf("a".repeat(200))).toHaveLength(MOST_NAME_LENGTH);
		expect(wordOf(" \t\u200d\ufe0f ")).toBe("");
		expect(wordOf("a\u0000b\ud83c")).toBe("ab");
	});

	it("is drawn in capitals, Greek ones without their accents", () => {
		expect(capitalsOf("Søren")).toBe("SØREN");
		expect(capitalsOf("Ελένη")).toBe("ΕΛΕΝΗ");
		expect(capitalsOf("Strauß")).toBe("STRAUSS");
	});
});

describe("a link to a word's picture", () => {
	it("is the word, and comes back as it was", () => {
		expect(nameToLink("Anna")).toBe("Anna");
		for (const word of [
			"Zoë",
			"Mary Jane",
			"C++",
			"100%",
			"a/b",
			"#1",
			"愛",
			"🎉",
			"O’Brien",
			"2",
		]) {
			expect(nameFromLink(`#${nameToLink(word)}`)).toBe(word);
		}
	});

	it("is read when it's typed by hand", () => {
		expect(nameFromLink("#Mary Jane")).toBe("Mary Jane");
		expect(nameFromLink("#100%")).toBe("100%");
	});

	it("is none without a word", () => {
		for (const hash of ["", "#", "#%20", "#%E2%80%8D"]) {
			expect(nameFromLink(hash), hash).toBeNull();
		}
	});
});

describe("the colors names are thrown from", () => {
	it("have names of their own", () => {
		expect(new Set(NAME_PALETTES.map((palette) => palette.name)).size).toBe(NAME_PALETTES.length);
	});
});
