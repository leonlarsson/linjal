import { useEffect, useSyncExternalStore } from "react";

import { keepOnHotReload } from "#/lib/hot";

/**
 * How a dialog stands to what's under it: `over` it, dimming it, or `beside` the artwork it
 * shows its settings on (`showsArtwork`).
 */
type TDialogPlace = "over" | "beside";

const open = keepOnHotReload("open-dialogs", () => ({
	places: new Map<symbol, TDialogPlace>(),
	listeners: new Set<() => void>(),
}));

const tell = () => {
	for (const listener of open.listeners) {
		listener();
	}
};

const subscribe = (listener: () => void) => {
	open.listeners.add(listener);

	return () => {
		open.listeners.delete(listener);
	};
};

/** The open dialogs' place, `over` if any of them is, or null with none open. */
export const dialogInFront = (): TDialogPlace | null => {
	const places = [...open.places.values()];

	return places.includes("over") ? "over" : (places[0] ?? null);
};

/** `dialogInFront()`, kept up with. What's under a dialog asks it before it takes a key. */
export const useDialogInFront = () => useSyncExternalStore(subscribe, dialogInFront, () => null);

/** Counts a dialog as open while it is. Every kind of dialog in the kit says so. */
export const useCountsAsOpen = (isOpen: boolean, place: TDialogPlace = "over") => {
	useEffect(() => {
		if (!isOpen) {
			return;
		}

		const id = Symbol(place);
		open.places.set(id, place);
		tell();

		return () => {
			// Once the key that closed it is done with: the Escape that closes a dialog isn't also
			// the page's.
			window.setTimeout(() => {
				open.places.delete(id);
				tell();
			}, 0);
		};
	}, [isOpen, place]);
};
