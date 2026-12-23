import type { TFontId } from "#/doc/schema";

import { fontNow, type ITextFont, loadFont } from "../fonts";
import { layoutText } from "../text";

import type { INamePlan } from "./doc";
import type { INameFont } from "./letters";
import { fontsFor, type INameAsked, planOf } from "./plan";
import { capitalsOf } from "./word";

/** A word's picture, and what of the word no font here has letters for. */
export interface INamePicture {
	plan: INamePlan;
	/** The characters left out of it, each once. */
	missing: string[];
	/** None of its letters could be drawn: the picture is its pattern alone. */
	isPatternAlone: boolean;
}

/** What goes with a letter without being one: joiners and the signs that pick how an emoji looks. */
const UNSEEN = /[\p{Cf}\p{Variation_Selector}]/gu;

/** The characters of a word a font has no letter for. */
const missingFrom = (font: ITextFont, word: string) =>
	layoutText(font, { text: word, size: 100, letterSpacing: 0, lineHeight: 1 }).missing;

/** The picture with the font that has all of a word, or the most of it. */
const madeWith = (
	asked: INameAsked,
	word: string,
	font: INameFont,
	lost: string[],
): INamePicture => {
	const missing = [...new Set(lost)];
	const drawn = [...word]
		.filter((character) => !missing.includes(character))
		.join("")
		.replace(/ +/g, " ")
		.trim();
	const isPatternAlone = !drawn || (missing.length > 0 && !/[\p{L}\p{N}]/u.test(drawn));
	return {
		plan: planOf(asked, isPatternAlone ? null : { drawn, font }),
		missing,
		isPatternAlone,
	};
};

/** The picture from the fonts read so far, or the font it waits for. */
const attempt = (asked: INameAsked): INamePicture | TFontId => {
	const word = capitalsOf(asked.word).replace(UNSEEN, "");
	let best: { font: INameFont; lost: string[] } | null = null;
	for (const id of fontsFor(asked)) {
		const font = fontNow(id, word);
		if (!font) {
			return id;
		}
		const lost = missingFrom(font, word);
		if (!best || lost.length < best.lost.length) {
			best = { font: { id, font }, lost };
		}
		if (lost.length === 0) {
			break;
		}
	}
	if (!best) {
		throw new Error("No font to set the word in");
	}
	return madeWith(asked, word, best.font, best.lost);
};

/** A word's picture at once, when the fonts it needs have been read; else null. */
export const pictureNow = (asked: INameAsked): INamePicture | null => {
	const made = attempt(asked);
	return typeof made === "string" ? null : made;
};

/** A word's picture, once the fonts it needs have been fetched. */
export const pictureOf = async (asked: INameAsked): Promise<INamePicture> => {
	for (;;) {
		const made = attempt(asked);
		if (typeof made !== "string") {
			return made;
		}
		await loadFont(made, capitalsOf(asked.word).replace(UNSEEN, ""));
	}
};
