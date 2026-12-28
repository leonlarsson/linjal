import { createFileRoute } from "@tanstack/react-router";

import { shareCollectionHandlers } from "#/server/shareRoutes";

import { env } from "cloudflare:workers";

// Share a pattern: POST { "link".
// GET says how.
export const Route = createFileRoute("/api/user-patterns/")({
	server: {
		handlers: shareCollectionHandlers("pattern", () => ({
			store: env.USER_PATTERNS,
			uploads: env.USER_PATTERN_UPLOADS,
			sharingDisabled: env.SHARING_DISABLED,
		})),
	},
});
