import { describe, expect, it } from "vitest";

import { lettersIn, spotsOfText } from "./letters";

const drawn = (text: string, face: "tall" | "small") => {
	const spots = spotsOfText(text, face);
	const [left, top] = [0, 1].map((i) => Math.min(...spots.map((spot) => spot[i])));
	const rows: string[][] = [];

	for (const [x, y] of spots) {
		rows[y - top] ??= [];
		rows[y - top][x - left] = "#";
	}

	return Array.from(rows, (row) => Array.from(row ?? [], (one) => one ?? ".").join(""));
};

describe("letters of pixels", () => {
	it("has every letter whole, and no two alike", () => {
		for (const face of ["tall", "small"] as const) {
			const looks = new Map<string, string>();

			for (const [name, { width, spots }] of lettersIn(face)) {
				const look = JSON.stringify(spots);
				expect(spots.length, name).toBeGreaterThan(0);
				expect(Math.max(...spots.map(([x]) => x)), name).toBe(width - 1);
				expect(looks.get(look), name).toBeUndefined();
				looks.set(look, name);
			}
		}
	});

	it("puts a mark over the plain letter, and an empty box for what it doesn't have", () => {
		expect(drawn("Ä", "tall").slice(0, 3)).toEqual([".#.#", "", ".###"]);
		expect(drawn("水", "small")).toEqual(["###", "#.#", "#.#", "#.#", "###"]);
		expect(spotsOfText("I", "tall", 2)).toHaveLength(spotsOfText("I", "tall").length * 4);
	});
});
