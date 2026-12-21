import { createFileRoute } from "@tanstack/react-router";

import { shareItemHandlers } from "#/server/shareRoutes";

import { env } from "cloudflare:workers";

// A shared pattern, as the end of its long link: GET it, or DELETE it with its key
// (Authorization: Bearer <key>).
export const Route = createFileRoute("/api/user-patterns/$id")({
	server: {
		handlers: shareItemHandlers("pattern", () => ({ store: env.USER_PATTERNS })),
	},
});
