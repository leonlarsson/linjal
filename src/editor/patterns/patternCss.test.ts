import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { whyNoRepeat } from "#/doc/patterns/shared/repeats";

import { patternCss, straightTileOf } from "./patternCss";
import { DEFAULT_GRID, type IPatternPicture } from "./patternLink";

const pictureOf = (
	settings: Partial<TPatternSettings>,
	more: Partial<IPatternPicture> = {},
): IPatternPicture => ({
	settings: { ...DEFAULT_PATTERN, size: 32, repeats: true, ...settings },
	grid: DEFAULT_GRID,
	width: 256,
	height: 256,
	...more,
});

/** The SVG in a rule, and how the rule lays it. */
const readBack = (css: string) => {
	const parts = css.match(/^background: (#?\w+ )?url\("data:image\/svg\+xml,([^"]*)"\) ([^;"]*);$/);

	if (!parts) {
		throw new Error(`not a rule: ${css.slice(0, 80)}`);
	}

	const svg = decodeURIComponent(parts[2]);

	return { color: parts[1]?.trim(), svg, laid: parts[3] };
};

describe("patternCss", () => {
	it("is one rule for every kind, small where the pattern is simple", { timeout: 60_000 }, () => {
		for (const { id } of PATTERN_KINDS.filter((kind) => whyNoRepeat({ kind: kind.id }) === null)) {
			const { css, bytes, width, height } = patternCss(pictureOf({ kind: id }));
			const { svg, laid } = readBack(css);
			expect(laid, id).toBe(`0 0/${width}px ${height}px`);
			expect(svg, id).toMatch(/^<svg [^>]*viewBox='0 0 [\d.]+ [\d.]+'[^>]*>.*<\/svg>$/);
			expect(svg, id).not.toMatch(/NaN|undefined|Infinity|\s{2}/);
			expect(bytes, id).toBe(css.length);
			// At 32 px a cell a stylesheet can hold every kind but one. Botanical's tile is a whole bed of
			// plants, each leaf with its veins and shade, and Copy as CSS says it's large.
			expect(bytes, id).toBeLessThan(id === "botanical" ? 230_000 : 60_000);
		}

		const plain = (settings: Partial<TPatternSettings>) => patternCss(pictureOf(settings)).bytes;
		expect(plain({ kind: "stripes" })).toBeLessThan(1100);
		expect(plain({ kind: "scales" })).toBeLessThan(2600);
		expect(plain({ kind: "squares", coloring: "tiled", stray: 0 })).toBeLessThan(700);
		expect(plain({ kind: "plaid" })).toBeLessThan(1200);
		expect(plain({ kind: "wash" })).toBeLessThan(5000);
		expect(plain({ kind: "herringbone", coloring: "tiled" })).toBeLessThan(1500);
	});

	it("lays a half-drop and a brick as a straight grid of tiles twice as wide or tall", () => {
		const settings = { kind: "bubbles", size: 40, count: 9 } as const;
		const sizeOf = (repeatLayout: TPatternSettings["repeatLayout"]) => {
			const { width, height } = patternCss(pictureOf({ ...settings, repeatLayout }));

			return [width, height];
		};
		expect(sizeOf("straight")).toEqual([256, 256]);
		expect(sizeOf("halfDrop")).toEqual([512, 256]);
		expect(sizeOf("brick")).toEqual([256, 512]);
		const doc = straightTileOf(pictureOf({ ...settings, repeatLayout: "halfDrop" }), 0);
		expect([doc.width, doc.height]).toEqual([512, 256]);
	});

	it("covers with a picture that doesn't repeat", () => {
		const { css, width } = patternCss(pictureOf({ kind: "waves", repeats: false }));
		expect(readBack(css).laid).toBe("center/cover no-repeat");
		expect(width).toBe(256);
		// A kind that can't repeat is a whole picture too, whatever its switch says.
		expect(readBack(patternCss(pictureOf({ kind: "penrose" })).css).laid).toBe(
			"center/cover no-repeat",
		);
		const grid = { ...DEFAULT_GRID, enabled: true };
		expect(readBack(patternCss(pictureOf({}, { grid })).css).laid).toBe("center/cover no-repeat");
	});

	it("still writes a picture that glows, as an SVG file has it", () => {
		const { css } = patternCss(pictureOf({ kind: "heatmap", size: 60 }));
		expect(readBack(css).svg).toMatch(/<filter/);
	});

	it("gives the file that can be used in its place its own color", () => {
		const made = patternCss(pictureOf({ kind: "waves" }));
		const { color, svg } = readBack(made.css);
		expect(color).toMatch(/^#/);
		expect(svg).not.toContain(`<path fill='${color}' d='m0 0h256v256H0z'/>`);
		expect(made.svg).toContain(`<path fill='${color}' d='m0 0h${made.width}v${made.height}H0z'/>`);
		expect(made.cssFor("waves.svg")).toBe(
			`background: ${color} url("waves.svg") 0 0/${made.width}px ${made.height}px;`,
		);
	});
});
