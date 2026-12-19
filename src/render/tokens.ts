/** The design tokens the canvas draws its own chrome with, read from the page once. */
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

export const canvasTokens = (): ICanvasTokens => {
	if (known) {
		return known;
	}
	const style = getComputedStyle(document.documentElement);
	const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
	known = {
		bg: read("--bg", "#161617"),
		accent: read("--accent", "#2f7fe0"),
		amber: read("--amber", "#ffb224"),
		hot: read("--hot", "#ff4d3d"),
		text: read("--text", "#e6e6e6"),
		muted: read("--text-muted", "#9b9b9f"),
		surface: read("--surface", "#212123"),
		guide: read("--guide", "#2fd3e0"),
	};
	return known;
};
