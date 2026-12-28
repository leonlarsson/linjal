import { isColor, parseColor, toHex } from "#/lib/color";

/**
 * A typed colour as the app stores it ("#rrggbb", or "#rrggbbaa" when see-through), or null
 * when it isn't one. Takes "#rgb", "#rrggbb" and "#rrggbbaa", with or without the "#".
 */
export const readHex = (text: string) => {
	const trimmed = text.trim();
	const withHash = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;

	return isColor(withHash) ? toHex(parseColor(withHash)) : null;
};

/** Whether two colour strings are the same colour, however each is written. */
export const isSameColor = (a: string, b: string) => toHex(parseColor(a)) === toHex(parseColor(b));
