import { describe, expect, it } from "vitest";

import { ICON_NAMES } from "../kit/Icon";

import { ICON_GRIDS } from "./iconGrids";
import icons from "./icons.json";

describe("the pixel look", () => {
	it("has every icon at every size (run scripts/bake-pixel-look.mjs after adding one)", () => {
		expect(Object.keys(icons).sort()).toEqual([...ICON_NAMES].sort());

		for (const [name, drawings] of Object.entries(icons)) {
			expect(drawings, name).toHaveLength(ICON_GRIDS.length);

			for (const [i, side] of ICON_GRIDS.entries()) {
				const rows = drawings[i].split(" ").map((row) => Number.parseInt(row, 32));
				expect(rows, name).toHaveLength(side);
				expect(Math.max(...rows), name).toBeGreaterThan(0);
			}
		}
	});
});
