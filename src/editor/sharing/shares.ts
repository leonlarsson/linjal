import { create } from "zustand";

import { repairDoc } from "#/doc/checking/repair";
import { newId } from "#/doc/ids";
import type { TDoc } from "#/doc/schema";
import { APP_NAME } from "#/lib/app";
import { keepOnHotReload } from "#/lib/hot";
import { EXPIRES_HEADER, SHARE_KINDS, type TShareKind } from "#/lib/shares";

import { type IPatternPicture, patternFromLink, patternToLink } from "../patterns/patternLink";

/**
 * What's shared by link, in the browser, for every kind (`lib/shares.ts`: documents and
 * patterns): sharing one (a public snapshot on the site's servers, kept until it expires or for
 * good), the links this browser shared with the keys that stop them, and reading a share back,
 * waiting out the minute a new link can take to reach everywhere.
 */

/** A link this browser shared, with the key that stops it. */
export interface ISharedLink {
	kind: TShareKind;
	id: string;
	title: string;
	url: string;
	jsonUrl: string;
	/** Null: kept permanently. */
	expiresAt: string | null;
	deleteKey: string;
	/**
	 * What it's a link of, so the share dialog can show what's open's own links: a document's id,
	 * or a pattern's fingerprint (`patternSourceOf()`). Links kept before this say nothing.
	 */
	of?: string;
	/** When this browser shared it. Links kept before this say nothing. */
	sharedAt?: string;
}

/** Under the app's name, so Delete everything empties it too. */
const KEY = `${APP_NAME.toLowerCase()}:shared-links`;

const stillShared = (links: readonly ISharedLink[]) =>
	links.filter((link) => link.expiresAt === null || Date.parse(link.expiresAt) > Date.now());

/**
 * Links kept before patterns could be shared are all documents', and say no kind. A browser that
 * keeps nothing for a site throws as soon as its storage is named, so that's asked in here too.
 */
const loadLinks = (): ISharedLink[] => {
	try {
		const stored = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;

		return Array.isArray(stored)
			? stillShared(
					(stored as ISharedLink[]).map((link) => ({ ...link, kind: link.kind ?? "document" })),
				)
			: [];
	} catch {
		return [];
	}
};

const saveLinks = (links: ISharedLink[]) => {
	useSharedLinks.setState({ links });

	try {
		localStorage.setItem(KEY, JSON.stringify(links));
	} catch {
		// Storage unavailable: listed for as long as the page is open.
	}
};

/** The links this browser shared that haven't expired, newest first. */
export const useSharedLinks = keepOnHotReload("sharedLinks", () =>
	create<{ links: ISharedLink[] }>(() => ({
		links: loadLinks(),
	})),
);

/** Why sharing or reading a share didn't work, in words. */
export class ShareError extends Error {
	/**
	 * The site isn't taking shares now (it answered 503: sharing is paused by its owner, or isn't
	 * set up): the share dialog says so in place, not only in a toast.
	 */
	readonly isPaused: boolean;

	constructor(message: string, { isPaused = false } = {}) {
		super(message);
		this.isPaused = isPaused;
	}
}

/** The first few problems a refusal lists, said after its message. */
const PROBLEMS_SAID = 3;

const errorOf = async (response: Response) => {
	try {
		const body = (await response.json()) as { error?: unknown; problems?: unknown };

		if (typeof body.error !== "string") {
			return `It answered ${response.status}.`;
		}

		const problems = Array.isArray(body.problems)
			? body.problems.slice(0, PROBLEMS_SAID).filter((each) => typeof each === "string")
			: [];

		return problems.length > 0 ? `${body.error} ${problems.join("; ")}.` : body.error;
	} catch {
		return `It answered ${response.status}.`;
	}
};

const OFFLINE = "The site couldn't be reached: are you offline?";

/** What a kind sends to be shared, the name it's listed under in this browser, and what it's of. */
export interface IShareRequest {
	body: string;
	title: string;
	of: string;
}

/**
 * A short fingerprint of a text (53 bits of a fast string hash, in base 36): enough to tell this
 * browser's own patterns apart, never a secret or a check.
 */
const fingerprintOf = (text: string) => {
	let h1 = 0xdeadbeef;
	let h2 = 0x41c6ce57;

	for (let i = 0; i < text.length; i++) {
		const code = text.charCodeAt(i);
		h1 = Math.imul(h1 ^ code, 2654435761);
		h2 = Math.imul(h2 ^ code, 1597334677);
	}

	h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
	h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);

	return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
};

/** What a pattern's links are of: the pattern exactly, settings and size, as its link has it. */
export const patternSourceOf = (picture: IPatternPicture) => fingerprintOf(patternToLink(picture));

/** A document to share: itself, as JSON; its links are of its id, whatever it's changed into. */
export const documentShare = (doc: TDoc): IShareRequest => ({
	body: JSON.stringify(doc),
	title: doc.name,
	of: doc.id,
});

/** A pattern to share: the end of its long link, which the site keeps as it is. */
export const patternShare = (picture: IPatternPicture, title: string): IShareRequest => ({
	body: JSON.stringify({ link: patternToLink(picture) }),
	title,
	of: patternSourceOf(picture),
});

/** Share something: a public snapshot for `seconds` (0: permanent), listed in this browser with its key. */
export const shareIt = async (
	kind: TShareKind,
	{ body, title, of }: IShareRequest,
	seconds: number,
): Promise<ISharedLink> => {
	let response: Response;

	try {
		response = await fetch(`${SHARE_KINDS[kind].api}?expiresIn=${seconds}`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body,
		});
	} catch {
		throw new ShareError(OFFLINE);
	}

	if (!response.ok) {
		throw new ShareError(await errorOf(response), { isPaused: response.status === 503 });
	}

	const shared = (await response.json()) as Omit<ISharedLink, "title" | "kind">;
	const link: ISharedLink = { ...shared, kind, title, of, sharedAt: new Date().toISOString() };
	saveLinks([link, ...stillShared(useSharedLinks.getState().links)]);

	return link;
};

/** Stop sharing a link early: deleted with its key (gone everywhere within a minute). */
export const stopSharing = async (link: ISharedLink) => {
	const response = await fetch(`${SHARE_KINDS[link.kind].api}/${link.id}`, {
		method: "DELETE",
		headers: { Authorization: `Bearer ${link.deleteKey}` },
	}).catch(() => null);

	if (!response) {
		throw new ShareError(OFFLINE);
	}

	if (!response.ok && response.status !== 404) {
		throw new ShareError(await errorOf(response));
	}

	saveLinks(useSharedLinks.getState().links.filter((each) => each.id !== link.id));
};

/** How long a new link may take to reach every part of the world (KV's eventual consistency). */
const ARRIVING_SECONDS = 60;

/** How often a link that isn't here yet is asked again, in milliseconds. */
export const TRY_AGAIN_MS = 4000;

/**
 * A link this browser didn't just share is asked this many times at most: a mistyped or expired
 * one says so in seconds, not after a minute of asking the site every few seconds.
 */
export const MOST_TRIES = 4;

/**
 * The seconds left to keep asking for a link that wasn't there after `tries` tries, since
 * `started` (ms), or null to give up.
 */
export const secondsLeftToTry = (
	tries: number,
	started: number,
	waitsTheMinute: boolean,
	now = Date.now(),
): number | null => {
	const secondsLeft = waitsTheMinute
		? ARRIVING_SECONDS - Math.round((now - started) / 1000)
		: ((MOST_TRIES - tries) * TRY_AGAIN_MS) / 1000;

	return secondsLeft > 0 ? secondsLeft : null;
};

/** Whether this browser shared what has this id (so its link may just be arriving). */
export const sharedFromHere = (id: string) =>
	useSharedLinks.getState().links.some((link) => link.id === id);

/**
 * A share's text, from this site only, with when its link expires (null: kept permanently). A link
 * shared moments ago may not have reached this part of the world yet: it's asked again every few
 * seconds, `onWaiting` told each time, for up to a minute when this browser shared it, else
 * MOST_TRIES times, before giving up.
 */
const fetchShared = async (
	kind: TShareKind,
	id: string,
	onWaiting?: (secondsLeft: number) => void,
): Promise<{ text: string; expiresAt: string | null }> => {
	const started = Date.now();
	const waitsTheMinute = sharedFromHere(id);

	for (let tries = 1; ; tries++) {
		let response: Response;

		try {
			response = await fetch(`${SHARE_KINDS[kind].api}/${encodeURIComponent(id)}`, {
				cache: "no-store",
			});
		} catch {
			throw new ShareError(OFFLINE);
		}

		if (response.ok) {
			return { text: await response.text(), expiresAt: response.headers.get(EXPIRES_HEADER) };
		}

		const secondsLeft = secondsLeftToTry(tries, started, waitsTheMinute);

		if (response.status !== 404 || secondsLeft === null) {
			throw new ShareError(await errorOf(response));
		}

		onWaiting?.(secondsLeft);
		await new Promise((resolve) => setTimeout(resolve, TRY_AGAIN_MS));
	}
};

/**
 * A shared document, read as the editor reads any document and given an id of its own, so
 * opening someone's link never touches a document kept here under the same id.
 */
export const fetchSharedDoc = async (
	id: string,
	onWaiting?: (secondsLeft: number) => void,
): Promise<{ doc: TDoc; expiresAt: string | null }> => {
	const { text, expiresAt } = await fetchShared("document", id, onWaiting);
	let doc: TDoc | null = null;

	try {
		doc = repairDoc(JSON.parse(text));
	} catch {
		// Read below as unreadable.
	}

	if (!doc) {
		throw new ShareError("What the link holds isn't a document this app can read.");
	}

	return { doc: { ...doc, id: newId() }, expiresAt };
};

/** A shared pattern, read as a long link is (`patternFromLink()`), sized as `fallback` where it says nothing. */
export const fetchSharedPattern = async (
	id: string,
	fallback: IPatternPicture,
	onWaiting?: (secondsLeft: number) => void,
): Promise<{ picture: IPatternPicture; expiresAt: string | null }> => {
	const { text, expiresAt } = await fetchShared("pattern", id, onWaiting);
	const picture = patternFromLink(text, fallback);

	if (!picture) {
		throw new ShareError("What the link holds isn't a pattern this app can read.");
	}

	return { picture, expiresAt };
};
