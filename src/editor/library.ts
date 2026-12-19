import type { TDoc } from "#/doc/schema";
import { APP_NAME } from "#/lib/app";

/**
 * The documents kept in this browser, each in a slot of its own in IndexedDB: there's room
 * there for many large ones, which the browser's simpler storage hasn't. Every call can fail
 * (storage full, switched off, a private window): callers say so to the user.
 */

/** A document as it's kept: untrusted when read back, so it goes through `repairDoc`. */
export interface IStoredDoc {
	id: string;
	/** When it was last changed, in milliseconds since 1970. */
	changedAt: number;
	doc: unknown;
}

const DATABASE = APP_NAME.toLowerCase();
const STORE = "documents";

let opening: Promise<IDBDatabase> | null = null;

const database = () => {
	opening ??= new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDB.open(DATABASE, 1);
		request.onupgradeneeded = () => {
			request.result.createObjectStore(STORE, { keyPath: "id" });
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
	// A failed try isn't remembered: the next call tries again.
	opening.catch(() => {
		opening = null;
	});
	return opening;
};

const run = async <T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) => {
	const db = await database();
	return new Promise<T>((resolve, reject) => {
		const transaction = db.transaction(STORE, mode);
		const request = work(transaction.objectStore(STORE));
		transaction.oncomplete = () => resolve(request.result);
		transaction.onerror = () => reject(transaction.error);
		transaction.onabort = () => reject(transaction.error);
	});
};

/** Every document kept here, the latest changed first. */
export const readAllStored = async () => {
	const all = await run<IStoredDoc[]>("readonly", (store) => store.getAll());
	return all.sort((a, b) => b.changedAt - a.changedAt);
};

export const readStored = (id: string) =>
	run<IStoredDoc | undefined>("readonly", (store) => store.get(id));

export const writeStored = (doc: TDoc, changedAt = Date.now()) =>
	run("readwrite", (store) => store.put({ id: doc.id, changedAt, doc } satisfies IStoredDoc));

export const deleteStored = (id: string) => run("readwrite", (store) => store.delete(id));

/** Deletes every document kept here. */
export const clearStored = () => run("readwrite", (store) => store.clear());
