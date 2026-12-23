import { describe, expect, it } from "vitest";

import { nameFromLink, nameToLink } from "./link";
import { NAME_PALETTES } from "./palettes";
import { lookOf, NAME_LOOKS } from "./plan";
import { capitalsOf, keyOfWord, MOST_NAME_LENGTH, wordOf } from "./word";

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
	it("is the word, and says the rest only when it's asked for", () => {
		expect(nameToLink({ word: "Anna", turn: 0, look: null })).toBe("Anna");
		expect(nameToLink({ word: "Anna", turn: 1, look: null })).toBe("Anna/2");
		expect(nameToLink({ word: "Anna", turn: 0, look: "clear" })).toBe("Anna/clear");
		expect(nameToLink({ word: "Anna", turn: 4, look: "repeated" })).toBe("Anna/5/repeated");
	});

	it("comes back as it was", () => {
		const words = [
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
			"clear",
		];
		for (const word of words) {
			for (const turn of [0, 1, 41]) {
				for (const look of [null, ...NAME_LOOKS]) {
					expect(nameFromLink(`#${nameToLink({ word, turn, look })}`)).toEqual({
						word,
						turn,
						look,
					});
				}
			}
		}
	});

	it("is read when it's typed by hand", () => {
		expect(nameFromLink("#mary+jane")).toMatchObject({ word: "mary jane" });
		expect(nameFromLink("#Mary Jane")).toMatchObject({ word: "Mary Jane" });
		expect(nameFromLink("#100%")).toMatchObject({ word: "100%" });
		expect(nameFromLink("#anna/clear/3")).toEqual({ word: "anna", turn: 2, look: "clear" });
		expect(nameFromLink("#anna/0/-4/huge")).toEqual({ word: "anna", turn: 0, look: null });
		expect(nameFromLink("#anna/1e99")).toEqual({ word: "anna", turn: 9999, look: null });
	});

	it("is none without a word", () => {
		for (const hash of ["", "#", "#/", "#/2/clear", "#%20", "#%E2%80%8D"]) {
			expect(nameFromLink(hash), hash).toBeNull();
		}
	});
});

describe("the look a word has by itself", () => {
	it("is each of them for many words, and every one of them in a word's first pictures", () => {
		const words = Array.from({ length: 300 }, (_, index) => `word ${index}`);
		for (const look of NAME_LOOKS) {
			const share = words.filter((word) => lookOf(word, 0) === look).length / words.length;
			expect(share, look).toBeGreaterThan(0.12);
			for (const word of words) {
				expect([0, 1, 2, 3, 4].map((turn) => lookOf(word, turn))).toContain(look);
			}
		}
	});

	it("has colors with names of their own", () => {
		expect(new Set(NAME_PALETTES.map((palette) => palette.name)).size).toBe(NAME_PALETTES.length);
	});
});
