import { useLook } from "#/lib/look";

/** The design tokens the canvas draws its own chrome with, read from the page once for each look. */
export interface ICanvasTokens {
	bg: string;
	accent: string;
	amber: string;
	hot: string;
	text: string;
	muted: string;
	surface: string;
	guide: string;
}

let known: ICanvasTokens | null = null;

// Another look has other tokens.
useLook.subscribe(() => {
	known = null;
});

/** A color as hex: with the system's own colors in use, a token is the name of one of those. */
const hexOf = (color: string) => {
	const ctx = color.startsWith("#") ? null : document.createElement("canvas").getContext("2d");

	if (!ctx) {
		return color;
	}

	ctx.fillStyle = color;

	return ctx.fillStyle;
};

export const canvasTokens = (): ICanvasTokens => {
	if (known) {
		return known;
	}

	const style = getComputedStyle(document.documentElement);
	const read = (name: string, fallback: string) =>
		hexOf(style.getPropertyValue(name).trim() || fallback);
	known = {
		bg: read("--bg", "#161617"),
		accent: read("--accent", "#2476d6"),
		amber: read("--amber", "#ffb224"),
		hot: read("--hot", "#ff4d3d"),
		text: read("--text", "#e6e6e6"),
		muted: read("--text-muted", "#9b9b9f"),
		surface: read("--surface", "#212123"),
		guide: read("--guide", "#2fd3e0"),
	};

	return known;
};
