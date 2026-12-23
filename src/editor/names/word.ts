/** The most letters a picture is made of: more than any name, and still large enough to read. */
export const MOST_NAME_LENGTH = 40;

/** Nothing to see: spaces, and the signs that only say how what's beside them is joined or drawn. */
const UNSEEN = /^[\p{Cf}\p{Variation_Selector}\s]*$/u;

/** What's typed as the word it is: its accents in one form, and no spaces to spare. */
export const wordOf = (typed: string): string => {
	const word = [
		...typed
			.normalize("NFC")
			.replace(/\s+/g, " ")
			.replace(/[\p{Cc}\p{Cs}]/gu, "")
			.trim(),
	]
		.slice(0, MOST_NAME_LENGTH)
		.join("")
		.trim();
	return UNSEEN.test(word) ? "" : word;
};

/** What a word's picture goes by: small and capital letters are one word, accents are another. */
export const keyOfWord = (word: string): string => wordOf(word).toLowerCase().normalize("NFC");

/** A word as it's drawn. Greek capitals go without the accents its small letters have. */
export const capitalsOf = (word: string): string =>
	wordOf(word)
		.toUpperCase()
		.normalize("NFD")
		.replace(/(\p{Script=Greek})\u0301/gu, "$1")
		.normalize("NFC");
