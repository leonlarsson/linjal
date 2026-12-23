import { useEffect, useState } from "react";

/** An on-screen keyboard takes more of the window than any browser's own bars do. */
const KEYBOARD_SHARE = 0.78;

export interface IVisibleArea {
	/** What's to be seen of the window, in px: less than all of it while a keyboard is up. */
	height: number;
	/** How far down the window that is. */
	top: number;
	hasKeyboard: boolean;
}

const areaNow = (): IVisibleArea | null => {
	const view = window.visualViewport;
	// Zoomed in on by hand, it's a part of the page rather than less room for it.
	if (!view || view.scale > 1.01) {
		return null;
	}
	return {
		height: view.height,
		top: view.offsetTop,
		hasKeyboard: view.height < window.innerHeight * KEYBOARD_SHARE,
	};
};

/**
 * The part of the window an on-screen keyboard leaves, which a page's own height doesn't know of
 * on a phone; null where the page has all of it.
 */
export const useVisibleArea = (): IVisibleArea | null => {
	const [area, setArea] = useState<IVisibleArea | null>(null);
	useEffect(() => {
		const view = window.visualViewport;
		const follow = () => {
			const next = areaNow();
			setArea(next?.hasKeyboard ? next : null);
		};
		view?.addEventListener("resize", follow);
		view?.addEventListener("scroll", follow);
		follow();
		return () => {
			view?.removeEventListener("resize", follow);
			view?.removeEventListener("scroll", follow);
		};
	}, []);
	return area;
};
