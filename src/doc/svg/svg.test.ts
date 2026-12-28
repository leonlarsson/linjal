import { describe, expect, it } from "vitest";

import { buildDisplayList } from "../display/buildDisplayList";
import { newDoc, rectShape } from "../makers";
import { GroupSchema } from "../schema";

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

describe("a shape that blends inside a mask", () => {
	const lit = { ...rectShape(80, 80, 200, 200), id: "lit", groupId: "g", blend: "screen" as const };
	const doc = (glows: boolean) =>
		newDoc({
			width: 400,
			height: 300,
			shapes: [
				rectShape(0, 0, 400, 300),
				{ ...rectShape(50, 50, 100, 100), groupId: "g" },
				{ ...lit, glow: { ...lit.glow, enabled: glows } },
			],
			groups: [GroupSchema.parse({ id: "g", isClipped: true })],
		});

	it.each([false, true])("blends as the mask does, with what's under both: glowing %s", (glows) => {
		const svg = displayListToSvg(buildDisplayList(doc(glows), 0));
		expect(svg).toMatch(/<g clip-path="url\(#\w+\)" style="mix-blend-mode:screen">/);
		// Within one that's cut off and doesn't blend itself, it would have nothing to blend with.
		expect(svg.match(/mix-blend-mode/g)).toHaveLength(1);
	});
});
