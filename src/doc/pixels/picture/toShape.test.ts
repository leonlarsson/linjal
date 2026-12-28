import { describe, expect, it } from "vitest";

import { surfaceAt } from "#/doc/geometry/topology/shapeIndex";

import { NOTHING } from "./draw";
import { outlinesOfPicture } from "./toShape";

const TABLE = new Uint8Array([255, 0, 0, 0, 0, 255]);

/** A picture from rows of text: `r` is red, `b` blue, a dot nothing. */
const pictureOf = (...rows: string[]) => ({
	width: rows[0].length,
	height: rows.length,
	at: Uint16Array.from(rows.join(""), (one) => ({ r: 0, b: 1 })[one] ?? NOTHING),
	table: TABLE,
});

describe("a pixel picture as a shape", () => {
	const rows = ["rrrr.b", "rb.rb.", "rrbr.b", "rrrrbb"];
	const made = outlinesOfPicture(pictureOf(...rows), { minX: 10, minY: 20, width: 60, height: 40 });

	it("has every pixel's color where it was, with holes and corners that touch", () => {
		const shown = rows.map((row, y) =>
			Array.from(row, (_, x) => {
				const surface = made && surfaceAt(made, [10 + (x + 0.5) * 10, 20 + (y + 0.5) * 10]);
				const paint = surface && made.surfaces[surface.key];

				return paint?.kind === "solid" ? (paint.color === "#ff0000" ? "r" : "b") : ".";
			}).join(""),
		);
		expect(shown).toEqual(rows);
	});

	it("has no more points than its corners", () => {
		const plain = outlinesOfPicture(pictureOf("rrbb", "rrbb"), {
			minX: 0,
			minY: 0,
			width: 4,
			height: 2,
		});
		expect([plain?.points.length, plain?.edges.length]).toEqual([6, 7]);
		expect(Object.keys(plain?.surfaces ?? {})).toHaveLength(2);
	});
});
