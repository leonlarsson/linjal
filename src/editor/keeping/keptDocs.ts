import { newId } from "#/doc/ids";

import { ask } from "../asking/ask";
import { notify } from "../asking/toasts";
import { fitArtboard } from "../canvas/view";
import { editor } from "../store/store";

import { hasOpenDoc, OPEN_DOC_KEY, setDocOpen } from "./docInHand";
import { forgetHandle } from "./fileHandles";
import {
	cardsKept,
	countStored,
	deleteStored,
	type IDocCard,
	isKnownEmpty,
	readCards,
	readDoc,
	writeStored,
} from "./library";
import { fresh, goHome, saveNow, showFileOf, write } from "./saving";

/** What the list of documents shows for each. */
export interface IKeptDoc extends IDocCard {
	isOpen: boolean;
}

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
 * Deletes a document from this browser, after asking: there's no way back.
 * When it's the one that's open, the start page shows: never another document in its place.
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

/** How many documents are kept in this browser, for saying what Delete everything takes. */
export const countKeptDocs = () => countStored().catch(() => 0);
