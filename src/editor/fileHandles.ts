import { APP_NAME } from "#/lib/app";
import { keepOnHotReload } from "#/lib/hot";

/**
 * The file each document was opened from or last saved to, where the browser can write to a
 * file it was given (the File System Access API), so Save goes back to that file. Kept in
 * IndexedDB by the document's id, since such a handle outlives the visit; the browser asks
 * again before the first write of a later visit.
 */

/** What of a file handle is used here; the browser's own type lacks the permission calls. */
export interface IFileHandle {
	name: string;
	getFile: () => Promise<File>;
	createWritable: () => Promise<{
		write: (data: string) => Promise<void>;
		close: () => Promise<void>;
	}>;
	queryPermission?: (options: { mode: "readwrite" }) => Promise<PermissionState>;
	requestPermission?: (options: { mode: "readwrite" }) => Promise<PermissionState>;
}

interface IFilePickers {
	showSaveFilePicker?: (options: {
		suggestedName: string;
		types: { description: string; accept: Record<string, string[]> }[];
	}) => Promise<IFileHandle>;
	showOpenFilePicker?: (options: {
		types: { description: string; accept: Record<string, string[]> }[];
	}) => Promise<IFileHandle[]>;
}

/** The browser's file pickers, where it has them. */
export const filePickers = (): IFilePickers =>
	typeof window === "undefined" ? {} : (window as unknown as IFilePickers);

const DATABASE = `${APP_NAME.toLowerCase()}-files`;
const STORE = "handles";

const known = keepOnHotReload("file-handles", () => new Map<string, IFileHandle>());

const database = () =>
	new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDB.open(DATABASE, 1);
		request.onupgradeneeded = () => {
			request.result.createObjectStore(STORE);
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});

const run = async <T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) => {
	const opened = await database();

	try {
		return await new Promise<T>((resolve, reject) => {
			const request = work(opened.transaction(STORE, mode).objectStore(STORE));
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});
	} finally {
		opened.close();
	}
};

/** Forgets every file a document was in. The files themselves aren't touched. */
export const clearHandles = () => {
	known.clear();

	return run("readwrite", (store) => store.clear());
};

/** Remembers the file a document is in. */
export const keepHandle = (docId: string, handle: IFileHandle) => {
	known.set(docId, handle);
	// Not being able to keep it only means the next visit asks where to save.
	void run("readwrite", (store) => store.put(handle, docId)).catch(() => {});
};

/** The file a document is in, if this browser was given one for it. */
export const keptHandle = async (docId: string): Promise<IFileHandle | null> => {
	const now = known.get(docId);

	if (now) {
		return now;
	}

	const stored = await run<IFileHandle | undefined>("readonly", (store) => store.get(docId)).catch(
		() => undefined,
	);

	if (stored) {
		known.set(docId, stored);
	}

	return stored ?? null;
};

export const forgetHandle = (docId: string) => {
	known.delete(docId);
	void run("readwrite", (store) => store.delete(docId)).catch(() => {});
};

/** Writes text to a file, asking the browser's leave first if it's needed. False when refused. */
export const writeToHandle = async (handle: IFileHandle, text: string) => {
	const options = { mode: "readwrite" } as const;
	const state = (await handle.queryPermission?.(options)) ?? "granted";

	if (state !== "granted" && (await handle.requestPermission?.(options)) !== "granted") {
		return false;
	}

	const writable = await handle.createWritable();
	await writable.write(text);
	await writable.close();

	return true;
};
