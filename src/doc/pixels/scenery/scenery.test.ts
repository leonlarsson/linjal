import { describe, expect, it } from "vitest";

import { drawBlock } from "../block";
import { LANDSCAPE } from "../blocks/landscape";
import { blockOf } from "../library";

describe("pieces of a landscape", () => {
	it("are as large as they're asked to be, and the same each time", () => {
		for (const block of LANDSCAPE.blocks) {
			const sized = block.settings?.some(({ id }) => id === "height");
			const sets: Record<string, number> = sized ? { width: 120, height: 60 } : {};
			const options = { seed: 3, sets };
			const [once, again] = [
				drawBlock(block, options, blockOf),
				drawBlock(block, options, blockOf),
			];
			expect(once.of.some((of) => of >= 0)).toBe(true);
			expect(once.shade).toEqual(again.shade);
			if (sized) {
				expect([once.width, once.height]).toEqual([120, 60]);
			}
		}
	});

	it("fill a mountain down to its foot, with no wall of land at the front", () => {
		const { width, height, of } = drawBlock(
			LANDSCAPE.blocks[0] as (typeof LANDSCAPE.blocks)[number],
			{ seed: 5, sets: { width: 200, height: 100 } },
			blockOf,
		);
		const lowest = Array.from(of.subarray((height - 1) * width));
		expect(lowest.filter((one) => one < 0).length).toBeLessThan(width * 0.1);
	});
});
