import { beforeAll, describe, expect, it } from "vitest";

import { loadBlocks } from "./blockLoader";
import { blockAt } from "./layers/blocks";
import { ownPaintIn, withOwnPaintFrom } from "./ownPaint";
import { newPaint } from "./paint";
import { newPixels, PlacedBlockSchema, type TPlacedBlock } from "./schema";

const PICTURE = newPixels(96, 64);
const placed = (more: Partial<TPlacedBlock> = {}) =>
	PlacedBlockSchema.parse({ id: "b", block: "village-well", x: 40, y: 50, ...more });

/** A block with one pixel painted on it, at a place in the picture. */
const paintedAt = (block: TPlacedBlock, x: number, y: number) => {
	const paint = ownPaintIn(PICTURE, block);
	paint.of[y * paint.width + x] = 2;
	paint.isFixed[y * paint.width + x] = 1;

	return withOwnPaintFrom(PICTURE, block, paint);
};

const placesOf = (block: TPlacedBlock) => {
	const { of, width } = ownPaintIn(PICTURE, block);

	return [...of].flatMap((one, i) => (one >= 0 ? [[i % width, Math.floor(i / width)]] : []));
};

describe("paint on a block", () => {
	beforeAll(async () => {
		await loadBlocks();
	});

	it("moves and turns round with it, also past the picture's edge and back", () => {
		const block = paintedAt(placed(), 44, 40);
		expect(placesOf({ ...block, x: 50, y: 52 })).toEqual([[54, 42]]);
		expect(placesOf({ ...block, isFlipped: true })).toEqual([[35, 40]]);
		// Painted on while part of it is off the picture, that part stays.
		const away = paintedAt({ ...block, x: 94 }, 90, 40);
		expect(placesOf(away)).toEqual([[90, 40]]);
		expect(placesOf({ ...away, x: 40 })).toEqual([
			[36, 40],
			[44, 40],
		]);
		expect(placesOf({ ...block, size: 2 })).toHaveLength(4);
	});

	it("is drawn as part of it, and gone without a trace once it's erased", () => {
		const bare = placed();
		const image = blockAt(bare)?.image;
		const block = paintedAt(bare, 90, 10);
		const at = blockAt(block);
		expect([at?.right, at?.top]).toEqual([91, 10]);
		expect(blockAt(bare)?.image).toBe(image);
		expect(withOwnPaintFrom(PICTURE, block, newPaint(96, 64))).toEqual(bare);
	});
});
