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
}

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
}: ISeedFieldProps) => {
	const [word, setWord] = useState("");
	const shown = word !== "" && isTextOfSeed(word, value, most) ? word.trim() : String(value);
	return (
		<TextField
			label={label}
			hint={hint}
			value={shown}
			parse={(text) => (seedOfText(text, most) === null ? null : text.trim())}
			onChange={(text) => {
				const seed = seedOfText(text, most);
				if (seed !== null) {
					setWord(text);
					onChange(seed);
				}
			}}
		/>
	);
};
