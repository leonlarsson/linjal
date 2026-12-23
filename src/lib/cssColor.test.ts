import { describe, expect, it } from "vitest";

import { storedColorOf } from "./cssColor";

describe("a color someone else wrote", () => {
	it("becomes hex, whichever way CSS lets it be written", () => {
		expect(["#fff", "#f008", "tomato", "Navy", " #0B0B10 "].map(storedColorOf)).toEqual([
			"#ffffff",
			"#ff000088",
			"#ff6347",
			"#000080",
			"#0B0B10",
		]);
		expect(
			["rgb(255, 0, 0)", "rgb(255 0 0 / 50%)", "rgba(0,0,255,0.5)"].map(storedColorOf),
		).toEqual(["#ff0000", "#ff000080", "#0000ff80"]);
		expect(storedColorOf("transparent")).toBe("#00000000");
	});

	it("is black when it's no color", () => {
		expect(["", "#12", "a nice red", "constructor"].map(storedColorOf)).toEqual(
			Array(4).fill("#000000"),
		);
	});
});
