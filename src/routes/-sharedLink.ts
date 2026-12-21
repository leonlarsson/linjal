import { createServerFn } from "@tanstack/react-start";

import { isShareId, type TShareKind } from "#/lib/shares";
import { readShare } from "#/server/shares";

import { env } from "cloudflare:workers";

/**
 * A share's name, from its metadata, for the head of its page: read on the server as the page is
 * sent, so a link preview (which runs no script) shows it. Null when it isn't there, or anything
 * goes wrong: the page then says what kind it is, and opens as ever.
 */
export const readSharedTitle = createServerFn({ method: "GET" })
	.validator((data: { kind: TShareKind; id: string }) => data)
	.handler(async ({ data }): Promise<string | null> => {
		const store = data.kind === "document" ? env.USER_DOCS : env.USER_PATTERNS;
		if (!store || !isShareId(data.kind, data.id)) {
			return null;
		}
		try {
			return (await readShare(store, data.kind, data.id))?.metadata?.title ?? null;
		} catch {
			return null;
		}
	});

/** The loader of a share link's route: its name, or null, never a failure that stops the page. */
export const sharedTitleOf = (kind: TShareKind, id: string) =>
	readSharedTitle({ data: { kind, id } }).catch(() => null);
