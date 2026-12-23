import type { TFontId } from "#/doc/schema";
import { seededRandom } from "#/lib/math";
import { seedOfText } from "#/lib/seedText";

import {
	composeAlone,
	composeEcho,
	composeFilled,
	composeLoud,
	composeQuiet,
	composeRibbons,
	composeRings,
	composeRows,
	type IComposed,
	type IComposing,
} from "./compositions";
import type { INamePlan } from "./doc";
import type { INameFont } from "./letters";
import { NAME_PALETTES, tonesOf } from "./palettes";
import { LIGHT_RECIPE_IDS, NAME_LOOP, RECIPE_IDS, type TRecipeId } from "./recipes";
import { capitalsOf, keyOfWord } from "./word";

/** How a word is in its picture. */
export type TNameLook = "filled" | "clear" | "repeated";

export const NAME_LOOKS: TNameLook[] = ["filled", "clear", "repeated"];

interface IWay {
	compose: (composing: IComposing) => IComposed;
	recipes: TRecipeId[];
	/** The fonts it's thrown from, one named twice as often as one named once. */
	fonts: TFontId[];
}

const filled: IWay = {
	compose: composeFilled,
	recipes: RECIPE_IDS,
	fonts: ["anton", "anton", "anton", "anton", "grotesk", "inter"],
};
const bandFonts: TFontId[] = ["anton", "anton", "anton", "grotesk", "serif", "inter", "mono"];
const echo: IWay = { compose: composeEcho, recipes: RECIPE_IDS, fonts: bandFonts };
const loud: IWay = { compose: composeLoud, recipes: RECIPE_IDS, fonts: bandFonts };
const quiet: IWay = { compose: composeQuiet, recipes: RECIPE_IDS, fonts: bandFonts };
const rows: IWay = { compose: composeRows, recipes: LIGHT_RECIPE_IDS, fonts: ["anton"] };
const ribbons: IWay = {
	compose: composeRibbons,
	recipes: LIGHT_RECIPE_IDS,
	fonts: ["anton", "anton", "grotesk", "serif"],
};
const rings: IWay = {
	compose: composeRings,
	recipes: LIGHT_RECIPE_IDS,
	fonts: ["anton", "anton", "grotesk", "serif"],
};

/** The ways a word is put in its picture, by its look: one after another, each word in an order of its own. */
const WAYS: Record<TNameLook, IWay[]> = {
	filled: [filled],
	clear: [echo, loud, echo, quiet, loud],
	repeated: [rings, rows, ribbons, rings, rows],
};

const LOOKS_IN_TURN: TNameLook[] = ["filled", "clear", "filled", "clear", "repeated"];

/** Every font there is, for a word with a letter the one thrown for it doesn't have. */
const FALLBACK_FONTS: TFontId[] = ["anton", "inter"];

/** Words this long are set in the narrow font, or they'd come out small. */
const LONG_WORD = 9;

const throwsOf = (key: string) => seededRandom(seedOfText(`name:${key}`) ?? 1);

/** A list in an order of a word's own, so going through it gives everything before anything twice. */
const dealt = <T>(from: readonly T[], key: string): T[] => {
	const random = throwsOf(key);
	const left = [...from];
	return Array.from(from, () => left.splice(Math.floor(random() * left.length), 1)[0]);
};

const inTurn = <T>(from: readonly T[], key: string, turn: number): T =>
	dealt(from, key)[turn % from.length];

/** The look a word's picture has unless another is picked: `turn` 0 is its own, 1 its second. */
export const lookOf = (word: string, turn: number): TNameLook =>
	inTurn(LOOKS_IN_TURN, `${keyOfWord(word)}/look`, turn);

export interface INameAsked {
	word: string;
	/** Which of the word's pictures: 0 is its own. */
	turn: number;
	look: TNameLook;
	width: number;
	height: number;
}

const wayOf = ({ word, turn, look }: INameAsked): IWay =>
	inTurn(WAYS[look], `${keyOfWord(word)}/${look}`, turn);

/** The fonts to set a word in, the first that has all its letters. */
export const fontsFor = (asked: INameAsked): TFontId[] => {
	const { word, turn, look } = asked;
	const isLong = word.split(" ").some((part) => [...part].length >= LONG_WORD);
	const thrown = inTurn(wayOf(asked).fonts, `${keyOfWord(word)}/${look}/font`, turn);
	return [...new Set<TFontId>([isLong ? "anton" : thrown, ...FALLBACK_FONTS])];
};

/**
 * A word's picture: the same for the same word, turn and look, everywhere and for good. Its colors
 * are the turn's whatever the look, so another look at the same picture is still that picture.
 * `letters` is what of the word can be drawn, in capitals, with the font that has it; without, the
 * picture is the pattern alone.
 */
export const planOf = (
	asked: INameAsked,
	letters: { drawn: string; font: INameFont } | null,
): INamePlan => {
	const { word, turn, look, width, height } = asked;
	const key = keyOfWord(word);
	const way = letters ? wayOf(asked) : filled;
	const { quiet: quietTones, loud: loudTones } = tonesOf(
		inTurn(NAME_PALETTES, `${key}/colors`, turn),
	);
	const composing = {
		width,
		height,
		tones: { quiet: quietTones, loud: loudTones },
		recipe: inTurn(way.recipes, `${key}/${look}/pattern`, turn),
		seed: 1 + Math.floor(throwsOf(`${key}/${turn}/seed`)() * 9999),
		throwsFor: (part: string) => throwsOf(`${key}/${turn}/${look}/${part}`),
	};
	const composed = letters
		? way.compose({ ...composing, word: letters.drawn, font: letters.font })
		: composeAlone(composing);
	return {
		name: capitalsOf(word),
		width,
		height,
		ground: quietTones[0],
		duration: NAME_LOOP,
		clearest: [],
		...composed,
	};
};
