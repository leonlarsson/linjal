import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { contrastOf, type IRgba, parseColor, toHex } from "#/lib/color";

/** The colors of `src/styles.css`, as they are without a preference of the system's. */
const tokens = Object.fromEntries(
	[
		...readFileSync("src/styles.css", "utf8")
			.split("@media")[0]
			.matchAll(/^\t--([\w-]+): (#[0-9a-f]{6}|rgb\([^)]*\));/gm),
	].map(([, name, value]) => [name, value]),
);

const rgbaOf = (name: string): IRgba => {
	const value = tokens[name];

	if (value === undefined) {
		throw new Error(`No color is called --${name}`);
	}

	const parts = value.match(/^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/);

	if (!parts) {
		return parseColor(value);
	}

	const [r, g, b, a] = parts.slice(1).map(Number);

	return { r, g, b, a };
};

/** `over` laid on `under`, as a see-through ground is. */
const laidOn = (over: IRgba, under: IRgba): IRgba => ({
	r: over.r * over.a + under.r * (1 - over.a),
	g: over.g * over.a + under.g * (1 - over.a),
	b: over.b * over.a + under.b * (1 - over.a),
	a: 1,
});

/** How much a color stands out from a ground, or from several laid on each other, the lowest first (WCAG 2.2). */
const contrast = (color: string, ...grounds: string[]) => {
	const ground = grounds.map(rgbaOf).reduce((under, over) => laidOn(over, under));

	return contrastOf(toHex({ ...rgbaOf(color), a: 1 }), toHex(ground));
};

const PANELS = ["bg", "surface", "surface-raised", "surface-sunken"];

describe("the interface's colors", () => {
	it.each([
		...PANELS.flatMap((ground) => [
			["text", ground],
			["text-muted", ground],
			["danger", ground],
		]),
		["tooltip-text", "tooltip-bg"],
		["text-muted-lit", "tooltip-bg"],
		["text-muted-lit", "selected"],
		["text", "selected"],
		["text", "control-on"],
		["accent-contrast", "accent"],
		["accent-contrast", "accent-hover"],
		["accent-contrast", "danger-fill"],
		["danger", "surface-raised", "hot-soft"],
	])("can be read: %s on %s %s", (color, ...grounds) => {
		expect(contrast(color, ...grounds)).toBeGreaterThanOrEqual(4.5);
	});

	it.each([
		...PANELS.flatMap((ground) => [
			["accent", ground],
			["control-line", ground],
		]),
		...[...PANELS, "tooltip-bg", "selected", "control-on"].map((ground) => ["focus-ring", ground]),
	])("shows where a control or the keyboard is: %s on %s", (color, ground) => {
		expect(contrast(color, ground)).toBeGreaterThanOrEqual(3);
	});
});
