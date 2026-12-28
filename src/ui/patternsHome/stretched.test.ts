import { expect, it } from "vitest";

import { PRINTS, pictureOfPrint } from "#/editor/patterns/prints";

import { keepStretch, stretchOf } from "./stretched";

it("tells a picture that was stretched by its size, whatever pattern it holds, and no grid", () => {
	const [one, other] = PRINTS.map((print) => ({ ...pictureOfPrint(print, "wide"), width: 900 }));
	const from = { width: 1440, height: 1080 };
	expect(stretchOf(one)).toBeNull();
	keepStretch(one, { wide: 0.83, tall: 1, from });
	expect(stretchOf(other)).toMatchObject({ wide: 0.83, tall: 1, from });
	expect(stretchOf({ ...one, width: 901 })).toBeNull();
	expect(stretchOf({ ...one, grid: { ...one.grid, enabled: true } })).toBeNull();
});
