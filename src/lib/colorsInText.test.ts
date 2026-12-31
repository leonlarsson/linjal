import { describe, expect, it } from "vitest";

import { colorsInText } from "./colorsInText";

const hexesIn = (text: string) => colorsInText(text).colors.map(({ color }) => color);
const TWO = ["#ff5a36", "#12224f"];

describe("colors in a text", () => {
	it.each([
		["#ff5a36, #12224f"],
		["ff5a36 12224f"],
		["FF5A36\n12224F\n"],
		["#ff5a36#12224f"],
		["ff5a36-12224f"],
		["https://example.com/palette/ff5a36-12224f"],
		['["#ff5a36", "#12224f"]'],
		["0xff5a36 | 0x12224f"],
		["rgb(255, 90, 54); rgb(18 34 79)"],
		["rgba(255, 90, 54, 0.4) / rgb(18 34 79 / 80%)"],
		["255, 90, 54\n18, 34, 79"],
		["--main: #ff5a36;\n--ink: #12224fff;"],
		["Our red is #FF5A36 and the navy #12224F."],
	])("are read from %j", (text) => {
		expect(hexesIn(text)).toEqual(TWO);
	});

	it("are read from other ways to write one", () => {
		expect(hexesIn("hsl(0 100% 50%) hsl(120, 100%, 25%) hsla(240deg, 100%, 50%, 1)")).toEqual([
			"#ff0000",
			"#008000",
			"#0000ff",
		]);
		expect(hexesIn("hwb(0 0% 0%), hwb(0 60% 60%)")).toEqual(["#ff0000", "#808080"]);
		expect(hexesIn("oklch(62.8% 0.2577 29.23) oklch(0.452 0.3131 264.05)")).toEqual([
			"#ff0000",
			"#0000ff",
		]);
		expect(hexesIn("oklab(1 0 0), color(srgb 1 0.5 0)")).toEqual(["#ffffff", "#ff8000"]);
		expect(hexesIn("color(display-p3 1 1 1) color(display-p3 0.4 0.4 0.4)")).toEqual([
			"#ffffff",
			"#666666",
		]);
		expect(hexesIn("navy, Tomato, #fc0")).toEqual(["#000080", "#ff6347", "#ffcc00"]);
		expect(hexesIn("f00 0f0 00f")).toEqual(["#ff0000", "#00ff00", "#0000ff"]);
		expect(hexesIn("123456")).toEqual(["#123456"]);
	});

	it.each([
		["add a red thread"],
		["a decade of facades"],
		["https://example.com/gradients/editor#eyJ2IjoxLCJzaGFwZSI6"],
		["10 000 kr"],
		["rgb(from red r g b)"],
		["transparent, #ff000000"],
		[""],
	])("aren't found in %j", (text) => {
		expect(hexesIn(text)).toEqual([]);
	});

	it("are where a CSS gradient has them", () => {
		expect(
			colorsInText(
				"background: linear-gradient(120deg, #ff0000 10%, rgb(0 255 0), blue 50% 60%, white);",
			),
		).toEqual({
			colors: [
				{ color: "#ff0000", at: 0.1 },
				{ color: "#00ff00", at: 0.3 },
				{ color: "#0000ff", at: 0.5 },
				{ color: "#0000ff", at: 0.6 },
				{ color: "#ffffff", at: 1 },
			],
			mixedIn: undefined,
		});
		expect(colorsInText("linear-gradient(to right in oklch, red, blue)").mixedIn).toBe("oklch");
		expect(colorsInText("conic-gradient(from 90deg at 50% 50%, red 0deg, blue 180deg)")).toEqual({
			colors: [
				{ color: "#ff0000", at: 0 },
				{ color: "#0000ff", at: 0.5 },
			],
			mixedIn: undefined,
		});
	});
});
