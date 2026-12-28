import { describe, expect, it } from "vitest";

import { svgInText } from "./svgText";

describe("svgInText", () => {
	it("finds the SVG inside HTML and gives it its namespace", () => {
		const found = svgInText(
			'<div class="icon"><svg viewBox="0 0 8 8"><path d="M0 0h8"/></svg></div>',
		);
		expect(found).toBe(
			'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path d="M0 0h8"/></svg>',
		);
	});

	it("leaves a whole file as it is, past its declaration", () => {
		const svg = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="4" height="4"/></svg>';
		expect(svgInText(`<?xml version="1.0"?>\n${svg}\n`)).toBe(svg);
	});

	it("wraps drawing elements that came alone", () => {
		expect(svgInText('  <path d="M0 0L4 4"/>')).toBe(
			'<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0L4 4"/></svg>',
		);
	});

	it("says no to anything else", () => {
		expect(svgInText("hello")).toBe(null);
		expect(svgInText("<svg>never closed")).toBe(null);
		expect(svgInText("<p>text</p>")).toBe(null);
	});
});
