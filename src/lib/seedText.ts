/**
 * A seed from what's typed, as a world's seed is in a game: a whole number is that number, and
 * any other text is a number made from it (FNV-1a), the same every time, so a word can be told
 * to someone and gives them the same throw. Case and spaces inside count; spaces around don't.
 * Empty text is no seed. For any seed that's thrown (a pattern's, and later others), each with
 * the most its schema allows.
 */
export const seedOfText = (text: string, most = MOST_SEED): number | null => {
	const typed = text.trim();

	if (typed === "") {
		return null;
	}

	if (/^\d{1,16}$/.test(typed) && Number(typed) <= most) {
		return Number(typed);
	}

	let hash = 0x811c9dc5;

	for (const byte of new TextEncoder().encode(typed)) {
		hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
	}

	return hash % (most + 1);
};

/** The largest seed made from text unless a smaller one is asked for: any whole number up to it stays exact in the sums seeds go through. */
export const MOST_SEED = 2 ** 31 - 1;

/** Whether `text` is what gives `seed`: a word kept on show only while it's still the seed in use. */
export const isTextOfSeed = (text: string, seed: number, most = MOST_SEED) =>
	seedOfText(text, most) === seed;
