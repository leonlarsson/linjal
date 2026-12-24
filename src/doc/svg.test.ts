import { describe, expect, it } from "vitest";

import { buildDisplayList } from "./displayList";
import { newDoc, rectShape } from "./makers";
import { displayListToSvg } from "./svg";

describe("an SVG's size", () => {
	const list = buildDisplayList(
		newDoc({ width: 400, height: 300, shapes: [rectShape(0, 0, 50, 50)] }),
		0,
	);

	it("is as many pixels as the artboard", () => {
		expect(displayListToSvg(list)).toContain('width="400" height="300" viewBox="0 0 400 300"');
	});

	it("is a real one when it's given, with the drawing's own px inside", () => {
		const svg = displayListToSvg(list, { width: { length: 100, unit: "mm" } });
		expect(svg).toContain('width="100mm" height="75mm" viewBox="0 0 400 300"');
	});
});
