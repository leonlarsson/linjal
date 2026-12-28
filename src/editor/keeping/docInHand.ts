import { APP_NAME } from "#/lib/app";

/**
 * Whether a document is open in the editor, which the pages without the editor ask too, to know
 * where Editor leads: `/editor` shows what's open, and with nothing open the start page (`/`) is
 * where one begins. It needs nothing of the editor, so any page can ask.
 */

/** Which document was open last, by its id: what the editor's address opens on. */
export const OPEN_DOC_KEY = `${APP_NAME.toLowerCase()}:open`;

/** What this visit knows: a starter just opened is kept nowhere yet, so storage doesn't say. */
const inHand: { isOpen: boolean | null } = { isOpen: null };

/** Said by the editor whenever a document opens or closes. */
export const setDocOpen = (isOpen: boolean) => {
	inHand.isOpen = isOpen;
};

export const hasOpenDoc = () => {
	if (inHand.isOpen !== null) {
		return inHand.isOpen;
	}

	try {
		return window.localStorage.getItem(OPEN_DOC_KEY) !== null;
	} catch {
		return false;
	}
};

/** Where Editor leads: to the open document, or where one is started. */
export const editorAddress = () => (hasOpenDoc() ? "/editor" : "/");
