import { STILL } from "#/doc/patternMotion";
import { WordGroundSchema } from "#/doc/schema";

import { DEFAULT_GRID, type IPatternPicture, withThrowAsNow } from "../patternLink";
import { wordWith } from "../wordLooks";

import { type ISize, throwFor } from "./throws";
import { keyOfWord, MOST_NAME_LENGTH, wordOf } from "./word";

/**
 * The picture a word has by itself: the same for the same word everywhere and for good, which is
 * what `/name#anna` promises. It's a pattern with that word on it and nothing more, thrown from the
 * word instead of a seed, so from there on everything about it can be changed.
 */

/** A word's own picture. */
export const ownPictureOf = (typed: string, size: ISize): IPatternPicture => {
	const word = wordOf(typed);
	const { settings, look } = throwFor(keyOfWord(word), word, size);
	return {
		settings: {
			...withThrowAsNow(settings),
			words: [wordWith(word, look.word)],
			wordGround: WordGroundSchema.parse(look.ground),
		},
		grid: DEFAULT_GRID,
		width: size.width,
		height: size.height,
		motion: STILL,
	};
};

/** Whether two pictures are the same but for what a link says of itself. */
const isSame = (one: IPatternPicture, other: IPatternPicture) =>
	JSON.stringify(one.settings) === JSON.stringify(other.settings) &&
	JSON.stringify(one.grid) === JSON.stringify(other.grid);

/**
 * The word whose own picture this is, with nothing changed; null when something is, or when
 * it's of no word.
 */
export const wordOwning = (picture: IPatternPicture): string | null => {
	const [first] = picture.settings.words;
	if (!first || picture.grid.enabled || (picture.motion?.tracks.length ?? 0) > 0) {
		return null;
	}
	const word = wordOf(first.text);
	if ([...first.text.trim()].length > MOST_NAME_LENGTH) {
		return null;
	}
	// What's typed can have a space at its end.
	const settings = { ...picture.settings, words: [{ ...first, text: word }] };
	return word !== "" && isSame({ ...picture, settings }, ownPictureOf(word, picture))
		? first.text
		: null;
};
