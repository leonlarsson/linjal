import { type INameAsked, NAME_LOOKS, type TNameLook } from "./plan";
import { wordOf } from "./word";

/**
 * What a link to a word's picture says: the word, which of its pictures (0 its own, 1 its second)
 * and the look picked for it (null: the one that picture has by itself).
 */
export type TNameLink = Pick<INameAsked, "word" | "turn"> & { look: TNameLook | null };

/** The pictures of a word are gone through one at a time: no more than anyone gets to. */
const MOST_TURNS = 9999;

/**
 * A word's picture as the end of an address, after the `#`, where a browser keeps it to itself:
 * `anna`, its second picture as `anna/2`, with a look picked as `anna/clear` or `anna/2/clear`.
 * These links are public, so how they're read doesn't change.
 */
export const nameToLink = ({ word, turn, look }: TNameLink): string =>
	[
		encodeURIComponent(wordOf(word)),
		...(turn > 0 ? [String(turn + 1)] : []),
		...(look ? [look] : []),
	].join("/");

const decoded = (text: string) => {
	try {
		return decodeURIComponent(text);
	} catch {
		// Typed by hand, with a % of its own.
		return text;
	}
};

/** The picture an address's end is a link to, or null when it names no word. */
export const nameFromLink = (hash: string): TNameLink | null => {
	const [written, ...rest] = hash.replace(/^#/, "").split("/");
	const word = wordOf(decoded(written.replace(/\+/g, " ")));
	if (!word) {
		return null;
	}
	const place = rest.map(Number).find((number) => Number.isInteger(number) && number > 1);
	return {
		word,
		turn: Math.min((place ?? 1) - 1, MOST_TURNS),
		look: NAME_LOOKS.find((look) => rest.includes(look)) ?? null,
	};
};
