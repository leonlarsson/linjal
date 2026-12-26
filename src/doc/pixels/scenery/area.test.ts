import { expect, it } from "vitest";

import { areaOfText } from "./area";

it("reads the peak the drawing guide gives as its example", () => {
	const area = areaOfText("0,0,6,3:2,2,3,4,1,6");
	const rows = [0, 1, 2].map((y) =>
		[...(area?.at.slice(y * 6, y * 6 + 6) ?? [])].map((isIn) => (isIn ? "#" : ".")).join(""),
	);
	expect(rows).toEqual(["..##..", ".####.", "######"]);
});
