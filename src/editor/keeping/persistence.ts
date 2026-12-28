import { repairDoc } from "#/doc/checking/repair";
import { newId } from "#/doc/ids";
import { newDoc } from "#/doc/makers";
import type { TDoc } from "#/doc/schema";
import { APP_NAME } from "#/lib/app";
import { downloadBlob, fileNameOf } from "#/lib/download";
import { whenIdle } from "#/lib/whenIdle";

import { ask } from "../asking/ask";
import { notify } from "../asking/toasts";
import { fitArtboard } from "../canvas/view";
import { patternsAddress, type TPatternsAddress } from "../patterns/patternsPlace";
import { editor, type IPreferences, type IViewing, useEditor } from "../store/store";

import { hasOpenDoc, OPEN_DOC_KEY, setDocOpen } from "./docInHand";
import {
	clearHandles,
	filePickers,
	forgetHandle,
	type IFileHandle,
	keepHandle,
	keptHandle,
	writeToHandle,
} from "./fileHandles";
import {
	cardsKept,
	clearStored,
	countStored,
	deleteStored,
	type IDocCard,
	isKnownEmpty,
	isStored,
	readCards,
	readDoc,
	writeStored,
} from "./library";
import { docOfLinkInAddress, leaveLinkAddress } from "./linkArrival";

/**
 * Where work is kept. Every document has a slot of its own in this browser (`library.ts`),
 * written as it changes; which one is open is remembered, so it's there on coming back.
 * Starting something new never replaces anything: the document in hand stays in its slot.
 */

const PREFIX = APP_NAME.toLowerCase();
/** Where the one document was kept before there were several: moved into a slot on arrival. */
const OLD_DOC_KEY = `${PREFIX}:document`;
const PREFERENCES_KEY = `${PREFIX}:preferences`;

/** The file ending of a saved document. */
export const FILE_ENDING = `.${PREFIX}.json`;

const read = (key: string) => {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
};

const write = (key: string, value: string | null) => {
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
 * A document just started from a starter or a blank artboard, as it was started: it gets no
 * slot until something in it changes, so looking at a starter doesn't leave a copy behind.
 */
const fresh: { doc: TDoc | null } = { doc: null };

const saving: {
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
const saveNow = async () => {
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

interface IStartOptions {
	/** A starter or a blank artboard: nothing of the user's yet, so it's kept only once changed. */
	isFresh?: boolean;
	then?: () => void;
}

/**
 * Opens a document, leaving the one in hand in its slot. A document from a file that shares
 * its id with one kept here is opened as a document of its own, so neither replaces the other.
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

/**
 * Closes what's open, which stays in its slot, and shows the start page. An untouched blank
 * document takes its place in the store, kept nowhere, and the next visit starts here too.
 */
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

/**
 * Closes a document the editor broke over, as `goHome()` does, and whatever dialog was open on it,
 * which would otherwise open again with the next one.
 */
export const leaveBrokenDoc = async () => {
	await goHome();
	editor().setDialog(null);
	editor().setPreview(null);
};

/** What the list of documents shows for each. */
export interface IKeptDoc extends IDocCard {
	isOpen: boolean;
}

/** The ones found to be unreadable this visit: they stay in their slots, and out of the lists. */
const unreadable = new Set<string>();

export const leaveOutUnreadable = (id: string) => unreadable.add(id);

const listed = (cards: IDocCard[]): IKeptDoc[] => {
	const openId = editor().doc.id;

	return cards
		.filter(({ id }) => !unreadable.has(id))
		.map((card) => ({ ...card, isOpen: card.id === openId }));
};

/** The documents kept in this browser, the latest changed first. */
export const keptDocs = async (): Promise<IKeptDoc[]> => {
	await saveNow();

	return listed(await readCards().catch(() => []));
};

/** The same as far as it's known this moment, so a list needn't begin empty; null when it isn't. */
export const keptDocsNow = (): IKeptDoc[] | null => {
	const known = listed(cardsKept());

	return known.length > 0 || isKnownEmpty() ? known : null;
};

/** Whether any are kept here, known long before they're all read. */
export const hasKeptDocs = async () => (await countKeptDocs()) > 0;

/** Opens a document kept in this browser, or goes on with it where it's the one open already. */
export const openKeptDoc = async (id: string) => {
	await saveNow();

	if (hasOpenDoc() && editor().doc.id === id && editor().viewing === null) {
		// Behind the start page, with its undo steps and its view.
		editor().setHome(false);

		return;
	}

	const doc = await readDoc(id).catch(() => null);

	if (!doc) {
		notify("Couldn't open that document", "It's still saved in this browser.", "error");

		return;
	}

	fresh.doc = null;
	setDocOpen(true);
	editor().openDoc(doc);
	// Whether a file has it isn't remembered between visits.
	editor().setSaved({ docOnFile: null });
	void showFileOf(doc.id);
	write(OPEN_DOC_KEY, doc.id);
	fitArtboard();
};

/** Keeps a second copy of a document, under a name that says so. */
export const duplicateKeptDoc = async ({ id }: IDocCard) => {
	try {
		const doc = await readDoc(id);

		if (!doc) {
			notify("Couldn't duplicate the document", "It can't be read.", "error");

			return;
		}

		await writeStored({ ...doc, id: newId(), name: `${doc.name} copy` });
	} catch {
		notify("Couldn't duplicate the document", "Browser storage is full or disabled.", "error");
	}
};

/**
 * Deletes a document from this browser, after asking: there's no way back. When it's the one
 * that's open, the start page shows: never another document in its place.
 */
export const deleteKeptDoc = (doc: IDocCard, then: () => void) => {
	ask({
		title: `Delete ${doc.name}?`,
		description: "This removes it from this browser permanently. Files you saved aren't affected.",
		confirmLabel: "Delete",
		isDangerous: true,
		onConfirm: async () => {
			const wasOpen = editor().doc.id === doc.id;

			if (wasOpen) {
				// Before it's gone from storage, so the autosave can't put it back.
				await goHome();
			}

			await deleteStored(doc.id).catch(() => {
				notify(`Couldn't delete ${doc.name}`, "Nothing was changed.", "error");
			});
			forgetHandle(doc.id);
			then();
		},
	});
};

/** One of the patterns pages; the generator may be given a pattern by its link. */
export interface IPatternsPlace {
	to: TPatternsAddress;
	link?: string;
}

/**
 * How the patterns pages are gone to: the router's own navigation, handed over by the editor, so
 * nothing is loaded again; before that, the browser's.
 */
const patternPage: { go: (place: IPatternsPlace) => void } = {
	go: ({ to, link }) => window.location.assign(link ? `${to}#${link}` : to),
};

export const setPatternPageGoer = (go: (place: IPatternsPlace) => void) => {
	patternPage.go = go;
};

/**
 * Leaves the editor for the patterns, once what's open is kept: they're other routes, and coming
 * back finds the document as it was left. It goes to where they were left (`patternsAddress()`),
 * unless it's said where to.
 */
export const openPatternPage = async (place: IPatternsPlace = { to: patternsAddress() }) => {
	await saveNow();
	patternPage.go(place);
};

/** A document a link asked for, waiting for the editor to start, and whether it's to be looked at. */
const arrival: { doc: TDoc | null; viewing: IViewing | null; options: IStartOptions } = {
	doc: null,
	viewing: null,
	options: {},
};

/**
 * Has the editor open this document when it starts, instead of what was last worked on. With
 * `viewing` (a template's or a shared link), it opens to be looked at: the artwork alone, kept
 * nowhere until Edit a copy, and Close goes back to what was open before. It's kept once it's
 * changed, or from the start where it's someone's own work already (`isFresh` off).
 */
export const openOnArrival = (
	doc: TDoc,
	viewing: IViewing | null = null,
	options: IStartOptions = { isFresh: true },
) => {
	arrival.doc = doc;
	arrival.viewing = viewing;
	arrival.options = options;
};

/** The document kept here that was open before one came in to be looked at, to go back to. */
const beforeViewing: { id: string | null } = { id: null };

/** Opens what a link asked for: to be looked at, or straight into editing. */
const openArrived = async (doc: TDoc, viewing: IViewing | null, isStarting: boolean) => {
	const { options } = arrival;
	beforeViewing.id = read(OPEN_DOC_KEY);

	if (isStarting) {
		// A link to a starter opens it without asking: whoever follows one wants what it shows.
		fresh.doc = options.isFresh ? doc : null;
		setDocOpen(true);
		editor().openDoc(doc);
		editor().setSaved({ docOnFile: doc });

		if (!options.isFresh) {
			await saveNow();
		}

		options.then?.();
	} else {
		await startDoc(doc, options);
	}

	if (viewing) {
		// Still, whether or not it moves: nothing plays until someone presses Play.
		editor().setViewing(viewing);
	}
};

/** Edit a copy: the document looked at becomes one of this browser's own, kept from now on. */
export const editViewedDoc = async () => {
	if (!editor().viewing) {
		return;
	}

	editor().setPlaying(false);
	editor().setViewing(null);
	editor().setTool("select");
	fresh.doc = null;
	beforeViewing.id = null;
	leaveLinkAddress("/editor");
	await saveNow();
	fitArtboard();
};

/** Close: leaves the document looked at, keeping nothing, for what was open before or the start page. */
export const closeViewedDoc = async () => {
	const { id } = beforeViewing;
	const back = id && (await isStored(id).catch(() => false)) ? id : null;
	beforeViewing.id = null;
	leaveLinkAddress(back ? "/editor" : "/");

	if (back) {
		await openKeptDoc(back);
	} else {
		await goHome();
	}
};

/**
 * Whether shortcuts that are one key alone work, for the patterns page: it reads this one preference
 * itself, since a visit that begins there never starts the editor.
 */
export const singleKeysWork = () => {
	try {
		const kept = JSON.parse(read(PREFERENCES_KEY) ?? "null") as Partial<IPreferences> | null;

		return kept?.usesSingleKeys !== false;
	} catch {
		return true;
	}
};

const readPreferences = () => {
	try {
		const preferences = JSON.parse(read(PREFERENCES_KEY) ?? "null") as Partial<IPreferences> | null;

		if (preferences && typeof preferences === "object") {
			const known = editor().preferences;
			const kept: Partial<IPreferences> = {};

			for (const key of Object.keys(known) as (keyof IPreferences)[]) {
				if (typeof preferences[key] === typeof known[key]) {
					Object.assign(kept, { [key]: preferences[key] });
				}
			}

			editor().setPreferences(kept);
		}
	} catch {
		// Unreadable preferences: the defaults do.
	}
};

/**
 * The one document an earlier version kept is given a slot. It's only taken out of its old
 * place once it's safely in the new one; one that can't be read stays where it is.
 */
const moveOldDoc = async () => {
	const old = read(OLD_DOC_KEY);

	if (old === null) {
		return;
	}

	let doc: TDoc | null = null;

	try {
		doc = repairDoc(JSON.parse(old));
	} catch {
		doc = null;
	}

	if (!doc) {
		notify("Couldn't open your last document", "A backup is saved in this browser.", "error");
		write(`${PREFIX}:backup:${Date.now()}`, old);
		write(OLD_DOC_KEY, null);

		return;
	}

	try {
		await writeStored(doc);
		write(OPEN_DOC_KEY, doc.id);
		write(OLD_DOC_KEY, null);
	} catch {
		// Left where it is: the next visit tries again.
	}
};

/**
 * Opens what this browser was last working on. Returns whether nothing was open last and no
 * link asked for a document: the start page shows then.
 */
export const openStored = () => {
	if (!opening) {
		// The start page is shown from here, so a later mount can ask the store how things stand.
		opening = readStoredOnce().then((startsAtHome) => {
			if (startsAtHome) {
				editor().setHome(true);
			}

			hasOpened = true;

			return startsAtHome;
		});

		return opening;
	}

	// The editor mounting again in the same visit (back from the patterns page, say): what's
	// kept was read the first time and isn't read over what's open now. A document that asked
	// to be opened on the way here still is; otherwise things are as they were left.
	// Each waits for the one before, so none answers while a document is still being opened.
	opening = opening.then(async () => {
		const asked = arrival.doc;
		const { viewing } = arrival;
		arrival.doc = null;
		arrival.viewing = null;

		if (asked) {
			await openArrived(asked, viewing, false);
		}

		return !hasOpenDoc();
	});

	return opening;
};

let opening: Promise<boolean> | null = null;
let hasOpened = false;

/**
 * Reads what's kept here while another page shows (the patterns page), once the browser has a
 * moment, so going to the editor after it opens on it at once instead of on an empty screen.
 */
export const readKeptSoon = () => whenIdle(() => void openStored());

/**
 * Whether the editor, mounting again in this visit, can show what's open at once: what's kept
 * has been read, and no document waits to be opened on the way in.
 */
export const isOpenAlready = () => hasOpened && arrival.doc === null;

const readStoredOnce = async () => {
	readPreferences();
	// The starter the editor begins with needs no keeping.
	fresh.doc = editor().doc;
	editor().setSaved({ docOnFile: editor().doc });
	await moveOldDoc();

	if (!arrival.doc) {
		// The page's address is a link (a template's, a shared document's): that, to be looked at.
		const linked = await docOfLinkInAddress();

		if (linked) {
			openOnArrival(linked.doc, linked.viewing);
		}
	}

	const asked = arrival.doc;
	const { viewing } = arrival;
	arrival.doc = null;
	arrival.viewing = null;

	if (asked) {
		await openArrived(asked, viewing, true);

		return false;
	}

	const openId = read(OPEN_DOC_KEY);

	if (openId === null) {
		setDocOpen(false);

		return true;
	}

	const doc = await readDoc(openId).catch(() => null);

	if (!doc) {
		if (await isStored(openId).catch(() => false)) {
			// Never thrown away: it stays in its slot, and the user is told.
			notify("Couldn't open your last document", "It's still saved in this browser.", "error");
		}

		setDocOpen(false);

		return true;
	}

	fresh.doc = null;
	setDocOpen(true);
	editor().openDoc(doc);
	editor().setSaved({ docOnFile: null });
	void showFileOf(doc.id);

	return false;
};

/** How many documents are kept in this browser, for saying what Delete everything takes. */
export const countKeptDocs = () => countStored().catch(() => 0);

/**
 * Deletes everything the app keeps in this browser: every document, the preferences, panel
 * sizes and folds, the last pattern settings, this tab's undo steps on the patterns page (another
 * tab's go with that tab), and which files documents were saved to. Files on disk aren't touched.
 * Says whether it all went; the caller then starts the page over, as on a first visit.
 */
export const deleteEverything = async () => {
	saving.isOff = true;

	if (saving.timer) {
		clearTimeout(saving.timer);
		saving.timer = null;
	}

	try {
		await Promise.all([clearStored(), clearHandles()]);

		// Every key of the app's own, whichever part of it wrote it.
		for (const storage of [localStorage, sessionStorage]) {
			const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));

			for (const key of keys) {
				if (key?.startsWith(`${PREFIX}:`)) {
					storage.removeItem(key);
				}
			}
		}

		return true;
	} catch {
		saving.isOff = false;

		return false;
	}
};

/** Keeps the document and the preferences in this browser as they change. Returns how to stop. */
export const startAutosave = () => {
	const unsubscribe = useEditor.subscribe((state, before) => {
		if (state.preferences.savesToSameFile !== before.preferences.savesToSameFile) {
			// Which file Save writes to, or none now that it downloads.
			void showFileOf(state.doc.id);
		}

		if (state.doc !== before.doc || state.preferences !== before.preferences) {
			if (saving.timer) {
				clearTimeout(saving.timer);
			}

			saving.timer = setTimeout(() => void saveNow(), 400);
		}
	});
	// A tab that's being put away may not come back.
	const onHide = () => {
		if (document.visibilityState === "hidden" && saving.timer) {
			void saveNow();
		}
	};
	document.addEventListener("visibilitychange", onHide);

	return () => {
		unsubscribe();
		document.removeEventListener("visibilitychange", onHide);

		if (saving.timer) {
			void saveNow();
		}
	};
};

const FILE_TYPES = [
	{ description: `${APP_NAME} document`, accept: { "application/json": [".json"] } },
];

/** The browser's file pickers, unless Save is set to download copies. */
const pickers = (): ReturnType<typeof filePickers> =>
	editor().preferences.savesToSameFile ? filePickers() : {};

const textOf = (doc: TDoc) => JSON.stringify(doc, null, "\t");

/** Shows which file Save writes to for the document in hand, if this browser knows one. */
const showFileOf = async (docId: string) => {
	const handle = editor().preferences.savesToSameFile ? await keptHandle(docId) : null;

	if (editor().doc.id === docId) {
		editor().setSaved({ fileName: handle?.name ?? null });
	}
};

/**
 * Save: back to the file the document was opened from or last saved to, where the browser
 * can write to one. Without such a file it asks where to save, like Save as.
 */
export const saveDocToFile = async () => {
	const { doc, preferences } = editor();
	const handle = preferences.savesToSameFile ? await keptHandle(doc.id) : null;

	if (handle) {
		try {
			if (await writeToHandle(handle, textOf(doc))) {
				editor().setSaved({ docOnFile: doc, fileName: handle.name });
				notify(`Saved to ${handle.name}`);

				return;
			}
		} catch {
			// The file is gone or can't be written: ask where to save instead.
		}
	}

	await saveDocAs();
};

/** Save as: asks where to save, and saves there from then on. A browser that can't, downloads. */
export const saveDocAs = async () => {
	const { doc } = editor();
	const suggestedName = `${fileNameOf(doc.name)}${FILE_ENDING}`;
	const pick = pickers().showSaveFilePicker;

	if (!pick) {
		editor().setSaved({ docOnFile: doc });
		downloadBlob(new Blob([textOf(doc)], { type: "application/json" }), suggestedName);

		return;
	}

	let handle: IFileHandle;

	try {
		handle = await pick({ suggestedName, types: FILE_TYPES });
	} catch {
		// Closed without choosing.
		return;
	}

	try {
		if (!(await writeToHandle(handle, textOf(doc)))) {
			return;
		}
	} catch {
		notify(`Couldn't save to ${handle.name}`, "Nothing was changed.", "error");

		return;
	}

	keepHandle(doc.id, handle);
	editor().setSaved({ docOnFile: doc, fileName: handle.name });
	notify(`Saved to ${handle.name}`);
};

/** Reads a document file and opens it, beside whatever else is kept here. */
export const openDocFile = async (file: File, handle: IFileHandle | null = null) => {
	let doc: TDoc | null = null;

	try {
		doc = repairDoc(JSON.parse(await file.text()));
	} catch {
		doc = null;
	}

	if (!doc) {
		notify(`${file.name} isn't a ${APP_NAME} document`, "Nothing was changed.", "error");

		return;
	}

	const opened = doc;
	const id = await startDoc(opened, { then: () => notify(`Opened ${opened.name}`) });

	if (handle) {
		// Save goes back to this file.
		keepHandle(id, handle);
		editor().setSaved({ fileName: handle.name });
	}
};

/** Asks for a document file and opens it. */
export const openDocFromFile = async () => {
	const pick = pickers().showOpenFilePicker;

	if (pick) {
		try {
			const [handle] = await pick({ types: FILE_TYPES });

			if (handle) {
				await openDocFile(await handle.getFile(), handle);
			}
		} catch {
			// Closed without choosing.
		}

		return;
	}

	const input = document.createElement("input");
	input.type = "file";
	input.accept = ".json,application/json";
	input.addEventListener("change", () => {
		const file = input.files?.[0];

		if (file) {
			void openDocFile(file);
		}
	});
	input.click();
};
