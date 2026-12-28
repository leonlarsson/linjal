import type { ISize } from "#/doc/artboard";
import { repairDoc } from "#/doc/checking/repair";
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

/**
 * What a list shows of a document, kept beside the documents so that a list of a hundred heavy ones
 * is there at once and none of them is read for it.
 */
export interface IDocCard extends ISize {
	id: string;
	name: string;
	/** Its background's color; null when that's see-through. */
	ground: string | null;
	changedAt: number;
}

const CARDS_KEY = `${DATABASE}:cards`;

const cardOf = ({ id, changedAt, doc }: IStoredDoc): IDocCard => {
	const { name, width, height, background } = Object(doc) as Partial<TDoc>;
	const [across, down] = [Number(width), Number(height)];

	return {
		...{ id, changedAt, name: String(name ?? "").trim() || "Untitled" },
		...{ width: across > 0 ? across : 1, height: down > 0 ? down : 1 },
		ground: background && !background.isTransparent ? String(background.color) : null,
	};
};

const isCard = (value: unknown): value is IDocCard => {
	const { id, name, width, height, changedAt } = Object(value) as Partial<IDocCard>;

	return (
		typeof id === "string" &&
		typeof name === "string" &&
		[width, height, changedAt].every((one) => Number(one) > 0)
	);
};

/** The cards as they were last kept, the latest changed first: there without waiting for anything. */
export const cardsKept = (): IDocCard[] => {
	try {
		const all: unknown = JSON.parse(localStorage.getItem(CARDS_KEY) ?? "[]");

		return Array.isArray(all) ? all.filter(isCard).sort((a, b) => b.changedAt - a.changedAt) : [];
	} catch {
		return [];
	}
};

/**
 * Whether it's known at once that no documents are kept here: their cards say so, or the app has
 * never kept anything in this browser. A first visit needn't wait for storage to be set up.
 */
export const isKnownEmpty = (): boolean => {
	try {
		const cards = localStorage.getItem(CARDS_KEY);

		return cards === null
			? !Object.keys(localStorage).some((key) => key.startsWith(`${DATABASE}:`))
			: cards === "[]";
	} catch {
		return false;
	}
};

const forgetCards = () => {
	try {
		localStorage.removeItem(CARDS_KEY);
	} catch {
		// Nothing is kept in this browser.
	}
};

const keepCards = (cards: IDocCard[]) => {
	try {
		localStorage.setItem(CARDS_KEY, JSON.stringify(cards));
	} catch {
		// Full: rather none than old ones. They're made again from the documents when next asked for.
		forgetCards();
	}
};

/**
 * A card for every document kept here, the latest changed first. The documents say which there
 * are; only if one has no card yet are they read.
 */
export const readCards = async (): Promise<IDocCard[]> => {
	const ids = new Set(await run("readonly", (store) => store.getAllKeys()));
	const known = cardsKept();
	const here = known.filter(({ id }) => ids.has(id));

	if (here.length === ids.size) {
		if (here.length < known.length || ids.size === 0) {
			keepCards(here);
		}

		return here;
	}

	const all = await run<IStoredDoc[]>("readonly", (store) => store.getAll());
	keepCards(all.map(cardOf));

	return all.map(cardOf).sort((a, b) => b.changedAt - a.changedAt);
};

/** How many are kept, without reading them. */
export const countStored = () => run<number>("readonly", (store) => store.count());

const readStored = (id: string) =>
	run<IStoredDoc | undefined>("readonly", (store) => store.get(id));

/** Whether there's a document in that slot, readable or not. */
export const isStored = async (id: string) => (await readStored(id)) !== undefined;

/** A document as it can be drawn and opened; null when there's none there or it can't be read. */
export const readDoc = async (id: string): Promise<TDoc | null> =>
	repairDoc((await readStored(id))?.doc);

export const writeStored = async (doc: TDoc, changedAt = Date.now()) => {
	const stored: IStoredDoc = { id: doc.id, changedAt, doc };
	await run("readwrite", (store) => store.put(stored));
	keepCards([cardOf(stored), ...cardsKept().filter(({ id }) => id !== doc.id)]);
};

export const deleteStored = async (id: string) => {
	await run("readwrite", (store) => store.delete(id));
	keepCards(cardsKept().filter((card) => card.id !== id));
};

/** Deletes every document kept here. */
export const clearStored = () => run("readwrite", (store) => store.clear());
