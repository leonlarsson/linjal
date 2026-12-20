import { create } from "zustand";

import { newId } from "#/doc/ids";
import { repairDoc } from "#/doc/repair";
import type { TDoc } from "#/doc/schema";
import { APP_NAME } from "#/lib/app";
import { keepOnHotReload } from "#/lib/hot";

/**
 * Documents shared by link, in the browser: sharing one (a public snapshot on the site's
 * servers, kept until it expires), the links this browser shared with the keys that stop them,
 * and reading a shared document back, waiting out the minute a new link can take to reach
 * everywhere.
 */

/** How long a shared document can be kept, as offered: seconds and words. */
export const SHARE_EXPIRIES = [
	{ seconds: 3600, label: "1 hour" },
	{ seconds: 86_400, label: "1 day" },
	{ seconds: 604_800, label: "7 days" },
	{ seconds: 2_592_000, label: "30 days" },
] as const;

/** Shares default to a week. */
export const SHARE_DEFAULT_SECONDS = 604_800;

/** A link this browser shared, with the key that stops it. */
export interface ISharedLink {
	id: string;
	title: string;
	url: string;
	jsonUrl: string;
	expiresAt: string;
	deleteKey: string;
}

/** Under the app's name, so Delete everything empties it too. */
const KEY = `${APP_NAME.toLowerCase()}:shared-links`;

const stillShared = (links: readonly ISharedLink[]) =>
	links.filter((link) => Date.parse(link.expiresAt) > Date.now());

const loadLinks = (): ISharedLink[] => {
	try {
		const stored = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
		return Array.isArray(stored) ? stillShared(stored as ISharedLink[]) : [];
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
		links: typeof localStorage === "undefined" ? [] : loadLinks(),
	})),
);

/** Why sharing or reading a shared document didn't work, in words. */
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

/** Share a document: a public snapshot for `seconds`, listed in this browser with its key. */
export const shareDoc = async (doc: TDoc, seconds: number): Promise<ISharedLink> => {
	let response: Response;
	try {
		response = await fetch(`/api/user-docs?expiresIn=${seconds}`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(doc),
		});
	} catch {
		throw new ShareError(OFFLINE);
	}
	if (!response.ok) {
		throw new ShareError(await errorOf(response), { isPaused: response.status === 503 });
	}
	const shared = (await response.json()) as Omit<ISharedLink, "title">;
	const link: ISharedLink = { ...shared, title: doc.name };
	saveLinks([link, ...stillShared(useSharedLinks.getState().links)]);
	return link;
};

/** Stop sharing a link early: deleted with its key (gone everywhere within a minute). */
export const stopSharing = async (link: ISharedLink) => {
	const response = await fetch(`/api/user-docs/${link.id}`, {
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

/** Whether this browser shared the document with this id (so its link may just be arriving). */
export const sharedFromHere = (id: string) =>
	useSharedLinks.getState().links.some((link) => link.id === id);

/**
 * A shared document, from this site only, read as the editor reads any document and given an id
 * of its own (with when its link expires, as the site says), so opening someone's link never touches a document kept here under the same id. A
 * link shared moments ago may not have reached this part of the world yet: it's asked again
 * every few seconds, `onWaiting` told each time, for up to a minute when this browser shared it,
 * else MOST_TRIES times, before giving up.
 */
export const fetchSharedDoc = async (
	id: string,
	onWaiting?: (secondsLeft: number) => void,
): Promise<{ doc: TDoc; expiresAt: string | null }> => {
	const started = Date.now();
	const waitsTheMinute = sharedFromHere(id);
	for (let tries = 1; ; tries++) {
		let response: Response;
		try {
			response = await fetch(`/api/user-docs/${id}`, { cache: "no-store" });
		} catch {
			throw new ShareError(OFFLINE);
		}
		if (response.ok) {
			let doc: TDoc | null = null;
			try {
				doc = repairDoc(await response.json());
			} catch {
				// Read below as unreadable.
			}
			if (!doc) {
				throw new ShareError("What the link holds isn't a document this app can read.");
			}
			return {
				doc: { ...doc, id: newId() },
				expiresAt: response.headers.get("X-Doc-Expires"),
			};
		}
		const secondsLeft = secondsLeftToTry(tries, started, waitsTheMinute);
		if (response.status !== 404 || secondsLeft === null) {
			throw new ShareError(await errorOf(response));
		}
		onWaiting?.(secondsLeft);
		await new Promise((resolve) => setTimeout(resolve, TRY_AGAIN_MS));
	}
};
