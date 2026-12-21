import { createFileRoute } from "@tanstack/react-router";

import { shareItemHandlers } from "#/server/shareRoutes";

import { env } from "cloudflare:workers";

// A shared document as JSON: GET it, or DELETE it with its key (Authorization: Bearer <key>).
export const Route = createFileRoute("/api/user-docs/$id")({
	server: {
		handlers: shareItemHandlers("document", () => ({ store: env.USER_DOCS })),
	},
});
