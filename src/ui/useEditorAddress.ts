import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useLayoutEffect } from "react";

import { hasOpenDoc } from "#/editor/docInHand";
import { linkInAddress, setLinkAddressLeaver } from "#/editor/linkArrival";
import { useEditor } from "#/editor/store";

const HOME = "/";
const EDITOR = "/editor";

/**
 * Keeps the address and the store's `isHome` saying the same: the start page is at `/` and the open
 * document at `/editor`. The address is followed when it changes by itself (Back, a link), and is
 * changed when the editor opens or closes a document. A document is still open behind the start
 * page, so Continue and Forward find it as it was left. A link's own address (a template's, a shared
 * document's) is left alone while it's looked at. Returns whether the start page is what shows.
 */
export const useEditorAddress = (isReady: boolean) => {
	const path = useLocation({ select: ({ pathname }) => pathname.replace(/(.)\/$/, "$1") });
	const isHome = useEditor((s) => s.isHome);
	const navigate = useNavigate();

	useEffect(() => {
		setLinkAddressLeaver((to) => void navigate({ to, replace: true }));
	}, [navigate]);

	// The address changed: the store follows, before anything of the other screen is painted.
	useLayoutEffect(() => {
		if (!isReady) {
			return;
		}
		const { isHome: showsHome, setHome, setPlaying, setDialog } = useEditor.getState();
		if (path === HOME && !showsHome) {
			// What the editor was in the middle of doesn't come along.
			setPlaying(false);
			setDialog(null);
			setHome(true);
		} else if (path === EDITOR && showsHome) {
			if (hasOpenDoc()) {
				setHome(false);
			} else {
				void navigate({ to: HOME, replace: true });
			}
		}
	}, [path, isReady, navigate]);

	// The editor opened or closed something: the address follows.
	useEffect(() => {
		if (!isReady) {
			return;
		}
		return useEditor.subscribe(({ isHome: showsHome }, before) => {
			const to = showsHome ? HOME : EDITOR;
			if (showsHome !== before.isHome && window.location.pathname !== to) {
				void navigate({ to, replace: linkInAddress() !== null });
			}
		});
	}, [isReady, navigate]);

	return isHome || path === HOME;
};
