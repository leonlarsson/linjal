import { useState } from "react";

import { isTextOfSeed, MOST_SEED, seedOfText } from "#/lib/seedText";

import { TextField } from "./kit";

interface ISeedFieldProps {
	label?: string;
	hint: string;
	/** The seed in use. */
	value: number;
	onChange: (seed: number) => void;
	/** The most the seed's schema allows (`MOST_SEED` unless less). */
	most?: number;
	/** The word last typed, when more than one field shows the same seed (`useSeedWord()`). */
	word?: ISeedWord;
}

/** The word last typed for a seed, shared by the fields that show it. */
export interface ISeedWord {
	text: string;
	set: (text: string) => void;
}

/** A word kept for the fields that show one seed, so each shows what was typed in either. */
export const useSeedWord = (): ISeedWord => {
	const [text, set] = useState("");
	return { text, set };
};

/**
 * A seed to type, as a world's seed is in a game: a word or a whole number (`seedOfText()`), so
 * a throw someone liked can be told and typed again. The word typed stays on show while it's
 * still the seed in use; once anything else changes the seed (Shuffle steps it), the number
 * shows. For any seed that's thrown: a pattern's now, the others later.
 */
export const SeedField = ({
	label = "Seed",
	hint,
	value,
	onChange,
	most = MOST_SEED,
	word,
}: ISeedFieldProps) => {
	const own = useSeedWord();
	const typed = word ?? own;
	const shown =
		typed.text !== "" && isTextOfSeed(typed.text, value, most) ? typed.text.trim() : String(value);
	return (
		<TextField
			label={label}
			hint={hint}
			value={shown}
			parse={(text) => (seedOfText(text, most) === null ? null : text.trim())}
			onChange={(text) => {
				const seed = seedOfText(text, most);
				if (seed !== null) {
					typed.set(text);
					onChange(seed);
				}
			}}
		/>
	);
};
