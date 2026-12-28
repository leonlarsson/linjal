import { expect, it } from "vitest";

import { checkDoc } from "../checking/check";

import { loadBlocks } from "./block/blockLoader";
import { PIXEL_EXAMPLES } from "./examples";
import { PaintRowsSchema } from "./paint/written";

it("every example opens, with nothing in it that does nothing", async () => {
	await loadBlocks();

	for (const { id, make } of PIXEL_EXAMPLES) {
		const result = checkDoc(JSON.parse(JSON.stringify(make())));
		expect(result, id).toMatchObject({ opens: true, errors: [], warnings: [] });
	}
}, 20_000);

it("a shade there is none of is refused where it's written", () => {
	const marked = (mark: string) =>
		PaintRowsSchema.safeParse({ rows: ["a"], marks: { a: mark } }).success;
	expect([marked("wood 7"), marked("wood"), marked("wood 9")]).toEqual([true, true, false]);
});
