import antonUrl from "@fontsource/anton/files/anton-latin-400-normal.woff?url";
import serifUrl from "@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff?url";
import interUrl from "@fontsource/inter/files/inter-latin-700-normal.woff?url";
import monoUrl from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff?url";
import groteskUrl from "@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff?url";
import { type Font } from "opentype.js";

import { FONT_IDS, type TFontId } from "#/doc/schema/shape";
import { keepOnHotReload } from "#/lib/hot";

/**
 * Text: a shape that remembers its words (`shape.text`).
 * So they can be retyped, set in another font or resized for as long as it stays text.
 */

export interface IFontChoice {
	id: TFontId;
	label: string;
}

const BUILT_IN: Record<TFontId, { label: string; url: string }> = {
	inter: { label: "Inter Bold", url: interUrl },
	grotesk: { label: "Space Grotesk Bold", url: groteskUrl },
	serif: { label: "DM Serif Display", url: serifUrl },
	anton: { label: "Anton", url: antonUrl },
	mono: { label: "JetBrains Mono Bold", url: monoUrl },
};

const fonts = keepOnHotReload("fonts", () => ({
	loading: new Map<TFontId, Promise<Font>>(),
	/** The fonts read so far, to set text without waiting. */
	ready: new Map<TFontId, Font>(),
}));

export const fontChoices = (): IFontChoice[] =>
	FONT_IDS.map((id) => ({ id, label: BUILT_IN[id].label }));

export const DEFAULT_FONT_ID: TFontId = FONT_IDS[0];

/** A font already read, or null while it's still on its way (`loadFont` fetches it). */
export const fontNow = (id: TFontId): Font | null => fonts.ready.get(id) ?? null;

/** Reads a font: its file is fetched once, and the font reader with the first one. */
export const loadFont = (id: TFontId): Promise<Font> => {
	const known = fonts.loading.get(id);

	if (known) {
		return known;
	}

	const loading = fetch(BUILT_IN[id].url)
		.then((response) => response.arrayBuffer())
		.then(async (data) => (await import("opentype.js")).parse(data))
		.then((font) => {
			fonts.ready.set(id, font);

			return font;
		});
	fonts.loading.set(id, loading);
	loading.catch(() => fonts.loading.delete(id));

	return loading;
};
