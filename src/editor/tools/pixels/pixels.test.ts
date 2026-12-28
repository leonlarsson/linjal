import { describe, expect, it } from "vitest";

import { TOOLS } from "#/doc/pixels/tools";

import { PIXEL_KEYS, pixelToolInfo } from "./index";

describe("the pixel tools", () => {
	it("each have a name, a hint and a key of their own", () => {
		const names = TOOLS.map(({ id }) => pixelToolInfo({ toolId: id }).name);
		expect(new Set(names).size).toBe(names.length);
		const withKeys = TOOLS.filter(({ key }) => key);

		for (const { id, key } of withKeys) {
			expect(PIXEL_KEYS.get(key ?? ""), id).toBe(id);
		}

		// One that isn't there falls back to painting, not to a crash.
		expect(pixelToolInfo({ toolId: "from a later version" }).hint).not.toBe("");
	});
});
