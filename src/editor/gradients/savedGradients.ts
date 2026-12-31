import { create } from "zustand";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { newId } from "#/doc/ids";
import { APP_NAME } from "#/lib/app";
import { keepOnHotReload } from "#/lib/hot";

import { notify } from "../asking/toasts";

import { gradientFromLink, gradientToLink } from "./gradientLink";

/** The gradients someone saved, kept in this browser as their links are, the newest first. */

const KEY = `${APP_NAME.toLowerCase()}:gradients-saved`;
/** The most kept. */
const MOST_SAVED = 300;

interface IKept {
	id: string;
	link: string;
}

export interface ISavedGradient extends IKept {
	gradient: TGradient;
}

const isKept = (one: unknown): one is IKept =>
	typeof one === "object" &&
	one !== null &&
	"id" in one &&
	"link" in one &&
	typeof one.id === "string" &&
	typeof one.link === "string";

const readKept = (): IKept[] => {
	try {
		const kept: unknown = JSON.parse(
			(typeof window !== "undefined" && window.localStorage.getItem(KEY)) || "[]",
		);

		return Array.isArray(kept) ? kept.filter(isKept) : [];
	} catch {
		return [];
	}
};

const opened = (kept: IKept[]): ISavedGradient[] =>
	kept.flatMap((one) => {
		const gradient = gradientFromLink(one.link);

		return gradient ? [{ ...one, gradient }] : [];
	});

export const useSavedGradients = keepOnHotReload("gradients-saved", () => {
	const store = create<{ saved: ISavedGradient[] }>()(() => ({ saved: [] }));
	// Not from the start, or a page would differ from what the server sent of it.
	store.setState({ saved: opened(readKept()) });

	return store;
});

/**
 * Read anew before it's changed, since another tab may have saved one.
 * One that can't be opened stays kept.
 */
const keep = (change: (kept: IKept[]) => IKept[]) => {
	const kept = change(readKept());

	try {
		window.localStorage.setItem(KEY, JSON.stringify(kept));
	} catch {
		notify("Couldn't save the gradient", "This browser has no room for it.", "error");

		return false;
	}

	useSavedGradients.setState({ saved: opened(kept) });

	return true;
};

/** Saves a gradient, and says whether it's among the saved ones now. */
export const saveGradient = (gradient: TGradient) => {
	const link = gradientToLink(gradient);
	const kept = readKept();

	if (kept.some((one) => one.link === link)) {
		return true;
	}

	if (kept.length >= MOST_SAVED) {
		notify("No more gradients can be saved", `At most ${MOST_SAVED} are kept. Remove one first.`);

		return false;
	}

	return keep((before) => [{ id: newId(), link }, ...before]);
};

/** Takes a saved one away, and offers to put it back where it was. */
export const removeSaved = (id: string) => {
	const at = readKept().findIndex((one) => one.id === id);
	const gone = readKept()[at];

	if (gone && keep((before) => before.filter((one) => one.id !== id))) {
		notify("Gradient removed", undefined, "info", {
			label: "Undo",
			onClick: () => keep((before) => [...before.slice(0, at), gone, ...before.slice(at)]),
		});
	}
};
