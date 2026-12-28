import { checkDoc } from "#/doc/checking/check";
import { repairDoc } from "#/doc/checking/repair";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { DEFAULT_GRID, patternFromLink, patternToLink } from "#/editor/patterns/patternLink";
import { safeJson } from "#/lib/safeJson";
import { isShareId, PERMANENT, SHARE_KINDS, type TShareKind } from "#/lib/shares";
import { sizeInWords } from "#/lib/size";

import { bytesOf, MOST_SHARED_BYTES } from "./shareLimits";
import { fitMetadata } from "./sharingControls";

/**
 * What's shared by link, kept in Cloudflare KV: documents and patterns (`lib/shares.ts`), each
 * kind in a namespace of its own. Nothing is kept unless someone asks (Share this document…, Share this
 * short link…, or a program posting one), and what's kept is public to anyone with its link
 * until it expires. Each share is a snapshot under a new random key, never overwritten, so KV's
 * eventual consistency can only mean "not there yet" (for up to a minute elsewhere in the world),
 * never an old version. Only what opens is kept, as the app reads it, no bigger than
 * `shareLimits.ts` says: it's not a place to keep anything else. No Cloudflare imports here:
 * the routes pass the store in.
 */

/** What the routes hand in: a KV namespace, as much of it as is used. */
export interface IShareStore {
	getWithMetadata: (
		key: string,
		type: "text",
	) => Promise<{ value: string | null; metadata: IShareMeta | null }>;
	put: (
		key: string,
		value: string,
		options: { expirationTtl?: number; metadata: IShareMeta },
	) => Promise<void>;
	delete: (key: string) => Promise<void>;
}

/** Kept with each share: its name, when it goes (null: kept permanently), and the hash of the key that deletes it. */
export interface IShareMeta {
	title: string;
	createdAt: string;
	expiresAt: string | null;
	/** SHA-256 of the delete key, never the key itself. */
	deleteKeyHash: string;
}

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

/** Why something wasn't kept, in words for whoever sent it, with what's wrong where. */
export class ShareRefused extends Error {
	readonly problems: string[];

	constructor(message: string, problems: string[] = []) {
		super(message);
		this.problems = problems;
	}
}

/** More problems than this aren't listed in a refusal. */
const PROBLEMS_LISTED = 40;

/** What's kept of a share: its text as the app reads it, and its name. */
interface IKept {
	text: string;
	title: string;
}

const parsedJson = (text: string, what: string): unknown => {
	try {
		return safeJson(JSON.parse(text));
	} catch (error) {
		throw new ShareRefused(
			`It isn't JSON ${what} could be: ${error instanceof Error ? error.message : String(error)}`,
		);
	}
};

/**
 * A document is kept only when it opens: one that wouldn't is refused with what's wrong (the
 * same as POST /api/check says), never stored to fail later. Kept as `repairDoc()` gives it.
 */
const keptDocument = (text: string): IKept => {
	const parsed = parsedJson(text, "a document");
	const check = checkDoc(parsed);
	const doc = check.opens ? repairDoc(parsed) : null;

	if (!doc) {
		throw new ShareRefused(
			"The document doesn't open: fix these and send it again.",
			check.errors.slice(0, PROBLEMS_LISTED),
		);
	}

	return { text: JSON.stringify(doc), title: doc.name };
};

/** What a pattern posted without its own size is read at. */
const PATTERN_FALLBACK = {
	settings: DEFAULT_PATTERN,
	grid: DEFAULT_GRID,
	width: 1920,
	height: 1080,
};

/**
 * A pattern is sent as `{ "link": … }`, the end of its long link (what follows `/patterns#`), and
 * kept only when that reads as a pattern: as the link this version writes for what it read, so
 * an older link's settings are kept as they draw now (`patternFromLink()`), and later versions
 * read it as theirs.
 */
const keptPattern = (text: string): IKept => {
	const parsed = parsedJson(text, "a pattern");
	const link =
		typeof parsed === "object" && parsed && "link" in parsed && typeof parsed.link === "string"
			? parsed.link
			: null;
	const picture = link === null ? null : patternFromLink(link, PATTERN_FALLBACK);

	if (!picture) {
		throw new ShareRefused(
			'It isn\'t a pattern: send { "link": "…" }, with what follows /patterns# in its link.',
		);
	}

	const kind = picture.grid.enabled
		? "Grid"
		: (PATTERN_KINDS.find((each) => each.id === picture.settings.kind)?.name ?? "Pattern");

	return { text: patternToLink(picture), title: kind };
};

const KEPT: Record<TShareKind, (text: string) => IKept> = {
	document: keptDocument,
	pattern: keptPattern,
};

/** What sharing gives: where it is, until when (null: permanent), and the key that deletes it (shown once). */
export interface IShared {
	id: string;
	/** Where it opens: /d/<id> in the editor, /p/<id> on the patterns page. */
	url: string;
	/** What's kept, for programs: /api/user-docs/<id> or /api/user-patterns/<id>. */
	jsonUrl: string;
	expiresAt: string | null;
	deleteKey: string;
}

/** The expiries offered for a kind, in words, for a refusal. */
const expiriesInWords = (kind: TShareKind) =>
	SHARE_KINDS[kind].expiries
		.map((each) => (each.seconds === PERMANENT ? "0 (permanent)" : String(each.seconds)))
		.join(", ");

/** How many new ids are tried before giving up: one taken is already all but impossible. */
const ID_TRIES = 3;

/**
 * A new random id that no share has, so a new share never overwrites another's. With 72 random
 * bits or more a clash is all but impossible, and KV answers "not there" for up to a minute after
 * another place in the world writes one; the check costs one read and closes the rest.
 */
const unusedId = async (store: IShareStore, bytes: number) => {
	for (let tries = 0; tries < ID_TRIES; tries++) {
		const id = randomKey(bytes);

		if ((await store.getWithMetadata(id, "text")).value === null) {
			return id;
		}
	}

	throw new Error(`No unused share id after ${ID_TRIES} tries`);
};

/** Keep what was sent as text, as a share of `kind`, for `expiresIn` seconds (0: permanent, where offered). */
export const share = async (
	store: IShareStore,
	kind: TShareKind,
	text: string,
	expiresIn: number,
	origin: string,
	now = new Date(),
): Promise<IShared> => {
	const info = SHARE_KINDS[kind];

	if (!info.expiries.some((each) => each.seconds === expiresIn)) {
		throw new ShareRefused(
			`A ${info.noun} is kept for ${expiriesInWords(kind)} seconds, not ${expiresIn}.`,
		);
	}

	const kept = KEPT[kind](text);
	const bytes = bytesOf(kept.text);
	const most = MOST_SHARED_BYTES[kind];

	if (bytes > most) {
		throw new ShareRefused(
			kind === "document"
				? `The document is ${sizeInWords(bytes)}: at most ${sizeInWords(most)} can be shared. Smaller pictures or fewer shapes would bring it under; Save sends a document of any size as a file.`
				: `The pattern is ${sizeInWords(bytes)}: at most ${sizeInWords(most)} can be shared. Its long link still works.`,
		);
	}

	const id = await unusedId(store, info.idBytes);
	const deleteKey = randomKey(32);
	const isPermanent = expiresIn === PERMANENT;
	const expiresAt = isPermanent ? null : new Date(now.getTime() + expiresIn * 1000).toISOString();
	await store.put(id, kept.text, {
		...(isPermanent ? {} : { expirationTtl: expiresIn }),
		metadata: fitMetadata(
			{
				title: kept.title,
				createdAt: now.toISOString(),
				expiresAt,
				deleteKeyHash: await sha256(deleteKey),
			},
			"title",
		),
	});

	return {
		id,
		url: `${origin}/${info.address}/${id}`,
		jsonUrl: `${origin}${info.api}/${id}`,
		expiresAt,
		deleteKey,
	};
};

/** A share's text and what's kept with it, or null (expired, deleted, not there yet, or no such id). */
export const readShare = async (store: IShareStore, kind: TShareKind, id: string) => {
	if (!isShareId(kind, id)) {
		return null;
	}

	const { value, metadata } = await store.getWithMetadata(id, "text");

	return value === null ? null : { text: value, metadata };
};

/** Delete a share with the key that came with it. */
export const deleteShare = async (
	store: IShareStore,
	kind: TShareKind,
	id: string,
	deleteKey: string,
): Promise<"deleted" | "gone" | "refused"> => {
	const found = await readShare(store, kind, id);

	if (!found) {
		return "gone";
	}

	if (!found.metadata || (await sha256(deleteKey)) !== found.metadata.deleteKeyHash) {
		return "refused";
	}

	await store.delete(id);

	return "deleted";
};
