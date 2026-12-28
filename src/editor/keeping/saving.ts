import { newId } from "#/doc/ids";
import { newDoc } from "#/doc/makers";
import { type TDoc } from "#/doc/schema";
import { APP_NAME } from "#/lib/app";

import { notify } from "../asking/toasts";
import { fitArtboard } from "../canvas/view";
import { editor } from "../store/store";

import { OPEN_DOC_KEY, setDocOpen } from "./docInHand";
import { filePickers, keptHandle } from "./fileHandles";
import { isStored, writeStored } from "./library";

/**
 * Where work is kept.
 * Every document has a slot of its own in this browser (`library.ts`), written as it changes.
 * Which one is open is remembered, so it's there on coming back.
 */

export const PREFIX = APP_NAME.toLowerCase();

export const PREFERENCES_KEY = `${PREFIX}:preferences`;

export const read = (key: string) => {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
};

export const write = (key: string, value: string | null) => {
	try {
		if (value === null) {
			localStorage.removeItem(key);
		} else {
			localStorage.setItem(key, value);
		}

		return true;
	} catch {
		return false;
	}
};

/**
 * A document just started from a starter or a blank artboard, as it was started.
 * It gets no slot until something in it changes, so looking at a starter doesn't leave a copy behind.
 */
export const fresh: { doc: TDoc | null } = { doc: null };

export const saving: {
	timer: ReturnType<typeof setTimeout> | null;
	hasWarned: boolean;
	/** Everything is being deleted: nothing is written again before the page starts over. */
	isOff: boolean;
} = {
	timer: null,
	hasWarned: false,
	isOff: false,
};

/** Writes the open document to its slot now, and the preferences. */
export const saveNow = async () => {
	if (saving.timer) {
		clearTimeout(saving.timer);
		saving.timer = null;
	}

	if (saving.isOff) {
		return;
	}

	const { doc, preferences } = editor();
	write(PREFERENCES_KEY, JSON.stringify(preferences));

	if (doc === fresh.doc) {
		return;
	}

	fresh.doc = null;
	let isKept = true;

	try {
		await writeStored(doc);
		write(OPEN_DOC_KEY, doc.id);
	} catch {
		isKept = false;
	}

	if (isKept !== editor().isKeptInBrowser) {
		editor().setSaved({ isKeptInBrowser: isKept });
	}

	if (!isKept && !saving.hasWarned) {
		saving.hasWarned = true;
		notify(
			"Couldn't save in this browser",
			"Browser storage is full or disabled. Use File → Save to keep your work.",
			"error",
		);
	}
};

export interface IStartOptions {
	/** A starter or a blank artboard: nothing of the user's yet, so it's kept only once changed. */
	isFresh?: boolean;
	then?: () => void;
}

/**
 * Opens a document, leaving the one in hand in its slot.
 * A document from a file that shares its id with one kept here is opened as a document of its own.
 * So neither replaces the other.
 */
export const startDoc = async (doc: TDoc, { isFresh = false, then }: IStartOptions = {}) => {
	await saveNow();
	let opened = doc;

	if (!isFresh) {
		if (await isStored(doc.id).catch(() => false)) {
			opened = { ...doc, id: newId() };
		}
	}

	fresh.doc = isFresh ? opened : null;
	setDocOpen(true);
	editor().openDoc(opened);
	editor().setSaved({ docOnFile: opened });
	fitArtboard();

	if (isFresh) {
		write(OPEN_DOC_KEY, null);
	} else {
		await saveNow();
	}

	then?.();

	return opened.id;
};

/** Closes what's open, which stays in its slot, and shows the start page. */
export const goHome = async () => {
	await saveNow();
	const blank = newDoc({ name: "Untitled" });
	fresh.doc = blank;
	editor().openDoc(blank);
	editor().setSaved({ docOnFile: blank });
	write(OPEN_DOC_KEY, null);
	setDocOpen(false);
	editor().setHome(true);
};

/** Closes a document the editor broke over. */
export const leaveBrokenDoc = async () => {
	await goHome();
	editor().setDialog(null);
	editor().setPreview(null);
};

export const FILE_TYPES = [
	{ description: `${APP_NAME} document`, accept: { "application/json": [".json"] } },
];

/** The browser's file pickers, unless Save is set to download copies. */
export const pickers = (): ReturnType<typeof filePickers> =>
	editor().preferences.savesToSameFile ? filePickers() : {};

export const textOf = (doc: TDoc) => JSON.stringify(doc, null, "\t");

/** Shows which file Save writes to for the document in hand, if this browser knows one. */
export const showFileOf = async (docId: string) => {
	const handle = editor().preferences.savesToSameFile ? await keptHandle(docId) : null;

	if (editor().doc.id === docId) {
		editor().setSaved({ fileName: handle?.name ?? null });
	}
};
