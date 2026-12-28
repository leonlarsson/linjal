import { editor, type IPreferences } from "../store/store";

import { PREFERENCES_KEY, read } from "./saving";

/**
 * Whether shortcuts that are one key alone work, for the patterns page.
 * It reads this one preference itself, since a visit that begins there never starts the editor.
 */
export const singleKeysWork = () => {
	try {
		const kept = JSON.parse(read(PREFERENCES_KEY) ?? "null") as Partial<IPreferences> | null;

		return kept?.usesSingleKeys !== false;
	} catch {
		return true;
	}
};

export const readPreferences = () => {
	try {
		const preferences = JSON.parse(read(PREFERENCES_KEY) ?? "null") as Partial<IPreferences> | null;

		if (preferences && typeof preferences === "object") {
			const known = editor().preferences;
			const kept: Partial<IPreferences> = {};

			for (const key of Object.keys(known) as (keyof IPreferences)[]) {
				if (typeof preferences[key] === typeof known[key]) {
					Object.assign(kept, { [key]: preferences[key] });
				}
			}

			editor().setPreferences(kept);
		}
	} catch {
		// Unreadable preferences: the defaults do.
	}
};
