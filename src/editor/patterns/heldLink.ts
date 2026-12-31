/** Anything as the end of a link: its JSON in the letters a link can hold. */
export const heldToLink = (held: object) => {
	const bytes = new TextEncoder().encode(JSON.stringify(held));
	const text = btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));

	return text.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/** What the end of a link holds, colors as the app stores them; null when it can't be read. */
export const heldOfLink = (link: string): unknown => {
	try {
		const text = link.replace(/^#/, "").replace(/-/g, "+").replace(/_/g, "/");
		const bytes = Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));

		return JSON.parse(new TextDecoder().decode(bytes));
	} catch {
		return null;
	}
};
