/**
 * What can be shared by link, and how: a **document** (the editor's, at `/d/<id>`) or a
 * **pattern** (the patterns page's, at `/p/<id>`). Both are kept on the site's servers under a
 * random id, public to anyone with the link until it expires, and stopped early with the key
 * that came with it. One set of code serves both, on the server (`server/shares.ts`) and in the
 * browser (`editor/shares.ts`, `ui/ShareDialog.tsx`); this is what they agree on. No React, no DOM.
 */

import { APP_NAME } from "./app";
import { pageHead, TITLE_SEPARATOR } from "./head";

export type TShareKind = "document" | "pattern";

/** How long a share is kept, as offered: seconds (0 is permanent) and words. */
export interface IShareExpiry {
	seconds: number;
	label: string;
}

/** Permanent: no expiry. Offered for patterns only, which are small. */
export const PERMANENT = 0;

const TIMED: IShareExpiry[] = [
	{ seconds: 3600, label: "1 hour" },
	{ seconds: 86_400, label: "1 day" },
	{ seconds: 604_800, label: "7 days" },
	{ seconds: 2_592_000, label: "30 days" },
];

export interface IShareKindInfo {
	/** The thing shared, in words: "document", "pattern". */
	noun: string;
	/**
	 * Whether its link preview may say its name: only where the server gives the name (a
	 * pattern's is its kind's), never a name someone typed (a document's), which could be
	 * anything and would read as the site's own words. The page itself still shows it.
	 */
	namesItsPreview: boolean;
	/** Where a share opens: `/<address>/<id>`. */
	address: "d" | "p";
	/** Where a share is posted, read and deleted. */
	api: string;
	/** Random bytes in an id, which is base64url: 16 makes 22 characters, 9 makes 12. */
	idBytes: number;
	expiries: IShareExpiry[];
	/** Picked first in the share dialog. */
	defaultSeconds: number;
	/** Kept for this long when a program posting one doesn't say. */
	programSeconds: number;
}

export const SHARE_KINDS: Record<TShareKind, IShareKindInfo> = {
	document: {
		noun: "document",
		namesItsPreview: false,
		address: "d",
		api: "/api/user-docs",
		idBytes: 16,
		expiries: TIMED,
		defaultSeconds: 604_800,
		programSeconds: 3600,
	},
	pattern: {
		noun: "pattern",
		namesItsPreview: true,
		address: "p",
		api: "/api/user-patterns",
		idBytes: 9,
		expiries: [...TIMED, { seconds: PERMANENT, label: "Permanent" }],
		defaultSeconds: PERMANENT,
		programSeconds: PERMANENT,
	},
};

/** How many characters an id of `kind` has (base64url, no padding). */
export const idLengthOf = (kind: TShareKind) => Math.ceil((SHARE_KINDS[kind].idBytes * 4) / 3);

/** Whether `id` could be an id of `kind`: base64url, its length. */
export const isShareId = (kind: TShareKind, id: string) =>
	new RegExp(`^[A-Za-z0-9_-]{${idLengthOf(kind)}}$`).test(id);

/** The header a share's expiry is sent in when it's read, absent when it's kept permanently. */
export const EXPIRES_HEADER = "X-Share-Expires";

/** What a link preview says of each kind, whatever its name. */
const LINK_WORDS: Record<TShareKind, { what: string; description: string }> = {
	document: {
		what: "drawing",
		description:
			"A drawing shared by link, made in the editor for line, spline and dot art. Open it to look at it, play it and export it, or edit a copy.",
	},
	pattern: {
		what: "pattern",
		description:
			"A pattern shared by link, made with the pattern generator. Open it to look at it and export it as PNG or SVG, or edit a copy.",
	},
};

/**
 * A share link's page head: "Peaks — a pattern shared on Linjal", its own name first (`title` from
 * the share's metadata, read on the server so a link preview has it) where its kind's names are
 * the server's, else "A drawing shared on Linjal"; what it is; never indexed.
 */
export const sharedLinkHead = (kind: TShareKind, id: string, title: string | null) => {
	const words = LINK_WORDS[kind];
	const name = SHARE_KINDS[kind].namesItsPreview ? title : null;
	const shared = `${words.what} shared on ${APP_NAME}`;
	const head = pageHead({
		wholeTitle: name ? `${name.slice(0, 80)}${TITLE_SEPARATOR}a ${shared}` : `A ${shared}`,
		description: words.description,
		path: `/${SHARE_KINDS[kind].address}/${id}`,
	});
	return { ...head, meta: [...head.meta, { name: "robots", content: "noindex, nofollow" }] };
};
