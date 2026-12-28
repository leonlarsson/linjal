import { describe, expect, it } from "vitest";

import { newPaint } from "./paint";
import {
	invertedMask,
	isInMask,
	joinedMasks,
	maskBetween,
	maskInside,
	maskOfColor,
	pieceOf,
	putPiece,
	sidesOfMask,
	turnedPiece,
	wipe,
} from "./selection";

const countOf = (mask: { at: Uint8Array } | null) => mask?.at.reduce((a, b) => a + b, 0) ?? 0;

describe("selecting pixels", () => {
	it("takes a box, adds to it and takes from it", () => {
		const box = maskBetween(10, 10, [6, 5], [2, 2]);
		expect(countOf(box)).toBe(20);
		const other = maskBetween(10, 10, [6, 5], [20, 20]);
		expect(countOf(joinedMasks(box, other, "added"))).toBe(20 + 20 - 1);
		expect(countOf(joinedMasks(box, other, "taken"))).toBe(19);
		expect(joinedMasks(box, box, "taken")).toBeNull();
		expect(box && countOf(invertedMask(box))).toBe(80);
		expect(box && sidesOfMask(box)).toHaveLength(4);
	});

	it("takes what a line goes round, and a color where it hangs together", () => {
		const inside = maskInside(12, 12, [
			[1, 1],
			[9, 1],
			[9, 9],
			[1, 9],
		]);
		expect(inside && [isInMask(inside, 5, 5), isInMask(inside, 10, 5)]).toEqual([true, false]);
		expect(countOf(inside)).toBe(81);
		const at = Uint16Array.from([1, 1, 2, 1, 2, 2, 2, 1, 1]);
		const drawn = { width: 3, height: 3, at };
		expect(countOf(maskOfColor(drawn, [0, 0]))).toBe(3);
		expect(countOf(maskOfColor(drawn, [0, 0], true))).toBe(5);
	});

	it("moves a piece and turns it with its light, and four turns are none", () => {
		const paint = newPaint(8, 8);
		paint.of[1 * 8 + 1] = 3;
		paint.nx[1 * 8 + 1] = 5;
		paint.of[1 * 8 + 2] = 4;
		const mask = maskBetween(8, 8, [1, 1], [3, 2]);

		if (!mask) {
			throw new Error("Nothing selected");
		}

		const ids = ["a", "b", "c", "d", "e"];
		const piece = pieceOf(paint, mask, ids, []);
		wipe(paint, mask);
		expect(paint.of.every((of) => of < 0)).toBe(true);
		const turned = turnedPiece(piece, "turned");
		expect([turned.paint.width, turned.paint.height]).toEqual([2, 3]);
		expect([turned.paint.of[1], turned.paint.ny[1], turned.paint.of[3]]).toEqual([3, 5, 4]);
		const back = ["turned", "turned", "turned"].reduce((one) => turnedPiece(one, "turned"), turned);
		expect(back).toEqual(piece);
		// In a picture whose colors come in another order, and partly off it.
		putPiece(paint, piece, [-1, 6], ["d", "e"]);
		expect([paint.of[6 * 8], paint.of[6 * 8 + 1]]).toEqual([1, -1]);
	});
});
