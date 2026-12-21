import { createFileRoute } from "@tanstack/react-router";

import { shareCollectionHandlers } from "#/server/shareRoutes";

import { env } from "cloudflare:workers";

// Share a document: POST it as JSON, get back a public link that expires. GET says how.
export const Route = createFileRoute("/api/user-docs/")({
	server: {
		handlers: shareCollectionHandlers("document", () => ({
			store: env.USER_DOCS,
			uploads: env.USER_DOC_UPLOADS,
			sharingDisabled: env.SHARING_DISABLED,
		})),
	},
});
