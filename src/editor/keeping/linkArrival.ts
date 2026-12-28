import { create } from "zustand";

import { type TDoc } from "#/doc/schema";
import { STARTERS } from "#/doc/starters";
import { keepOnHotReload } from "#/lib/hot";

import { fetchSharedDoc, ShareError } from "../sharing/shares";
import type { IViewing } from "../store/store";

import { editorAddress } from "./docInHand";

/**
 * Links the editor opens from its own address: a template's (`/template/<id>`) and a shared
 * document's (`/d/<id>`). The editor's route is around them and `/` alike, so the address stays
 * the link while it's looked at, and becomes the editor's own (`leaveLinkAddress()`) once it's edited,
 * closed, or couldn't be opened, without the editor starting over.
 */

type TEditorAddress = ReturnType<typeof editorAddress>;

interface ILinkAsked {
	from: IViewing["from"];
	id: string;
}

/** The link the page's address holds, if it holds one. */
export const linkInAddress = (): ILinkAsked | null => {
	const match = /^\/(template|d)\/([^/]+)\/?$/.exec(window.location.pathname);

	if (!match) {
		return null;
	}

	return {
		from: match[1] === "template" ? "template" : "shared",
		id: decodeURIComponent(match[2]),
	};
};

/** How opening a link from the address is going, for the screen shown meanwhile. */
export const useLinkArrival = keepOnHotReload("linkArrival", () =>
	create<{
		isFetching: boolean;
		/** Not there yet (it was shared moments ago): the seconds left before giving up. */
		secondsLeft: number | null;
		/** Why it can't be opened, in words. */
		failure: string | null;
	}>(() => ({ isFetching: false, secondsLeft: null, failure: null })),
);

/** How the address stops being the link: the router's own navigation, handed over by the editor. */
const address: { leave: (to: TEditorAddress) => void } = { leave: () => {} };

export const setLinkAddressLeaver = (leave: (to: TEditorAddress) => void) => {
	address.leave = leave;
};

/**
 * The editor's own address, now that what's open isn't the link (if it was): the open document's, or
 * the start page's with none.
 */
export const leaveLinkAddress = (to: TEditorAddress = editorAddress()) => {
	if (linkInAddress()) {
		address.leave(to);
	}
};

/** Waits for "Go to the editor" on the screen that says a link can't be opened. */
const goingOn: { resolve: (() => void) | null } = { resolve: null };

/** "Go to the editor", from the screen that says why a link can't be opened. */
export const goOnFromFailedLink = () => {
	useLinkArrival.setState({ failure: null });
	goingOn.resolve?.();
	goingOn.resolve = null;
};

/**
 * The document the address's link holds, to be looked at, or null when there's no link or it
 * can't be opened. A shared one is fetched (asked again while it may still be on its way); one
 * that fails says why on the screen, and waits for "Go to the editor" before the editor goes on.
 */
export const docOfLinkInAddress = async (): Promise<{ doc: TDoc; viewing: IViewing } | null> => {
	const link = linkInAddress();

	if (!link) {
		return null;
	}

	if (link.from === "template") {
		const starter = STARTERS.find((candidate) => candidate.id === link.id);

		if (!starter) {
			// An id that isn't a starter's: the editor as usual.
			leaveLinkAddress();

			return null;
		}

		return { doc: starter.create(), viewing: { from: "template", expiresAt: null } };
	}

	useLinkArrival.setState({ isFetching: true, secondsLeft: null, failure: null });

	try {
		const { doc, expiresAt } = await fetchSharedDoc(link.id, (secondsLeft) =>
			useLinkArrival.setState({ secondsLeft }),
		);
		useLinkArrival.setState({ isFetching: false, secondsLeft: null });

		return { doc, viewing: { from: "shared", expiresAt } };
	} catch (error) {
		const failure = error instanceof ShareError ? error.message : "It couldn't be opened.";
		const wentOn = new Promise<void>((resolve) => {
			goingOn.resolve = resolve;
		});
		useLinkArrival.setState({ isFetching: false, secondsLeft: null, failure });
		await wentOn;
		leaveLinkAddress();

		return null;
	}
};
