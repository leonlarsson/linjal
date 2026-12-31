import { describe, expect, it } from "vitest";

import { agentIndex } from "#/lib/agentGuide";

import { EXPORT_FORMATS } from "./formats";

describe("the export formats", () => {
	it("are all named to a program that writes documents", () => {
		const [, saving = ""] = agentIndex("https://example.com", [], [], [], {
			shapes: [],
			effects: [],
		}).split("## What it can be saved as");

		for (const { label } of EXPORT_FORMATS) {
			expect(saving.split("\n## ")[0]).toContain(label);
		}
	});
});
