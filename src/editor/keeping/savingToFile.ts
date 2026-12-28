import { repairDoc } from "#/doc/checking/repair";
import { type TDoc } from "#/doc/schema";
import { APP_NAME } from "#/lib/app";
import { downloadBlob, fileNameOf } from "#/lib/download";

import { notify } from "../asking/toasts";
import { editor } from "../store/store";

import { type IFileHandle, keepHandle, keptHandle, writeToHandle } from "./fileHandles";
import { FILE_TYPES, PREFIX, pickers, startDoc, textOf } from "./saving";

/** The file ending of a saved document. */
export const FILE_ENDING = `.${PREFIX}.json`;

/**
 * Save: back to the file the document was opened from or last saved to.
 * Without such a file it asks where to save, like Save as.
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
