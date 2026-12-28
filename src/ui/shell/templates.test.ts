import { describe, expect, it } from "vitest";

import { STARTERS } from "#/doc/starters";

import { TEMPLATES } from "./templates";

/** They're artboards to start on, offered as sizes. */
const EMPTY = ["blank", "sprite"];

describe("the templates", () => {
	it("are every starter that's a drawing, each with its picture, in its own shape", () => {
		const shown = TEMPLATES.map(({ id }) => id).sort();
		const drawings = STARTERS.map(({ id }) => id).filter((id) => !EMPTY.includes(id));
		expect(shown).toEqual(drawings.sort());

		for (const { id, width, height, picture, loop, create } of TEMPLATES) {
			const doc = create();
			expect([id, width, height]).toEqual([id, doc.width, doc.height]);
			expect(picture, `a still of ${id}`).toBeTruthy();
			expect(loop, `a loop of ${id}`).toBeTruthy();
		}
	});
});
