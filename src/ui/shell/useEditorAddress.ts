import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useLayoutEffect } from "react";

import { hasOpenDoc } from "#/editor/keeping/docInHand";
import { linkInAddress, setLinkAddressLeaver } from "#/editor/keeping/linkArrival";
import { startPixels } from "#/editor/keeping/startingDocs";
import { enterPixels, isAllPixels, leavePixels } from "#/editor/pixels/pictures";
import { type IEditorState, useEditor } from "#/editor/store/store";

const HOME = "/";
const EDITOR = "/editor";
/** The same document with the pixel tools in hand. */
const PIXELS = "/editor/pixels";

const addressOf = ({ isHome, isInPixels }: Pick<IEditorState, "isHome" | "isInPixels">) =>
	isHome ? HOME : isInPixels ? PIXELS : EDITOR;

/**
 * Keeps the address and the store's `isHome` saying the same: the start page is at `/` and the open
 * document at `/editor`, or at `/editor/pixels` with the pixel tools in hand, so a reload keeps them.
 * The address is followed when it changes by itself (Back, a link), and is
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

		const { isHome: showsHome, isInPixels, setHome, setPlaying, setDialog } = useEditor.getState();

		if (path === HOME && !showsHome) {
			// What the editor was in the middle of doesn't come along.
			setPlaying(false);
			setDialog(null);
			setHome(true);
		} else if (path === PIXELS) {
			if (!hasOpenDoc()) {
				void startPixels();

				return;
			}

			// The tools first, or the address would follow the document to the vector ones.
			if (!isInPixels) {
				enterPixels();
			}

			if (showsHome) {
				setHome(false);
			}
		} else if (path === EDITOR) {
			if (!showsHome) {
				if (isInPixels) {
					leavePixels();
				}
			} else if (hasOpenDoc()) {
				setHome(false);
			} else {
				void navigate({ to: HOME, replace: true });
			}
		}
	}, [path, isReady, navigate]);

	// The editor opened or closed something, or the other tools were taken: the address follows.
	useEffect(() => {
		if (!isReady) {
			return;
		}

		return useEditor.subscribe((state, before) => {
			const [to, from] = [addressOf(state), addressOf(before)];

			if (to !== from && window.location.pathname !== to && !state.viewing) {
				void navigate({
					to,
					// Between the tools there's nothing to go back to: Back leaves the editor.
					replace: linkInAddress() !== null || (to !== HOME && from !== HOME),
				});
			}
		});
	}, [isReady, navigate]);

	// A document that's only pixel pictures opens to be drawn on, not on the vector tools.
	useEffect(() => {
		if (!isReady) {
			return;
		}

		// The one a reload finds open is worked on with the tools the address says.
		const { doc: found } = useEditor.getState();
		let opened = window.location.pathname === EDITOR ? found.id : "";
		const follow = ({ doc, isHome: showsHome, viewing }: IEditorState) => {
			if (showsHome || viewing || doc.id === opened) {
				return;
			}

			opened = doc.id;

			if (isAllPixels(doc)) {
				enterPixels();
			}
		};
		follow(useEditor.getState());

		return useEditor.subscribe(follow);
	}, [isReady]);

	return isHome || path === HOME;
};
