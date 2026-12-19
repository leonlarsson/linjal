import { checkDoc } from "#/doc/check";
import { repairDoc } from "#/doc/repair";
import { safeJson } from "#/lib/safeJson";

import { bytesOf, MOST_SHARED_DOC_BYTES, sizeInWords } from "./shareLimits";
import { fitMetadata } from "./sharingControls";

/**
 * Documents shared by link, kept in Cloudflare KV. Nothing is kept unless someone asks (Share a
 * link…, or a program posting a document), and what's kept is public to anyone with its link
 * until it expires. Each share is a snapshot under a new random key, never overwritten, so KV's
 * eventual consistency can only mean "not there yet" (for up to a minute elsewhere in the world),
 * never an old version. Only documents that open are kept, as the editor reads them, no bigger
 * than `shareLimits.ts` says: it's not a place to keep anything else. No Cloudflare imports here:
 * the routes pass the store in.
 */

/** What the routes hand in: the KV namespace, as much of it as is used. */
export interface IUserDocStore {
	getWithMetadata: (
		key: string,
		type: "text",
	) => Promise<{ value: string | null; metadata: IUserDocMeta | null }>;
	put: (
		key: string,
		value: string,
		options: { expirationTtl: number; metadata: IUserDocMeta },
	) => Promise<void>;
	delete: (key: string) => Promise<void>;
}

/** Kept with each document: its name, when it goes, and the hash of the key that deletes it. */
export interface IUserDocMeta {
	title: string;
	createdAt: string;
	expiresAt: string;
	/** SHA-256 of the delete key, never the key itself. */
	deleteKeyHash: string;
}

/** How long a shared document is kept, in seconds: an hour, a day, a week or 30 days. */
export const USER_DOC_EXPIRIES = [3600, 86_400, 604_800, 2_592_000] as const;

/** Kept this long when the asker doesn't say: a program handing back what it drew. */
export const DEFAULT_USER_DOC_EXPIRY = 3600;

/** A shared document's id: 22 characters of 128 random bits, base64url. */
export const USER_DOC_ID = /^[A-Za-z0-9_-]{22}$/;

/** `bytes` random bytes, base64url without padding. */
export const randomKey = (bytes: number) => {
	const random = crypto.getRandomValues(new Uint8Array(bytes));
	return btoa(String.fromCharCode(...random))
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
};

/** SHA-256 of a text, as hex: what a delete key is kept as. */
export const sha256 = async (text: string) => {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
	return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

/** Why a document wasn't kept, in words for whoever sent it, with what's wrong where. */
export class UserDocError extends Error {
	readonly problems: string[];

	constructor(message: string, problems: string[] = []) {
		super(message);
		this.problems = problems;
	}
}

/** More problems than this aren't listed in a refusal. */
const PROBLEMS_LISTED = 40;

/** What sharing a document gives: where it is, until when, and the key that deletes it (shown once). */
export interface ISharedDoc {
	id: string;
	/** The editor, opening it: /p/<id>. */
	url: string;
	/** The document as JSON, for programs: /api/user-docs/<id>. */
	jsonUrl: string;
	expiresAt: string;
	deleteKey: string;
}

/** Keep a document sent as JSON text, for `expiresIn` seconds. */
export const shareUserDoc = async (
	store: IUserDocStore,
	text: string,
	expiresIn: number,
	origin: string,
	now = new Date(),
): Promise<ISharedDoc> => {
	if (!(USER_DOC_EXPIRIES as readonly number[]).includes(expiresIn)) {
		throw new UserDocError(
			`Kept for 3600, 86400, 604800 or 2592000 seconds (an hour, a day, a week, 30 days), not ${expiresIn}.`,
		);
	}
	let parsed: unknown;
	try {
		parsed = safeJson(JSON.parse(text));
	} catch (error) {
		throw new UserDocError(
			`It isn't JSON a document could be: ${error instanceof Error ? error.message : String(error)}`,
		);
	}
	// Kept only when it opens: one that wouldn't is refused with what's wrong (the same as
	// POST /api/check says), never stored to fail later.
	const check = checkDoc(parsed);
	const doc = check.opens ? repairDoc(parsed) : null;
	if (!doc) {
		throw new UserDocError(
			"The document doesn't open: fix these and send it again.",
			check.errors.slice(0, PROBLEMS_LISTED),
		);
	}
	const kept = JSON.stringify(doc);
	const bytes = bytesOf(kept);
	if (bytes > MOST_SHARED_DOC_BYTES) {
		throw new UserDocError(
			`The document is ${sizeInWords(bytes)}: at most ${sizeInWords(MOST_SHARED_DOC_BYTES)} can be shared. Smaller pictures or fewer shapes would bring it under; Save sends a document of any size as a file.`,
		);
	}
	const id = randomKey(16);
	const deleteKey = randomKey(32);
	const expiresAt = new Date(now.getTime() + expiresIn * 1000).toISOString();
	await store.put(id, kept, {
		expirationTtl: expiresIn,
		metadata: fitMetadata(
			{
				title: doc.name,
				createdAt: now.toISOString(),
				expiresAt,
				deleteKeyHash: await sha256(deleteKey),
			},
			"title",
		),
	});
	return {
		id,
		url: `${origin}/p/${id}`,
		jsonUrl: `${origin}/api/user-docs/${id}`,
		expiresAt,
		deleteKey,
	};
};

/** A shared document's JSON and what's kept with it, or null (expired, deleted, or not there yet). */
export const readUserDoc = async (store: IUserDocStore, id: string) => {
	if (!USER_DOC_ID.test(id)) {
		return null;
	}
	const { value, metadata } = await store.getWithMetadata(id, "text");
	return value === null ? null : { json: value, metadata };
};

/** Delete a shared document with the key that came with it. */
export const deleteUserDoc = async (
	store: IUserDocStore,
	id: string,
	deleteKey: string,
): Promise<"deleted" | "gone" | "refused"> => {
	const found = await readUserDoc(store, id);
	if (!found) {
		return "gone";
	}
	if (!found.metadata || (await sha256(deleteKey)) !== found.metadata.deleteKeyHash) {
		return "refused";
	}
	await store.delete(id);
	return "deleted";
};
