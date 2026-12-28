import { describe, expect, it } from "vitest";

import {
	adjustColor,
	colorAtOffset,
	moveStops,
	recolorStops,
	reverseStops,
	simplifyStops,
	spreadStops,
	stopOrder,
} from "./gradientStops";

const stops = [
	{ offset: 1, color: "#ffffff" },
	{ offset: 0, color: "#000000" },
	{ offset: 0.5, color: "#808080" },
];

describe("gradient stops", () => {
	it("knows the order they lie in and the colour between them, as drawn", () => {
		expect(stopOrder(stops)).toEqual([1, 2, 0]);
		expect(colorAtOffset(stops, 0.25)).toBe("#404040");
		expect(colorAtOffset(stops, -1)).toBe("#000000");
		expect(colorAtOffset(stops, 2)).toBe("#ffffff");
		expect(
			colorAtOffset(
				[
					{ offset: 0, color: "#ff000000" },
					{ offset: 1, color: "#ff0000" },
				],
				0.5,
			),
		).toBe("#ff000080");
	});

	it("simplifies away the stops that change nothing, and keeps those that do", () => {
		// A straight blend sampled at twenty stops is two stops.
		const sampled = Array.from({ length: 21 }, (_, i) => ({
			offset: i / 20,
			color: colorAtOffset(
				[
					{ offset: 0, color: "#102030" },
					{ offset: 1, color: "#f0e0d0" },
				],
				i / 20,
			),
		}));
		expect(simplifyStops(sampled, 1.5).map((stop) => stop.offset)).toEqual([0, 1]);
		// A bump in the middle stays.
		const bumped = sampled.map((stop, i) => (i === 10 ? { ...stop, color: "#ff0000" } : stop));
		const kept = simplifyStops(bumped, 1.5).map((stop) => stop.offset);
		expect(kept).toContain(0.5);
		expect(kept.length).toBeLessThan(8);
		// Nothing far from what it was, anywhere.
		const simple = simplifyStops(bumped, 1.5);

		for (let t = 0; t <= 1; t += 0.01) {
			const a = Number.parseInt(colorAtOffset(bumped, t).slice(1, 3), 16);
			const b = Number.parseInt(colorAtOffset(simple, t).slice(1, 3), 16);
			expect(Math.abs(a - b)).toBeLessThanOrEqual(2);
		}
	});

	it("spreads the picked stops evenly between the outer two, or all of them over the whole", () => {
		const five = [0, 0.1, 0.15, 0.5, 0.9].map((offset) => ({ offset, color: "#000000" }));
		expect(spreadStops(five, [1, 2, 3]).map((stop) => stop.offset)).toEqual([
			0, 0.1, 0.3, 0.5, 0.9,
		]);
		expect(spreadStops(five, []).map((stop) => stop.offset)).toEqual([0, 0.25, 0.5, 0.75, 1]);
	});

	it("reverses, adjusts colours, and moves stops together without passing an end", () => {
		expect(reverseStops(stops).map((stop) => stop.offset)).toEqual([0, 1, 0.5]);
		expect(adjustColor("#336699", { hueShift: 0, lightness: 0, opacityScale: 1 })).toBe("#336699");
		expect(adjustColor("#336699", { hueShift: 0, lightness: 0, opacityScale: 0.5 })).toBe(
			"#33669980",
		);
		const channelsOf = (color: string) =>
			[1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16));
		const lighter = adjustColor("#336699", { hueShift: 0, lightness: 0.2, opacityScale: 1 });
		channelsOf(lighter).forEach((channel, i) => {
			expect(channel).toBeGreaterThan([0x33, 0x66, 0x99][i]);
		});
		const moved = moveStops(
			[0.2, 0.3, 0.9].map((offset) => ({ offset, color: "#000000" })),
			[1, 2],
			0.5,
		);
		expect(moved.map((stop) => stop.offset)).toEqual([0.2, 0.4, 1]);
	});

	it("recolours picked stops by what changed the main one, keeping their shading", () => {
		const band = [
			{ offset: 0, color: "#000000" },
			{ offset: 0.3, color: "#806000" },
			{ offset: 0.5, color: "#ffc000" },
			{ offset: 1, color: "#ffffff" },
		];
		const blue = recolorStops(band, [1, 2], 2, "#0040ff");
		// The main stop is the colour asked for; the darker one is the same blue, as dark as it was.
		expect(blue.map((stop) => stop.color)).toEqual(["#000000", "#002080", "#0040ff", "#ffffff"]);
		// Alone, a stop just takes the colour.
		expect(recolorStops(band, [0], 0, "#123456")[0].color).toBe("#123456");
		// See-through follows too.
		expect(recolorStops(band, [1, 2], 2, "#ffc00080")[1].color).toBe("#80600080");
	});
});
