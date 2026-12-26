import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useLayoutEffect } from "react";

import { newDoc } from "#/doc/makers";
import { hasOpenDoc } from "#/editor/docInHand";
import { linkInAddress, setLinkAddressLeaver } from "#/editor/linkArrival";
import { startDoc } from "#/editor/persistence";
import { offerPixels, usePixelOptions } from "#/editor/pixels/options";
import { enterPixels, isAllPixels } from "#/editor/pixels/pictures";
import { type IEditorState, useEditor } from "#/editor/store";

/** What there is to draw on when nothing was open: 320 × 180 pixels, four px each. */
const PIXELS_ARTBOARD = { width: 1280, height: 720 };

const HOME = "/";
const EDITOR = "/editor";
/** Shows the pixel tools in this browser from now on, and goes to them: they're linked from nowhere yet. */
const PIXELS = "/pixels";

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
		} else if (path === PIXELS) {
			offerPixels();
			if (hasOpenDoc()) {
				setHome(false);
				enterPixels();
				void navigate({ to: EDITOR, replace: true });
			} else {
				void startDoc(newDoc({ name: "Untitled", ...PIXELS_ARTBOARD }), {
					isFresh: true,
					then: () => enterPixels(),
				}).then(() => navigate({ to: EDITOR, replace: true }));
			}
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
				void navigate({
					to,
					replace: linkInAddress() !== null || window.location.pathname === PIXELS,
				});
			}
		});
	}, [isReady, navigate]);

	// A document that's only pixel pictures opens to be drawn on, not on the vector tools.
	useEffect(() => {
		if (!isReady) {
			return;
		}
		let opened = "";
		const follow = ({ doc, isHome: showsHome, viewing }: IEditorState) => {
			if (showsHome || viewing || doc.id === opened) {
				return;
			}
			opened = doc.id;
			if (usePixelOptions.getState().isOffered && isAllPixels(doc)) {
				enterPixels();
			}
		};
		follow(useEditor.getState());
		return useEditor.subscribe(follow);
	}, [isReady]);

	return isHome || path === HOME;
};
