import { createFileRoute } from "@tanstack/react-router";

import { GRADIENTS_CAN_BE_SHARED } from "#/lib/app";
import { NOT_THERE, shareCollectionHandlers } from "#/server/shareRoutes";

import { env } from "cloudflare:workers";

// Share a gradient: POST { "link": "…" }.
// GET says how.
// They're kept beside the patterns, and count with those towards the most there can be in a minute.
export const Route = createFileRoute("/api/user-gradients/")({
	server: {
		handlers: GRADIENTS_CAN_BE_SHARED
			? shareCollectionHandlers("gradient", () => ({
					store: env.USER_PATTERNS,
					uploads: env.USER_PATTERN_UPLOADS,
					sharingDisabled: env.SHARING_DISABLED,
				}))
			: NOT_THERE,
	},
});
