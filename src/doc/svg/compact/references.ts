/**
 * A display list written as the smallest SVG that draws the same: for a stylesheet.
 * `doc/svg/svg.ts` writes SVG to be opened, taken apart and drawn on in another app.
 * This one is only ever looked at.
 */

/** Pictures it can't write (a glow, a blend, a conic gradient, grain), which `doc/svg/svg.ts` can. */
export class NotCompactError extends Error {}

export class References {
	private readonly byText = new Map<string, string>();
	readonly written: string[] = [];

	add(textFor: (id: string) => string) {
		const text = textFor("");
		const known = this.byText.get(text);

		if (known) {
			return known;
		}

		const count = this.byText.size;
		const id = count < 26 ? String.fromCharCode(97 + count) : `a${count}`;
		this.byText.set(text, id);
		this.written.push(textFor(id));

		return id;
	}
}
