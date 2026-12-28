import { repairDoc } from "#/doc/checking/repair";
import { type TDoc } from "#/doc/schema";
import { whenIdle } from "#/lib/whenIdle";

import { notify } from "../asking/toasts";
import { fitArtboard } from "../canvas/view";
import { editor, type IViewing, useEditor } from "../store/store";

import { hasOpenDoc, OPEN_DOC_KEY, setDocOpen } from "./docInHand";
import { openKeptDoc } from "./keptDocs";
import { isStored, readDoc, writeStored } from "./library";
import { docOfLinkInAddress, leaveLinkAddress } from "./linkArrival";
import { readPreferences } from "./preferences";
import {
	fresh,
	goHome,
	type IStartOptions,
	PREFIX,
	read,
	saveNow,
	saving,
	showFileOf,
	startDoc,
	write,
} from "./saving";

/** Where the one document was kept before there were several: moved into a slot on arrival. */
const OLD_DOC_KEY = `${PREFIX}:document`;

const arrival: { doc: TDoc | null; viewing: IViewing | null; options: IStartOptions } = {
	doc: null,
	viewing: null,
	options: {},
};

/** Has the editor open this document when it starts, instead of what was last worked on. */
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
 * The one document an earlier version kept is given a slot.
 * It's only taken out of its old place once it's safely in the new one.
 * One that can't be read stays where it is.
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
	} catch {}
};

/**
 * Opens what this browser was last working on.
 * Returns whether nothing was open last and no link asked for a document: the start page shows then.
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

	// The editor mounting again in the same visit.
	// A document that asked to be opened on the way here still is.
	// Otherwise things are as they were left.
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
 * Reads what's kept here while another page shows, once the browser has a moment.
 * So going to the editor after it opens on it at once instead of on an empty screen.
 */
export const readKeptSoon = () => whenIdle(() => void openStored());

/** Whether the editor, mounting again in this visit, can show what's open at once. */
export const isOpenAlready = () => hasOpened && arrival.doc === null;

const readStoredOnce = async () => {
	readPreferences();
	// The starter the editor begins with needs no keeping.
	fresh.doc = editor().doc;
	editor().setSaved({ docOnFile: editor().doc });
	await moveOldDoc();

	if (!arrival.doc) {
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

/** Keeps the document and the preferences in this browser as they change. Returns how to stop. */
export const startAutosave = () => {
	const unsubscribe = useEditor.subscribe((state, before) => {
		if (state.preferences.savesToSameFile !== before.preferences.savesToSameFile) {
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
