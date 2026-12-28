#!/usr/bin/env node
/**
 * Writes src/doc/text/characterOutlines.ts: the outlines of every character on a keyboard, from the
 * app's typewriter font in two weights, as path data round the middle of their cell. Patterns are
 * plain data made without a browser, so they can't load a font: pictures made of characters are
 * typed with these.
 *
 * It also writes src/doc/text/letterOutlines.ts: letters and digits from the app's plain font and its
 * display font, upright and leaning, each with how wide it is, for names set on a drawing.
 *
 *   node scripts/bake-characters.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import opentype from "opentype.js";

const ROOT = new URL("..", import.meta.url).pathname;
const require = createRequire(import.meta.url);

const WEIGHTS = { regular: 500, bold: 800 };
const CHARACTERS = [
	...Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)),
	// What readings are written with besides.
	"°",
	"×",
];
/** Characters are baked this tall (the em box). */
const SIZE = 100;

const round = (value) => Math.round(value * 10) / 10 + 0;

/** How much of its cell a character inks, from its outline's area: holes run the other way. */
const inkOf = (commands, cell) => {
	let area = 0;
	let [x, y] = [0, 0];
	let start = [0, 0];
	const line = (toX, toY) => {
		area += x * toY - toX * y;
		[x, y] = [toX, toY];
	};

	for (const one of commands) {
		if (one.type === "M") {
			[x, y] = [one.x, one.y];
			start = [x, y];
		} else if (one.type === "L") {
			line(one.x, one.y);
		} else if (one.type === "Q" || one.type === "C") {
			const [fromX, fromY] = [x, y];

			for (let i = 1; i <= 8; i++) {
				const t = i / 8;
				const u = 1 - t;

				if (one.type === "Q") {
					line(
						u * u * fromX + 2 * u * t * one.x1 + t * t * one.x,
						u * u * fromY + 2 * u * t * one.y1 + t * t * one.y,
					);
				} else {
					line(
						u ** 3 * fromX + 3 * u * u * t * one.x1 + 3 * u * t * t * one.x2 + t ** 3 * one.x,
						u ** 3 * fromY + 3 * u * u * t * one.y1 + 3 * u * t * t * one.y2 + t ** 3 * one.y,
					);
				}
			}
		} else {
			line(...start);
		}
	}

	return Math.round((Math.abs(area) / 2 / cell) * 100) / 100;
};

/** The same outline with its curves all of one sort, which is what a drawing's paths hold. */
const withCubics = (commands) => {
	let [fromX, fromY] = [0, 0];

	return commands.map((one) => {
		const [x0, y0] = [fromX, fromY];

		if (one.type !== "Z") {
			[fromX, fromY] = [one.x, one.y];
		}

		return one.type === "Q"
			? {
					type: "C",
					x1: x0 + ((one.x1 - x0) * 2) / 3,
					y1: y0 + ((one.y1 - y0) * 2) / 3,
					x2: one.x + ((one.x1 - one.x) * 2) / 3,
					y2: one.y + ((one.y1 - one.y) * 2) / 3,
					x: one.x,
					y: one.y,
				}
			: one;
	});
};

const fontIn = (file) => {
	const data = readFileSync(require.resolve(file));

	return opentype.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
};

const pathDataOf = (commands) =>
	withCubics(commands)
		.map(({ type, x1, y1, x2, y2, x, y }) =>
			type === "Z"
				? "Z"
				: `${type}${[x1, y1, x2, y2, x, y]
						.filter((value) => value !== undefined)
						.map(round)
						.join(" ")}`,
		)
		.join("");

const keyOf = (character) =>
	/^[A-Za-z_$]$/.test(character) || /^\d$/.test(character) ? character : JSON.stringify(character);

const weights = {};

for (const [name, weight] of Object.entries(WEIGHTS)) {
	const font = fontIn(
		`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal.woff`,
	);
	const wide = (font.charToGlyph("H").advanceWidth * SIZE) / font.unitsPerEm;
	const capital = (font.charToGlyph("H").getBoundingBox().y2 * SIZE) / font.unitsPerEm;
	weights[name] = {};

	for (const character of CHARACTERS) {
		const path = font.charToGlyph(character).getPath(-wide / 2, capital / 2, SIZE);
		const d = pathDataOf(path.commands);
		weights[name][character] = { d, ink: inkOf(path.commands, wide * SIZE) };
	}
}

const lines = [
	"// Written by scripts/bake-characters.mjs: don't edit by hand.",
	"",
	"export interface IBakedCharacter {",
	"\t/** Its outline, 100 units to the em, round the middle of a cell 60 wide. */",
	"\td: string;",
	"\t/** How much of its cell it inks. */",
	"\tink: number;",
	"}",
	"",
	'export const CHARACTER_OUTLINES: Record<"regular" | "bold", Record<string, IBakedCharacter>> = {',
];

for (const [name, characters] of Object.entries(weights)) {
	lines.push(`\t${name}: {`);

	for (const [character, { d, ink }] of Object.entries(characters)) {
		lines.push(`\t\t${keyOf(character)}: { d: "${d}", ink: ${ink} },`);
	}

	lines.push("\t},");
}

lines.push("};", "");
writeFileSync(join(ROOT, "src/doc/text/characterOutlines.ts"), lines.join("\n"));
console.log(`${CHARACTERS.length} characters in ${Object.keys(weights).length} weights`);

const FACES = {
	plain: "@fontsource/inter/files/inter-latin-600-normal.woff",
	serif: "@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff",
	italic: "@fontsource/dm-serif-display/files/dm-serif-display-latin-400-italic.woff",
};
const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,-/()&'"];

const faceLines = [
	"// Written by scripts/bake-characters.mjs: don't edit by hand.",
	"",
	"export interface IBakedLetter {",
	"\t/** Its outline, 100 units to the em, round the middle of its own width. */",
	"\td: string;",
	"\t/** How wide it is, with the room it keeps on either side. */",
	"\twide: number;",
	"}",
	"",
	`export const LETTER_OUTLINES: Record<${Object.keys(FACES)
		.map((name) => JSON.stringify(name))
		.join(" | ")}, Record<string, IBakedLetter>> = {`,
];

for (const [name, file] of Object.entries(FACES)) {
	const font = fontIn(file);
	const capital = (font.charToGlyph("H").getBoundingBox().y2 * SIZE) / font.unitsPerEm;
	faceLines.push(`\t${name}: {`);

	for (const letter of LETTERS) {
		const glyph = font.charToGlyph(letter);
		const wide = round((glyph.advanceWidth * SIZE) / font.unitsPerEm);
		const { commands } = glyph.getPath(-wide / 2, capital / 2, SIZE);
		// A font's curves often start with a side of no length, which says nothing here.
		const whole = commands.filter(
			(one, i) =>
				!(one.type === "L" && one.x === commands[i - 1]?.x && one.y === commands[i - 1]?.y),
		);
		faceLines.push(`\t\t${keyOf(letter)}: { d: "${pathDataOf(whole)}", wide: ${wide} },`);
	}

	faceLines.push("\t},");
}

faceLines.push("};", "");
writeFileSync(join(ROOT, "src/doc/text/letterOutlines.ts"), faceLines.join("\n"));
console.log(`${LETTERS.length} letters in ${Object.keys(FACES).length} faces`);
