import { describe, expect, it } from "vitest";

import { drawBlock } from "../block/block";
import { blockOf } from "../block/library";
import { stirred } from "../block/settings";
import { LANDSCAPE } from "../blocks/landscape";

import { areaOfText, areaUnder, closeSmallHoles, isInArea, textOfArea } from "./area";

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

	it("are drawn as they were in the pictures people have", () => {
		// Changed on purpose: read "Changing how something is drawn" in docs/code/pixels.md, then run with `--update`.
		const prints = LANDSCAPE.blocks.map((block) => {
			const { of, shade } = drawBlock(block, { seed: 3 }, blockOf);

			return `${block.id} ${stirred(1, `${Array.from(of)} ${Array.from(shade)}`).toString(36)}`;
		});
		expect(prints).toMatchInlineSnapshot(`
			[
			  "alps 160esmn",
			  "crag 1c6giq1",
			  "wooded-hill 1id7bsx",
			  "stand-of-firs 1svz78l",
			  "alpine-meadow 1ilmv9z",
			  "dirt-road 19xhk11",
			  "cloud-bank 1mrvnql",
			  "mist 125d6zf",
			]
		`);
	});

	it("take a drawn shape: its size, and nothing where a cliff was carved", () => {
		const drawn = { ...areaUnder(120, 80, () => 4), left: -7, top: 30 };

		for (let y = 40; y < 80; y++) {
			drawn.at.fill(0, y * 120 + 40, y * 120 + 80);
		}

		const area = textOfArea(drawn);
		expect(areaOfText(area)).toEqual(drawn);
		expect(areaOfText("9,9,99999,2:0")).toBeNull();

		for (const block of LANDSCAPE.blocks.filter(({ settings }) =>
			settings?.some(({ kind }) => kind === "area"),
		)) {
			const image = drawBlock(block, { seed: 3, sets: { area } }, blockOf);
			expect(image.height, block.id).toBeGreaterThanOrEqual(80);
			expect(image.of.some((of) => of >= 0)).toBe(true);

			if (block.id === "crag") {
				expect(image.of[70 * 120 + 60]).toBe(-1);
				expect(image.of[70 * 120 + 15]).toBeGreaterThanOrEqual(0);
			}
		}
	});

	it("close the spots a brush missed, but no way through", () => {
		const area = areaUnder(40, 40, () => 0);
		area.at[10 * 40 + 10] = 0;

		for (let y = 20; y < 36; y++) {
			area.at.fill(0, y * 40 + 12, y * 40 + 28);
		}

		closeSmallHoles(area, 60);
		expect([isInArea(area, 10, 10), isInArea(area, 20, 28)]).toEqual([true, false]);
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
