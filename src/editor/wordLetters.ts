import {
	drawnTextOf,
	type IWordLetters,
	setLetterSetter,
	type TLetterSetter,
} from "#/doc/patternWords";
import type { TFontId, TPatternWord } from "#/doc/schema";

import { fontNow, type ITextFont, loadFont } from "./fonts";
import { layoutText } from "./textLayout";

/** The fonts a pattern's words are set in, and reading them before the words are drawn. */

/** Tried in turn for a word with a letter the font picked for it doesn't have. */
const FALLBACK_FONTS: TFontId[] = ["anton", "inter"];

/** The letters of a text no more than once each: which font has them all doesn't take the rest. */
const lettersIn = (content: string) => [...new Set(content)].join("");

/** The characters of a text a font has no letter for. */
const missingFrom = (font: ITextFont, letters: string) =>
	layoutText(font, { text: letters, size: 100, letterSpacing: 0, lineHeight: 1 }).missing;

/** The font for a text: the one asked for, or the first with all its letters; else the one to read first. */
const fontFor = (
	asked: TFontId,
	content: string,
): { id: TFontId; font: ITextFont; missing: string[] } | { waitsFor: TFontId } => {
	const letters = lettersIn(content);
	let best: { id: TFontId; font: ITextFont; missing: string[] } | null = null;
	for (const id of new Set([asked, ...FALLBACK_FONTS])) {
		const font = fontNow(id, letters);
		if (!font) {
			return { waitsFor: id };
		}
		const missing = missingFrom(font, letters);
		if (!best || missing.length < best.missing.length) {
			best = { id, font, missing };
		}
		if (missing.length === 0) {
			break;
		}
	}
	return best ?? { waitsFor: asked };
};

/** Sets a word's letters with the fonts read so far. */
export const setWord: TLetterSetter = (text): IWordLetters | null => {
	const found = fontFor(text.fontId, text.content);
	if ("waitsFor" in found) {
		return null;
	}
	const layout = layoutText(found.font, { ...text, text: text.content });
	return {
		fontId: found.id,
		outlines: layout.letters.map((letter) => letter.d),
		run: layout.run,
		missing: found.missing,
	};
};

setLetterSetter(setWord);

/** What a pattern's rings put between words, and a capital they're measured by. */
const BESIDE = " •H";

const lettersOf = (word: TPatternWord) => lettersIn(drawnTextOf(word) + BESIDE);

/** A pattern's settings, or as much of them as says what's written on it. */
type TWorded = { words?: TPatternWord[] };

const waitsFor = (word: TPatternWord): TFontId | null => {
	if (drawnTextOf(word) === "") {
		return null;
	}
	const found = fontFor(word.fontId, lettersOf(word));
	return "waitsFor" in found ? found.waitsFor : null;
};

const wordsIn = (patterns: TWorded[]) => patterns.flatMap(({ words = [] }) => words);

/** Whether every word on these patterns can be drawn at once. */
export const areWordsReady = (patterns: TWorded[]) =>
	wordsIn(patterns).every((word) => waitsFor(word) === null);

/** Reads the fonts the words on these patterns need. */
export const readWords = async (patterns: TWorded[]) => {
	for (const word of wordsIn(patterns)) {
		for (let id = waitsFor(word); id !== null; id = waitsFor(word)) {
			await loadFont(id, lettersOf(word));
		}
	}
};
