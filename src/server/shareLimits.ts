import type { TShareKind } from "#/lib/shares";

/**
 * How big a share can be.
 * A shared link is public and kept for up to 30 days.
 * So it must not be a cheap place to keep anything else.
 */

/**
 * What's kept at most, as stored (JSON without spaces, or a pattern's or a gradient's link).
 * A document: the largest starter is under 3 MB, so any of them can be shared after changes.
 * KV holds up to 25 MiB a value.
 */
export const MOST_SHARED_BYTES: Record<TShareKind, number> = {
	document: 5_000_000,
	pattern: 100_000,
	gradient: 100_000,
};

/** More than this isn't read at all: what's sent with spaces and line breaks is larger. */
export const MOST_SENT_BYTES: Record<TShareKind, number> = {
	document: 10_000_000,
	pattern: 200_000,
	gradient: 200_000,
};

/** The size of a text in bytes, as kept (UTF-8). */
export const bytesOf = (text: string) => new TextEncoder().encode(text).length;
