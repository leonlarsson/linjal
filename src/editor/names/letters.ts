import type { TCurve } from "#/doc/bezier";
import { TextSchema, type TFontId } from "#/doc/schema";
import { parsePathData } from "#/doc/svgPath";
import { boundsOf, type IBounds, type TVec } from "#/lib/math";

import type { ITextFont } from "../fonts";
import { layoutText } from "../text";

import type { INameText } from "./doc";

export interface INameFont {
	id: TFontId;
	font: ITextFont;
}

/** The box round what letters draw, which their font's own box is taller than. */
export const inkOf = (outlines: string[]): IBounds =>
	boundsOf(
		outlines
			.flatMap(parsePathData)
			.flatMap((subpath): TVec[] => [
				subpath.start,
				...subpath.pieces.flatMap((piece) => [
					piece.to,
					piece.c1 ?? piece.to,
					piece.c2 ?? piece.to,
				]),
			]),
	);

interface ISetting {
	size: number;
	letterSpacing?: number;
	lineHeight?: number;
	scale?: TVec;
	rotation?: number;
}

/** Words set in a font, the middle of what they draw at `at`. */
export const setLetters = (
	{ id, font }: INameFont,
	content: string,
	at: TVec,
	{ size, letterSpacing = 0, lineHeight = 1.15, scale = [1, 1], rotation = 0 }: ISetting,
): INameText & { ink: IBounds } => {
	const text = TextSchema.parse({ content, fontId: id, size, letterSpacing, lineHeight });
	const layout = layoutText(font, { ...text, text: content });
	const outlines = layout.letters.map((letter) => letter.d);
	const ink = inkOf(outlines);
	return {
		text,
		outlines,
		middle: [(ink.minX + ink.maxX) / 2, (ink.minY + ink.maxY) / 2],
		at,
		scale,
		rotation,
		ink,
	};
};

/**
 * How far apart rows of words are set so that no letter touches one in another row, as a multiple
 * of their size: an accent under a letter would take a piece out of both.
 */
export const leastLineHeight = (font: INameFont, content: string, letterSpacing = 0) => {
	const { ink } = setLetters(font, content.replaceAll("\n", " "), [0, 0], {
		size: 100,
		letterSpacing,
	});
	return (ink.maxY - ink.minY) / 100 + 0.1;
};

/** Words set round a closed line, whose own middle is at `at`. */
export const setOnCircle = (
	{ id, font }: INameFont,
	content: string,
	at: TVec,
	{
		size,
		letterSpacing,
		curves,
		rotation,
	}: { size: number; letterSpacing: number; curves: TCurve[]; rotation: number },
): INameText => {
	const text = TextSchema.parse({
		content,
		fontId: id,
		size,
		letterSpacing,
		onPath: { lineId: null, curves, isClosed: true, offset: 0 },
	});
	const layout = layoutText(font, { ...text, text: content });
	return {
		text: { ...text, onPath: text.onPath && { ...text.onPath, ...layout.run } },
		outlines: layout.letters.map((letter) => letter.d),
		middle: [0, 0],
		at,
		scale: [1, 1],
		rotation,
	};
};

/** Words put on so many lines, each as near as long as the others as their order lets them be. */
const brokenInto = (words: string[], count: number): string[] => {
	const share = words.join(" ").length / count;
	const lines: string[][] = [];
	let length = 0;
	for (const word of words) {
		// The line this word's middle is on, had the words been cut into even lengths.
		const at = Math.min(Math.floor((length + word.length / 2) / share), count - 1);
		lines[at] = [...(lines[at] ?? []), word];
		length += word.length + 1;
	}
	return lines.flatMap((line) => (line ? [line.join(" ")] : []));
};

/** The ways of putting words on lines, in their order, that could give the largest letters. */
const linesOf = (words: string[]): string[][] =>
	words.map((_, index) => brokenInto(words, index + 1));

/** The most a font's em box is taller than a room: capitals fill it well before. */
const TALLEST_EM = 1.5;

/**
 * Words as large as a room lets them be: broken over the lines that give the largest letters,
 * and, where the room is still taller than they are, stretched up to `mostStretch` times as tall.
 */
export const fitLetters = (
	font: INameFont,
	word: string,
	at: TVec,
	room: { width: number; height: number },
	{ letterSpacing = 0, mostStretch = 1 } = {},
) => {
	const lineHeight = leastLineHeight(font, word, letterSpacing);
	const trial = 100;
	let best: { content: string; size: number; stretch: number; area: number } | null = null;
	for (const lines of linesOf(word.split(" "))) {
		const content = lines.join("\n");
		const { ink } = setLetters(font, content, at, { size: trial, letterSpacing, lineHeight });
		const width = ink.maxX - ink.minX;
		const height = ink.maxY - ink.minY;
		// A dot or a dash alone would be made as large as a word is.
		const size = Math.min(
			trial * Math.min(room.width / width, room.height / height),
			room.height * TALLEST_EM,
		);
		const stretch = Math.min(room.height / ((height * size) / trial), mostStretch);
		const area = size * size * stretch;
		if (!best || area > best.area * 1.02) {
			best = { content, size, stretch, area };
		}
	}
	const { content, size, stretch } = best as NonNullable<typeof best>;
	return setLetters(font, content, at, { size, letterSpacing, lineHeight, scale: [1, stretch] });
};
