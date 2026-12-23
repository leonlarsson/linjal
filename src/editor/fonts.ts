import antonLatinUrl from "@fontsource/anton/files/anton-latin-400-normal.woff?url";
import antonLatinExtUrl from "@fontsource/anton/files/anton-latin-ext-400-normal.woff?url";
import antonVietnameseUrl from "@fontsource/anton/files/anton-vietnamese-400-normal.woff?url";
import serifLatinUrl from "@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff?url";
import serifLatinExtUrl from "@fontsource/dm-serif-display/files/dm-serif-display-latin-ext-400-normal.woff?url";
import interCyrillicUrl from "@fontsource/inter/files/inter-cyrillic-700-normal.woff?url";
import interCyrillicExtUrl from "@fontsource/inter/files/inter-cyrillic-ext-700-normal.woff?url";
import interGreekUrl from "@fontsource/inter/files/inter-greek-700-normal.woff?url";
import interGreekExtUrl from "@fontsource/inter/files/inter-greek-ext-700-normal.woff?url";
import interLatinUrl from "@fontsource/inter/files/inter-latin-700-normal.woff?url";
import interLatinExtUrl from "@fontsource/inter/files/inter-latin-ext-700-normal.woff?url";
import interVietnameseUrl from "@fontsource/inter/files/inter-vietnamese-700-normal.woff?url";
import monoCyrillicUrl from "@fontsource/jetbrains-mono/files/jetbrains-mono-cyrillic-700-normal.woff?url";
import monoCyrillicExtUrl from "@fontsource/jetbrains-mono/files/jetbrains-mono-cyrillic-ext-700-normal.woff?url";
import monoGreekUrl from "@fontsource/jetbrains-mono/files/jetbrains-mono-greek-700-normal.woff?url";
import monoLatinUrl from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff?url";
import monoLatinExtUrl from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-ext-700-normal.woff?url";
import monoVietnameseUrl from "@fontsource/jetbrains-mono/files/jetbrains-mono-vietnamese-700-normal.woff?url";
import groteskLatinUrl from "@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff?url";
import groteskLatinExtUrl from "@fontsource/space-grotesk/files/space-grotesk-latin-ext-700-normal.woff?url";
import groteskVietnameseUrl from "@fontsource/space-grotesk/files/space-grotesk-vietnamese-700-normal.woff?url";
import type { Font, Glyph } from "opentype.js";

import { withoutOverlaps } from "#/doc/cleanOutline";
import { FONT_IDS, type TFontId } from "#/doc/schema";
import type { ISubpath } from "#/doc/svgPath";
import { keepOnHotReload } from "#/lib/hot";
import type { TVec } from "#/lib/math";

/** What text is set with: a font, from as many of its files as the text needs. */
export interface ITextFont {
	unitsPerEm: number;
	ascender: number;
	descender: number;
	stringToGlyphs: (text: string) => Glyph[];
	getKerningValue: (left: Glyph, right: Glyph) => number;
}

export interface IFontChoice {
	id: TFontId;
	label: string;
}

type TScript = "latinExt" | "vietnamese" | "cyrillic" | "cyrillicExt" | "greek" | "greekExt";

/**
 * The letters each further file of a font holds, as the fonts are packaged; every font's first
 * file has plain Latin (English and most of western Europe's letters). Asked in this order.
 */
const SCRIPTS: Record<TScript, [from: number, to: number][]> = {
	latinExt: [
		[0x100, 0x2ba],
		[0x1d00, 0x1dbf],
		[0x1e00, 0x1e9f],
		[0x1ef2, 0x1eff],
		[0x20a0, 0x20c0],
		[0x2c60, 0x2c7f],
		[0xa720, 0xa7ff],
	],
	vietnamese: [
		[0x300, 0x303],
		[0x323, 0x323],
		[0x1ea0, 0x1ef9],
	],
	cyrillic: [
		[0x400, 0x45f],
		[0x490, 0x491],
		[0x4b0, 0x4b1],
		[0x2116, 0x2116],
	],
	cyrillicExt: [
		[0x460, 0x52f],
		[0x1c80, 0x1c8a],
		[0x2de0, 0x2dff],
		[0xa640, 0xa69f],
	],
	greek: [[0x370, 0x3ff]],
	greekExt: [[0x1f00, 0x1fff]],
};

/** The fonts that come with the app, each file fetched when text that needs it is first set. */
const BUILT_IN: Record<
	TFontId,
	{ label: string; url: string; further: Partial<Record<TScript, string>> }
> = {
	inter: {
		label: "Inter Bold",
		url: interLatinUrl,
		further: {
			latinExt: interLatinExtUrl,
			vietnamese: interVietnameseUrl,
			cyrillic: interCyrillicUrl,
			cyrillicExt: interCyrillicExtUrl,
			greek: interGreekUrl,
			greekExt: interGreekExtUrl,
		},
	},
	grotesk: {
		label: "Space Grotesk Bold",
		url: groteskLatinUrl,
		further: { latinExt: groteskLatinExtUrl, vietnamese: groteskVietnameseUrl },
	},
	serif: {
		label: "DM Serif Display",
		url: serifLatinUrl,
		further: { latinExt: serifLatinExtUrl },
	},
	anton: {
		label: "Anton",
		url: antonLatinUrl,
		further: { latinExt: antonLatinExtUrl, vietnamese: antonVietnameseUrl },
	},
	mono: {
		label: "JetBrains Mono Bold",
		url: monoLatinUrl,
		further: {
			latinExt: monoLatinExtUrl,
			vietnamese: monoVietnameseUrl,
			cyrillic: monoCyrillicUrl,
			cyrillicExt: monoCyrillicExtUrl,
			greek: monoGreekUrl,
		},
	},
};

const files = keepOnHotReload("fontFiles", () => ({
	loading: new Map<string, Promise<Font>>(),
	/** The files read so far, to set text without waiting. */
	ready: new Map<string, Font>(),
	/** The files of one font read as one, by their addresses. */
	joined: new Map<string, ITextFont>(),
}));

export const fontChoices = (): IFontChoice[] =>
	FONT_IDS.map((id) => ({ id, label: BUILT_IN[id].label }));

export const DEFAULT_FONT_ID: TFontId = FONT_IDS[0];

/** The files a text in a font needs: the font's first, and those with its letters beyond plain Latin. */
export const fontFilesFor = (id: TFontId, text: string): string[] => {
	const { url, further } = BUILT_IN[id];
	const scripts = new Set<TScript>();
	for (const character of text) {
		const code = character.codePointAt(0) ?? 0;
		const script = (Object.keys(SCRIPTS) as TScript[]).find(
			(one) => further[one] && SCRIPTS[one].some(([from, to]) => code >= from && code <= to),
		);
		if (script) {
			scripts.add(script);
		}
	}
	const more = (Object.keys(SCRIPTS) as TScript[]).flatMap((script) =>
		scripts.has(script) ? [further[script] as string] : [],
	);
	return [url, ...more];
};

/** A glyph's outline as subpaths, its curves all cubic. */
const subpathsOf = (glyph: Glyph): ISubpath[] => {
	const subpaths: ISubpath[] = [];
	let at: TVec = [0, 0];
	for (const command of glyph.path.commands) {
		if (command.type === "Z") {
			continue;
		}
		const to: TVec = [command.x, command.y];
		const last = subpaths[subpaths.length - 1];
		if (command.type === "M" || !last) {
			subpaths.push({ start: to, pieces: [], isClosed: true });
		} else if (command.type === "C") {
			const [c1, c2]: TVec[] = [
				[command.x1, command.y1],
				[command.x2, command.y2],
			];
			last.pieces.push({ to, c1, c2 });
		} else if (command.type === "Q") {
			// The cubic that draws the same as the quadratic one.
			const toward = ([x, y]: TVec): TVec => [
				x + (2 * (command.x1 - x)) / 3,
				y + (2 * (command.y1 - y)) / 3,
			];
			last.pieces.push({ to, c1: toward(at), c2: toward(to) });
		} else {
			last.pieces.push({ to, c1: null, c2: null });
		}
		at = to;
	}
	return subpaths;
};

const cleaned = new WeakSet<Glyph>();

/**
 * A glyph drawn of outlines that don't lie over each other. Some letters come with an accent laid
 * across them, which draws right but gives a shape no surface where the two meet.
 */
const withCleanOutline = (glyph: Glyph): Glyph => {
	if (cleaned.has(glyph)) {
		return glyph;
	}
	cleaned.add(glyph);
	const outlines = withoutOverlaps(subpathsOf(glyph));
	if (outlines) {
		glyph.path.commands = outlines.flatMap(({ start, pieces }) => [
			{ type: "M" as const, x: start[0], y: start[1] },
			...pieces.map(({ to: [x, y], c1, c2 }) =>
				c1 && c2
					? { type: "C" as const, x1: c1[0], y1: c1[1], x2: c2[0], y2: c2[1], x, y }
					: { type: "L" as const, x, y },
			),
			{ type: "Z" as const },
		]);
	}
	return glyph;
};

/** A font's files as one font: each letter from the first that has it. */
export const joinFonts = (parts: Font[]): ITextFont => {
	const [first] = parts;
	const partOf = new WeakMap<Glyph, Font>();
	return {
		unitsPerEm: first.unitsPerEm,
		ascender: first.ascender,
		descender: first.descender,
		stringToGlyphs: (text) => {
			const runs: { part: Font; text: string }[] = [];
			for (const character of text) {
				const part = parts.find((one) => one.hasChar(character)) ?? first;
				const last = runs[runs.length - 1];
				if (last?.part === part) {
					last.text += character;
				} else {
					runs.push({ part, text: character });
				}
			}
			return runs.flatMap((run) => {
				const glyphs = run.part.stringToGlyphs(run.text).map(withCleanOutline);
				for (const glyph of glyphs) {
					partOf.set(glyph, run.part);
				}
				return glyphs;
			});
		},
		// A file knows nothing of the others' letters, so there's no kerning between two of them.
		getKerningValue: (left, right) => {
			const part = partOf.get(left);
			return part && part === partOf.get(right) ? part.getKerningValue(left, right) : 0;
		},
	};
};

const asOne = (urls: string[], parts: Font[]): ITextFont => {
	const key = urls.join(" ");
	const known = files.joined.get(key) ?? joinFonts(parts);
	files.joined.set(key, known);
	return known;
};

/**
 * A font with the letters of `text`, when they've been read already; null while any is still on
 * its way (`loadFont` fetches them).
 */
export const fontNow = (id: TFontId, text: string): ITextFont | null => {
	const urls = fontFilesFor(id, text);
	const parts = urls.flatMap((url) => files.ready.get(url) ?? []);
	return parts.length === urls.length ? asOne(urls, parts) : null;
};

/** Reads one file: it's fetched once, and the font reader with the first one. */
const loadFile = (url: string): Promise<Font> => {
	const known = files.loading.get(url);
	if (known) {
		return known;
	}
	const loading = fetch(url)
		.then((response) => response.arrayBuffer())
		.then(async (data) => (await import("opentype.js")).parse(data))
		.then((font) => {
			files.ready.set(url, font);
			return font;
		});
	files.loading.set(url, loading);
	// A failed load is tried again the next time it's asked for.
	loading.catch(() => files.loading.delete(url));
	return loading;
};

/** Reads a font with the letters of `text`. */
export const loadFont = async (id: TFontId, text: string): Promise<ITextFont> => {
	const urls = fontFilesFor(id, text);
	return asOne(urls, await Promise.all(urls.map(loadFile)));
};
