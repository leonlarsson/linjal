import { describe, expect, it } from "vitest";

import { colorWordOf, colorWordsOf, toneWordOf } from "./colorWords";

describe("colorWordOf", () => {
	it.each([
		["#d62828", "red"],
		["#ff4a1c", "red"],
		["#ff8a00", "orange"],
		["#ffd60a", "yellow"],
		["#c6f432", "green"],
		["#1f5a43", "green"],
		["#2ec4b6", "teal"],
		["#2437ff", "blue"],
		["#7a5cff", "purple"],
		["#ff5fa2", "pink"],
		["#5b3a29", "brown"],
		["#f6eddc", "white"],
		["#e8d3a8", "cream"],
		["#0b0b0d", "black"],
		["#8a8a8d", "gray"],
		["#ffffff", "white"],
		["#fff", "white"],
	])("calls %s %s", (color, word) => {
		expect(colorWordOf(color)).toBe(word);
	});
});

describe("colorWordsOf", () => {
	it("says each word once", () => {
		expect(colorWordsOf(["#0b0b0d", "#121216", "#d8ff3e"])).toEqual(["black", "green"]);
	});
});

describe("toneWordOf", () => {
	it("says dark or light only where a picture is plainly either", () => {
		expect(toneWordOf(["#0b0b0d", "#121216"])).toBe("dark");
		expect(toneWordOf(["#fdf3e7", "#ffc2d9"])).toBe("light");
		expect(toneWordOf(["#0b0b0d", "#ffffff"])).toBeNull();
	});
});
