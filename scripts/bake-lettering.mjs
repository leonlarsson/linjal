#!/usr/bin/env node
/**
 * Writes src/doc/starters/lettering.ts: the outlines of capital letters and digits from four of
 * the app's fonts, as path data. Starters are plain data made without a browser, so they can't
 * load a font: signs in a starter are spelled with these.
 *
 *   node scripts/bake-lettering.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import opentype from "opentype.js";

const ROOT = new URL("..", import.meta.url).pathname;
const require = createRequire(import.meta.url);

const FONTS = {
	poster: "@fontsource/anton/files/anton-latin-400-normal.woff",
	grotesk: "@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff",
	plain: "@fontsource/inter/files/inter-latin-800-normal.woff",
	mono: "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff",
};
const CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789&!-./+";
/** Letters are baked this tall (the em box), sitting on y = 0. */
const SIZE = 100;

const fonts = {};

for (const [name, file] of Object.entries(FONTS)) {
	const data = readFileSync(require.resolve(file));
	const font = opentype.parse(
		data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
	);
	const scale = SIZE / font.unitsPerEm;
	const capital = font.charToGlyph("H").getBoundingBox();
	const glyphs = {};

	for (const character of CHARACTERS) {
		const glyph = font.charToGlyph(character);
		glyphs[character] = {
			d: glyph.getPath(0, 0, SIZE).toPathData(1),
			advance: Math.round((glyph.advanceWidth ?? 0) * scale * 10) / 10,
		};
	}

	fonts[name] = { capHeight: Math.round(capital.y2 * scale * 10) / 10, glyphs };
}

const lines = [
	"// Written by scripts/bake-lettering.mjs: don't edit by hand.",
	"",
	"export interface IBakedGlyph {",
	"\t/** The letter's outline, 100 units to the em, sitting on y = 0 with its left side at x = 0. */",
	"\td: string;",
	"\t/** How far the next letter starts from this one's start. */",
	"\tadvance: number;",
	"}",
	"",
	"export interface IBakedFont {",
	"\t/** The height of a capital letter. */",
	"\tcapHeight: number;",
	"\tglyphs: Record<string, IBakedGlyph>;",
	"}",
	"",
	`export const LETTERING: Record<${Object.keys(FONTS)
		.map((name) => JSON.stringify(name))
		.join(" | ")}, IBakedFont> = ${JSON.stringify(fonts, null, "\t")};`,
	"",
];
writeFileSync(join(ROOT, "src/doc/starters/lettering.ts"), lines.join("\n"));
console.log("wrote src/doc/starters/lettering.ts");
