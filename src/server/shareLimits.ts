import type { TShareKind } from "#/lib/shares";

/**
 * How big a share can be. A shared link is public and kept for up to 30 days, so it must not
 * be a cheap place to keep anything else. These limits apply only when sharing: documents kept
 * in a browser or opened from a file are never held to them. No Cloudflare imports here.
 */

/**
 * What's kept at most, as stored (JSON without spaces, or a pattern's link). A document: the
 * largest starter is under 3 MB, so any of them can be shared after changes; KV holds up to 25 MiB
 * a value. A pattern's link is a few hundred bytes, a grid's of twelve by twelve tiles each with
 * its own settings tens of kilobytes; one kept permanently must stay small.
 */
export const MOST_SHARED_BYTES: Record<TShareKind, number> = {
	document: 5_000_000,
	pattern: 100_000,
};

/** More than this isn't read at all: what's sent with spaces and line breaks is larger. */
export const MOST_SENT_BYTES: Record<TShareKind, number> = {
	document: 10_000_000,
	pattern: 200_000,
};

/** The size of a text in bytes, as kept (UTF-8). */
export const bytesOf = (text: string) => new TextEncoder().encode(text).length;

/** A size in words: "519 kB", "1.5 MB". */
export const sizeInWords = (bytes: number) =>
	bytes >= 1_000_000
		? `${(bytes / 1_000_000).toLocaleString("en", { maximumFractionDigits: 1 })} MB`
		: `${Math.ceil(bytes / 1000).toLocaleString("en")} kB`;
