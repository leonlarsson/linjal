import { APP_NAME } from "#/lib/app";

/**
 * Fonts brought in from files, kept in this browser (IndexedDB) so text set in them can be
 * retyped on a later visit. Every call can fail (storage full or switched off): the font then
 * just lasts as long as the page.
 */

export interface IStoredFont {
	id: string;
	label: string;
	data: ArrayBuffer;
}

const DATABASE = `${APP_NAME.toLowerCase()}-fonts`;
const STORE = "fonts";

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

export const keepFont = (font: IStoredFont) => run("readwrite", (store) => store.put(font));

/** Forgets every font kept here. */
export const clearFonts = () => run("readwrite", (store) => store.clear());

export const keptFont = (id: string) =>
	run<IStoredFont | undefined>("readonly", (store) => store.get(id));

/** The fonts kept here, without their data. */
export const keptFontNames = async () => {
	const all = await run<IStoredFont[]>("readonly", (store) => store.getAll());
	return all.map(({ id, label }) => ({ id, label }));
};
