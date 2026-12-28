import { type Font } from "opentype.js";

import { type TText } from "#/doc/schema/shape";
import { measurePath, startOnPath } from "#/doc/text/textOnPath";
import { thousandths } from "#/lib/math";

export interface ITextOptions {
	text: string;
	size: number;
	/** Added between letters, as a share of the size. */
	letterSpacing: number;
	lineHeight: number;
	/** Which side of x = 0 the lines are set from; centred on it when left out. */
	align?: TText["align"];
	/** Lines longer than this are broken between words. */
	boxWidth?: number | null;
	onPath?: TText["onPath"];
}

export interface ILetter {
	character: string;
	d: string;
}

export interface ITextLayout {
	letters: ILetter[];
	/** On a line: the run's width and where each letter drawn stands in it (`onPath.letters`). */
	run?: { width: number; letters: [number, number][] };
	x: number;
	y: number;
	width: number;
	height: number;
	/** Characters the font has no letter for. */
	missing: string[];
}

const widthOf = (font: Font, text: string, options: ITextOptions) => {
	const scale = options.size / font.unitsPerEm;
	const glyphs = font.stringToGlyphs(text);
	let width = 0;
	glyphs.forEach((glyph, i) => {
		const next = glyphs[i + 1];
		width += ((glyph.advanceWidth ?? 0) + (next ? font.getKerningValue(glyph, next) : 0)) * scale;

		if (next) {
			width += options.letterSpacing * options.size;
		}
	});

	return width;
};

/** A typed line as the lines that fit the box: broken between words, never inside one. */
const wrapLine = (font: Font, line: string, options: ITextOptions, width: number) => {
	const lines: string[] = [];
	let current = "";

	for (const word of line.split(" ")) {
		const longer = current === "" ? word : `${current} ${word}`;

		if (current !== "" && widthOf(font, longer, options) > width) {
			lines.push(current);
			current = word;
		} else {
			current = longer;
		}
	}

	lines.push(current);

	return lines;
};

const layoutOnPath = (font: Font, options: ITextOptions): ITextLayout => {
	const onPath = options.onPath as NonNullable<TText["onPath"]>;
	const scale = options.size / font.unitsPerEm;
	const path = measurePath(onPath);
	const line = options.text.replace(/\s*\n\s*/g, " ");
	const glyphs = font.stringToGlyphs(line);
	const characters = [...line];
	const width = widthOf(font, line, options);
	const align = options.align ?? "center";
	const start = startOnPath(path.total, width, align, onPath.offset);
	const letters: ILetter[] = [];
	const stands: [number, number][] = [];
	const missing: string[] = [];
	let x = 0;
	glyphs.forEach((glyph, i) => {
		const advance = (glyph.advanceWidth ?? 0) * scale;
		const next = glyphs[i + 1];
		const character = characters[i] ?? "";
		const middle = x + advance / 2;
		const { spot, angle } = path.at(start + middle);
		x += advance + (next ? font.getKerningValue(glyph, next) * scale : 0);

		if (next) {
			x += options.letterSpacing * options.size;
		}

		if (glyph.index === 0 && character.trim() !== "") {
			missing.push(character);

			return;
		}

		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		const place = (px: number, py: number) =>
			`${thousandths(spot[0] + px * cos - py * sin)} ${thousandths(spot[1] + px * sin + py * cos)}`;
		const d = glyph
			.getPath(-advance / 2, 0, options.size)
			.commands.map((command) => {
				switch (command.type) {
					case "M":
					case "L":
						return `${command.type}${place(command.x, command.y)}`;
					case "C":
						return `C${place(command.x1, command.y1)} ${place(command.x2, command.y2)} ${place(command.x, command.y)}`;
					case "Q":
						return `Q${place(command.x1, command.y1)} ${place(command.x, command.y)}`;
					default:
						return "Z";
				}
			})
			.join("");

		if (d !== "") {
			letters.push({ character, d });
			stands.push([thousandths(middle), thousandths(advance)]);
		}
	});
	const xs = path.spots.map((spot) => spot[0]);
	const ys = path.spots.map((spot) => spot[1]);
	const left = Math.min(...xs) - options.size;
	const top = Math.min(...ys) - options.size;

	return {
		letters,
		run: { width, letters: stands },
		x: left,
		y: top,
		width: Math.max(...xs) + options.size - left,
		height: Math.max(...ys) + options.size - top,
		missing,
	};
};

/** Where every letter of the text goes: each line set from x = 0 by its alignment, the first baseline at y = 0. */
export const layoutText = (font: Font, options: ITextOptions): ITextLayout => {
	if (options.onPath) {
		return layoutOnPath(font, options);
	}

	const scale = options.size / font.unitsPerEm;
	const letters: ILetter[] = [];
	const missing: string[] = [];
	let minX = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	const align = options.align ?? "center";
	const { boxWidth } = options;
	const lines = options.text
		.split("\n")
		.flatMap((line) => (boxWidth ? wrapLine(font, line, options, boxWidth) : [line]));
	lines.forEach((line, lineIndex) => {
		const glyphs = font.stringToGlyphs(line);
		const characters = [...line];
		// Where each letter starts, before the line is centred.
		const starts: number[] = [];
		let x = 0;
		glyphs.forEach((glyph, i) => {
			starts.push(x);
			const next = glyphs[i + 1];
			const kerning = next ? font.getKerningValue(glyph, next) : 0;
			x += ((glyph.advanceWidth ?? 0) + kerning) * scale;

			if (next) {
				x += options.letterSpacing * options.size;
			}
		});
		const baseline = lineIndex * options.size * options.lineHeight;
		const left = align === "left" ? 0 : align === "right" ? -x : -x / 2;
		glyphs.forEach((glyph, i) => {
			const character = characters[i] ?? "";

			if (glyph.index === 0 && character.trim() !== "") {
				missing.push(character);

				return;
			}

			const d = glyph.getPath(starts[i] + left, baseline, options.size).toPathData(3);

			if (d !== "") {
				letters.push({ character, d });
			}
		});
		minX = Math.min(minX, left);
		maxX = Math.max(maxX, left + x);
	});
	const top = -font.ascender * scale;
	const bottom = (lines.length - 1) * options.size * options.lineHeight - font.descender * scale;

	return { letters, x: minX, y: top, width: maxX - minX, height: bottom - top, missing };
};
