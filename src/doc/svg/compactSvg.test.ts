import { describe, expect, it } from "vitest";

import { buildDisplayList } from "../display/buildDisplayList";
import { newDoc, newShape, rectShape } from "../makers";
import type { TShape } from "../schema/shape";

import { compactSvg, NotCompactError, shortColor, svgDataUri } from "./compactSvg";

const NO_STROKE = { enabled: false } as const;

const rect = (x: number, y: number, width: number, height: number, color: string, more = {}) =>
	rectShape(x, y, width, height, {
		fill: { kind: "solid", color },
		stroke: NO_STROKE,
		...more,
	} as Partial<TShape>);

const compactOf = (shapes: TShape[], repeats = false, [width, height] = [100, 60]) => {
	const doc = newDoc({ width, height, shapes });

	return compactSvg(buildDisplayList(doc, 0), { folded: new Set(), repeats });
};

describe("compactSvg", () => {
	it("writes colors as short as they go", () => {
		expect(shortColor("#ffffff")).toBe("#fff");
		expect(shortColor("#11223344")).toBe("#1234");
		expect(shortColor("#0b132b")).toBe("#0b132b");
		expect(shortColor("#FF0000")).toBe("#f00");
	});

	it("puts what lies under everything in the background", () => {
		const { svg, backgroundColor } = compactOf([
			rect(0, 0, 100, 60, "#112233"),
			rect(10, 10, 20, 20, "#ffffff"),
			rect(50, 10, 20, 20, "#ffffff"),
		]);
		expect(backgroundColor).toBe("#123");
		expect(svg).toBe(
			"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 60'><g fill='#fff'><path d='m10 10h20v20h-20z'/><path d='m50 10h20v20h-20z'/></g></svg>",
		);
	});

	it("leaves out what lies off the tile", () => {
		const { svg } = compactOf([rect(0, 0, 100, 60, "#112233"), rect(200, 10, 20, 20, "#ffffff")]);
		expect(svg).not.toContain("<path");
	});

	it("keeps what's drawn over another color over it", () => {
		const { svg } = compactOf([
			rect(10, 10, 40, 40, "#ff0000"),
			rect(20, 20, 20, 20, "#00ff00"),
			rect(25, 25, 10, 10, "#ff0000"),
		]);
		expect(svg.match(/fill='[^']*'/g)).toHaveLength(3);
	});

	it("says no to what it can't write, rather than leave it out", () => {
		const glowing = rect(10, 10, 20, 20, "#ff0000", { glow: { enabled: true } });
		expect(() => compactOf([glowing])).toThrow(NotCompactError);
		expect(() => compactOf([rect(10, 10, 20, 20, "#ff0000", { blend: "add" })])).toThrow(
			NotCompactError,
		);
	});

	it("takes only the part that makes the rest, when it repeats", () => {
		const row = [0, 1, 2, 3].map((i) => rect(i * 25, 0, 10, 60, "#ff0000"));
		expect(compactOf(row, true)).toMatchObject({ width: 25 });
		expect(compactOf(row, false)).toMatchObject({ width: 100, height: 60 });
	});

	it("says a gradient that fills its box once, unless its areas are joined", () => {
		const list = buildDisplayList(
			newDoc({ width: 100, height: 60, shapes: [rect(0, 0, 20, 20, "#ff0000")] }),
			0,
		);
		const [group] = list.groups;
		const [item] = group.items;
		const withStops = (end: string) => {
			const items = [10, 50].map((x): typeof item => ({
				...item,
				matrix: [1, 0, 0, 1, x, 10],
				fill: {
					hasSeam: false,
					paint: {
						kind: "radial",
						cx: 10,
						cy: 10,
						r: 10,
						stops: [
							{ offset: 0, color: "#ff0000" },
							{ offset: 1, color: end },
						],
					},
				},
			}));

			return compactSvg({ ...list, groups: [{ ...group, items }] }).svg;
		};
		const fading = withStops("#ff000000");
		expect(fading.match(/<radialGradient id='a'>/g)).toHaveLength(1);
		expect(fading.match(/<path/g)).toHaveLength(2);
		// Opaque ones could be one path, whose box is another: each says where it is.
		expect(withStops("#0000ff").match(/<radialGradient [^>]*cx=/g)).toHaveLength(2);
	});

	it("draws an empty document as nothing", () => {
		expect(compactOf([newShape()]).svg).toMatch(/^<svg[^>]*\/?>(<\/svg>)?$/);
	});
});

describe("svgDataUri", () => {
	it("escapes what a stylesheet or an address would take for its own, and nothing else", () => {
		const svg = "<svg xmlns='http://www.w3.org/2000/svg'><path fill='#fff' d='m0 0h10.5%'/></svg>";
		const uri = svgDataUri(svg);
		expect(uri.startsWith("data:image/svg+xml,")).toBe(true);
		expect(decodeURIComponent(uri.slice("data:image/svg+xml,".length))).toBe(svg);
		expect(uri).not.toMatch(/["#<>\n]/);
		expect(uri).toContain("xmlns='http://www.w3.org/2000/svg'");
	});
});
