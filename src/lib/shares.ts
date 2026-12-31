/** What can be shared by link, and how. */

import { APP_NAME } from "./app";
import {
	EDITOR_PREVIEW_IMAGE,
	GENERATOR_PREVIEW_IMAGE,
	GRADIENTS_PREVIEW_IMAGE,
	type IPreviewImage,
	leftOutOfSearch,
	pageHead,
} from "./head";

export type TShareKind = "document" | "pattern" | "gradient";

/** How long a share is kept, as offered: seconds (0 is permanent) and words. */
interface IShareExpiry {
	seconds: number;
	label: string;
}

/** Permanent: no expiry. Offered for what's small: a pattern or a gradient. */
export const PERMANENT = 0;

const TIMED: IShareExpiry[] = [
	{ seconds: 3600, label: "1 hour" },
	{ seconds: 86_400, label: "1 day" },
	{ seconds: 604_800, label: "7 days" },
	{ seconds: 2_592_000, label: "30 days" },
];

export interface IShareKindInfo {
	noun: string;
	/** Where a share opens: `/<address>/<id>`. */
	address: "d" | "p" | "g";
	/** Where a share is posted, read and deleted. */
	api: string;
	/** Where its long link has it, for what's shared as the end of one. */
	longLinkAt?: string;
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
		address: "d",
		api: "/api/user-docs",
		idBytes: 16,
		expiries: TIMED,
		defaultSeconds: 604_800,
		programSeconds: 3600,
	},
	pattern: {
		noun: "pattern",
		address: "p",
		api: "/api/user-patterns",
		longLinkAt: "/patterns#",
		idBytes: 9,
		expiries: [...TIMED, { seconds: PERMANENT, label: "Permanent" }],
		defaultSeconds: PERMANENT,
		programSeconds: PERMANENT,
	},
	gradient: {
		noun: "gradient",
		address: "g",
		api: "/api/user-gradients",
		longLinkAt: "/gradients/editor#",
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

const LINK_WORDS: Record<TShareKind, { what: string; description: string; image: IPreviewImage }> =
	{
		document: {
			what: "document",
			image: EDITOR_PREVIEW_IMAGE,
			description:
				"A document shared by link, made in the editor for line, spline and dot art. Open it to look at it and export it, or edit a copy.",
		},
		pattern: {
			what: "pattern",
			// The patterns page's card, not the editor's: it opens on the patterns page.
			image: GENERATOR_PREVIEW_IMAGE,
			description:
				"A pattern shared by link, made with the pattern generator. Open it to look at it and export it as PNG or SVG, or open it in the generator.",
		},
		gradient: {
			what: "gradient",
			image: GRADIENTS_PREVIEW_IMAGE,
			description:
				"A gradient shared by link. Open it to look at it and export it as PNG, video or GIF, or open it in the editor.",
		},
	};

/** The size of the picture a shared gradient's link is previewed with. */
export const SHARED_PICTURE = { width: 600, height: 315 };

/** A gradient's own colors, which the server can paint; the others show their page's card. */
const imageOf = (kind: TShareKind, id: string): IPreviewImage =>
	kind === "gradient" && isShareId(kind, id)
		? {
				path: `/${SHARE_KINDS[kind].address}/${id}/picture`,
				size: SHARED_PICTURE,
				alt: "The gradient's colors, running into each other",
			}
		: LINK_WORDS[kind].image;

/**
 * A share link's page head: "A pattern shared on Linjal", what it is, and never indexed.
 * It names nothing in it: a document's name is whatever the sharer typed.
 * The page shows them.
 */
export const sharedLinkHead = (kind: TShareKind, id: string) => {
	const words = LINK_WORDS[kind];

	return leftOutOfSearch(
		pageHead({
			wholeTitle: `A ${words.what} shared on ${APP_NAME}`,
			description: words.description,
			image: imageOf(kind, id),
			path: `/${SHARE_KINDS[kind].address}/${id}`,
		}),
	);
};
