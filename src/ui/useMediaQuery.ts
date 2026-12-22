import { useSyncExternalStore } from "react";

/** Whether a CSS media query matches, following it as the window changes. */
export const useMediaQuery = (query: string) =>
	useSyncExternalStore(
		(onChange) => {
			const media = window.matchMedia(query);
			media.addEventListener("change", onChange);
			return () => media.removeEventListener("change", onChange);
		},
		() => window.matchMedia(query).matches,
		() => false,
	);

/**
 * The layout for phones and small tablets: the canvas takes the window, and the layers, the
 * inspector and the timeline share a sheet at the bottom. Keep in sync with the
 * `max-width: 900px` rules in the stylesheets.
 */
export const useNarrowLayout = () => useMediaQuery("(max-width: 900px)");

/** The smallest phones, where a bar that fits on other phones has to say one thing less. */
export const useTinyLayout = () => useMediaQuery("(max-width: 374px)");
