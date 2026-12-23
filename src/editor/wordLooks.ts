import { drawnTextOf } from "#/doc/patternWords";
import {
	PatternWordSchema,
	type TPatternWord,
	type TWordGround,
	type TWordOutline,
	WordOutlineSchema,
} from "#/doc/schema";

import type { TPatternSettings } from "./patterns";

/**
 * Whole ways for a word to be on its pattern, each a picture to pick from: they set how the word is
 * laid out, filled and outlined and what's behind it, and leave its text, font and letters alone.
 */
export interface IWordLook {
	id: string;
	name: string;
	hint: string;
	word: Pick<TPatternWord, "layout" | "fill" | "size" | "y"> & {
		outlineWidths: number[];
		outlinesRepeat?: boolean;
	};
	ground: TWordGround["kind"];
}

export const WORD_LOOKS: IWordLook[] = [
	{
		id: "filled",
		name: "Filled",
		hint: "The pattern fills the letters, in quiet tones all round them.",
		word: { layout: "once", fill: "pattern", size: 0.84, y: 0.5, outlineWidths: [] },
		ground: "quiet",
	},
	{
		id: "outlined",
		name: "Outlined",
		hint: "Clear letters, held off the whole pattern by lines round them.",
		word: {
			layout: "once",
			fill: "color",
			size: 0.74,
			y: 0.5,
			outlineWidths: [0.06, 0.06, 0.06, 0.06, 0.06],
		},
		ground: "pattern",
	},
	{
		id: "echo",
		name: "Echo",
		hint: "Lines run out from the letters over everything.",
		word: {
			layout: "once",
			fill: "pattern",
			size: 0.72,
			y: 0.5,
			outlineWidths: Array(6).fill(0.09),
			outlinesRepeat: true,
		},
		ground: "color",
	},
	{
		id: "sticker",
		name: "Sticker",
		hint: "The pattern in the letters, with one broad border round them on a plain color.",
		word: { layout: "once", fill: "pattern", size: 0.76, y: 0.5, outlineWidths: [0.03, 0.09] },
		ground: "color",
	},
	{
		id: "rows",
		name: "Rows",
		hint: "The word over and over in rows, one pattern through them all.",
		word: { layout: "rows", fill: "pattern", size: 1, y: 0.5, outlineWidths: [] },
		ground: "color",
	},
	{
		id: "rings",
		name: "Rings",
		hint: "The word round and round, on the pattern in quiet tones.",
		word: { layout: "rings", fill: "color", size: 0.9, y: 0.5, outlineWidths: [] },
		ground: "quiet",
	},
	{
		id: "clear",
		name: "Clear",
		hint: "Letters of one color on the pattern as it is.",
		word: { layout: "once", fill: "color", size: 0.8, y: 0.5, outlineWidths: [] },
		ground: "pattern",
	},
	{
		id: "caption",
		name: "Caption",
		hint: "Small, low down, with the pattern left to itself.",
		word: { layout: "once", fill: "color", size: 0.24, y: 0.88, outlineWidths: [] },
		ground: "pattern",
	},
];

export const outlinesOf = (widths: number[]): TWordOutline[] =>
	widths.map((width, index) => WordOutlineSchema.parse({ id: `o${index + 1}`, width }));

/** A word with a look put on it. */
export const wordInLook = (word: TPatternWord, look: IWordLook): TPatternWord => {
	const { outlineWidths, outlinesRepeat = false, ...rest } = look.word;
	return {
		...word,
		...rest,
		x: 0.5,
		// Rows look best at a slant, and everything else level.
		rotation: look.word.layout === "rows" ? -18 : 0,
		outlines: outlinesOf(outlineWidths),
		outlinesRepeat,
		shift: 0,
	};
};

/** The look a word has, as near as one is: what's been changed since in its sizes and colors aside. */
export const lookOfWord = ({ wordGround }: TPatternSettings, word: TPatternWord) =>
	WORD_LOOKS.find(
		({ id, word: { outlineWidths, outlinesRepeat = false, layout, fill }, ground }) =>
			word.layout === layout &&
			(word.fill === fill || layout === "rings") &&
			word.outlinesRepeat === outlinesRepeat &&
			(outlinesRepeat || word.outlines.length === outlineWidths.length) &&
			wordGround.kind === ground &&
			// Clear and Caption differ by where the word is alone.
			(ground !== "pattern" || fill !== "color" || outlineWidths.length > 0
				? true
				: word.y > 0.7 === (id === "caption")),
	) ?? null;

/** The id a pattern's first word goes by. */
export const FIRST_WORD_ID = "w1";

export const wordWith = (text: string, look: Partial<TPatternWord> = {}): TPatternWord => ({
	...PatternWordSchema.parse({ id: FIRST_WORD_ID, stretch: 1.6 }),
	...look,
	text,
});

/** A new word for a pattern that has some: smaller, under the last one, in its font. */
export const wordAfter = (words: TPatternWord[]): TPatternWord => {
	const last = words.at(-1) ?? wordWith("");
	const taken = new Set(words.map((word) => word.id));
	let place = words.length + 1;
	while (taken.has(`w${place}`)) {
		place++;
	}
	return {
		...wordWith("And more"),
		id: `w${place}`,
		fontId: last.fontId,
		isCapitals: last.isCapitals,
		fill: last.layout === "once" ? last.fill : "color",
		size: Math.max(Math.round(last.size * 40) / 100, 0.05),
		y: last.y > 0.7 ? 0.15 : 0.85,
	};
};

/** The settings with nothing written on them: for what's kept in this browser, which holds no word. */
export const withoutWords = (settings: TPatternSettings): TPatternSettings =>
	settings.words.length === 0 ? settings : { ...settings, words: [] };

export const hasTypedWords = ({ words }: Pick<TPatternSettings, "words">) =>
	words.some((word) => drawnTextOf(word) !== "");
