import { create } from "zustand";

import { APP_NAME } from "#/lib/app";
import { keepOnHotReload } from "#/lib/hot";

/**
 * The browser beside the pixel tools: what can be put down or painted with, by its picture. How it was
 * left, and what's been marked as a favorite in it, is kept in this browser.
 */

export const BROWSER_WIDTHS = { min: 200, usual: 264, max: 520 };

const KEY = `${APP_NAME.toLowerCase()}:pixel-browser`;

/** The most kept of what was used lately. */
const MOST_RECENT = 12;

const BROWSER_TABS = ["brushes", "textures", "palettes", "blocks"] as const;
export type TBrowserTab = (typeof BROWSER_TABS)[number];

interface IKept {
	isOpen: boolean;
	width: number;
	tab: TBrowserTab;
	/** Blocks marked, by the name of their version ("oak/autumn"). */
	favorites: string[];
	/** Blocks placed lately, the last first. */
	recent: string[];
}

interface IPixelBrowser extends IKept {
	set: (changes: Partial<IKept>) => void;
}

const isTexts = (value: unknown): value is string[] =>
	Array.isArray(value) && value.every((one) => typeof one === "string");

const readKept = (): Partial<IKept> => {
	try {
		const { isOpen, width, tab, favorites, recent } = JSON.parse(
			(typeof window !== "undefined" && window.localStorage.getItem(KEY)) || "{}",
		);
		return {
			...(typeof isOpen === "boolean" && { isOpen }),
			...(typeof width === "number" && {
				width: Math.min(Math.max(width, BROWSER_WIDTHS.min), BROWSER_WIDTHS.max),
			}),
			...(BROWSER_TABS.includes(tab) && { tab }),
			...(isTexts(favorites) && { favorites }),
			...(isTexts(recent) && { recent }),
		};
	} catch {
		return {};
	}
};

/** Whether the window is too narrow for the browser to stay beside the canvas. */
const isNarrow = () =>
	typeof window !== "undefined" && window.matchMedia("(max-width: 900px)").matches;

export const usePixelBrowser = keepOnHotReload("pixel-browser", () =>
	create<IPixelBrowser>()((set, get) => ({
		isOpen: true,
		width: BROWSER_WIDTHS.usual,
		tab: "brushes",
		favorites: [],
		recent: [],
		...readKept(),
		...(isNarrow() && { isOpen: false }),
		set: (changes) => {
			set(changes);
			const { set: _, ...kept } = get();
			try {
				window.localStorage.setItem(KEY, JSON.stringify(kept));
			} catch {
				// No storage: it's as it was left for this visit.
			}
		},
	})),
);

export const noteUsed = (name: string) => {
	const { recent, set } = usePixelBrowser.getState();
	// What's there already keeps its place, so the row doesn't move under the pointer.
	if (!recent.includes(name)) {
		set({ recent: [name, ...recent].slice(0, MOST_RECENT) });
	}
};

export const toggleFavorite = (name: string) => {
	const { favorites, set } = usePixelBrowser.getState();
	set({
		favorites: favorites.includes(name)
			? favorites.filter((one) => one !== name)
			: [...favorites, name],
	});
};

/** In a narrow window, puts the browser away once something in it is picked, so the canvas shows. */
export const closeBrowserIfNarrow = () => {
	if (isNarrow()) {
		usePixelBrowser.getState().set({ isOpen: false });
	}
};
