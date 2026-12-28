import { APP_NAME } from "./app";
import { PATTERN_IN_HAND_KEY, TAB_STEPS_KEY } from "./patternArrival";

/** A ready-made picture's files on each sheet it can hang on, as a `srcset`. */
export interface IPrintFiles {
	upright: string;
	wide: string;
}

/** How wide and how tall a print someone has stretched hangs, by how tall it does by itself. */
export interface IStretch {
	wide: number;
	tall: number;
}

/**
 * How the patterns' start page looked, kept so it looks the same in its first paint the next time
 * it's loaded: the pattern on its wall, the colors all of the page is in, and the sets of colors.
 * The server sends it with a print of its own choosing. Someone with a pattern in hand sees that
 * one, which only the browser knows and which takes a while to draw, and someone without sees the
 * same print for as long as their visit lasts. A script in the page puts what's kept in its place
 * before any of it is painted.
 */
export interface IKeptLook {
	/** A ready-made picture's files, or null for one that was drawn here. */
	sheets: IPrintFiles | null;
	/** The address of a small copy of one that was drawn here, or "". */
	copy: string;
	/** The page's colors, by the names its styles have for them. */
	paint: Record<string, string>;
	/** Null for one that hangs as any does. */
	stretch: IStretch | null;
	/** Whether it's a grid, which has no sets of colors to press. */
	isGrid: boolean;
	sets: IKeptSets;
}

/** The strip of sets: each one's two colors, and which is in use, -1 for none. */
export interface IKeptSets {
	strip: [loud: string, far: string][];
	inUse: number;
}

interface ILookOfPattern {
	/** The pattern it's of, as its link: another's is never shown. */
	of: string;
	look: IKeptLook;
	/** The strip in a new tab, which knows none of the steps to the pattern and so not its own colors. */
	setsInNewTab: IKeptSets;
}

interface ILookOfVisit {
	/** Which print it is. */
	print: string;
	look: IKeptLook;
}

/** Under the app's name, as everything it keeps is, so Delete everything finds it. */
const OF_PATTERN_KEY = `${APP_NAME.toLowerCase()}:patternLook`;
/** In the tab: a visit is as long as that's open. */
const OF_VISIT_KEY = `${APP_NAME.toLowerCase()}:printLook`;

/**
 * The last thing in the wall's own section, so all it changes is there. This tab's steps come
 * before what the browser had last, as when the page itself looks.
 */
export const KEPT_LOOK_SCRIPT = `(() => {
	try {
		const page = document.documentElement;
		const keptLook = () => {
			if (page.dataset.hasPattern === undefined) {
				return JSON.parse(sessionStorage.getItem("${OF_VISIT_KEY}")).look;
			}
			const kept = JSON.parse(localStorage.getItem("${OF_PATTERN_KEY}"));
			const steps = sessionStorage.getItem("${TAB_STEPS_KEY}");
			if (steps) {
				return steps.startsWith('{"picture":"' + kept.of + '"') ? kept.look : null;
			}
			return localStorage.getItem("${PATTERN_IN_HAND_KEY}") === kept.of
				? { ...kept.look, sets: kept.setsInNewTab }
				: null;
		};
		const { sheets, copy, paint, stretch, isGrid, sets } = keptLook();
		const room = document.currentScript.parentElement;
		const image = room.querySelector("img");
		const wide = image.previousElementSibling;
		image.removeAttribute("srcset");
		wide.removeAttribute("srcset");
		image.hidden = !sheets && !copy;
		if (sheets) {
			wide.srcset = sheets.wide;
			image.srcset = sheets.upright;
		} else if (copy) {
			image.src = copy;
		}
		const print = room.querySelector("a");
		print.toggleAttribute("data-is-grid", isGrid);
		if (stretch) {
			print.parentElement.style.cssText = "--wide:" + stretch.wide + ";--tall:" + stretch.tall;
		}
		for (const [name, color] of Object.entries(paint)) {
			room.parentElement.style.setProperty(name, color);
		}
		const strip = room.querySelector("fieldset");
		strip.hidden = isGrid;
		strip.querySelectorAll("button").forEach((button, place) => {
			const [loud, far] = sets.strip[place];
			const both = button.querySelector("[data-paint]");
			both.children[0].style.background = loud;
			both.children[1].style.background = far;
			button.setAttribute("aria-pressed", String(place === sets.inUse));
		});
		page.dataset.hasLook = "";
	} catch {}
})();`;

const read = (storage: () => Storage, key: string): unknown => {
	try {
		return JSON.parse(storage().getItem(key) ?? "null");
	} catch {
		return null;
	}
};

const write = (storage: () => Storage, key: string, kept: ILookOfPattern | ILookOfVisit) => {
	try {
		storage().setItem(key, JSON.stringify(kept));
	} catch {
		// No room for it: the page then shows nothing of the pattern until it's drawn, as without one.
	}
};

/** What's kept of a pattern, by its link, or null for nothing. */
export const readLookOfPattern = (link: string): IKeptLook | null => {
	const kept = read(() => localStorage, OF_PATTERN_KEY) as ILookOfPattern | null;

	return kept?.of === link ? kept.look : null;
};

export const keepLookOfPattern = (kept: ILookOfPattern) =>
	write(() => localStorage, OF_PATTERN_KEY, kept);

/** The print this visit is shown, by its id, or undefined for one that's just begun. */
export const readPrintOfVisit = (): string | undefined =>
	(read(() => sessionStorage, OF_VISIT_KEY) as ILookOfVisit | null)?.print;

export const keepLookOfVisit = (kept: ILookOfVisit) =>
	write(() => sessionStorage, OF_VISIT_KEY, kept);
