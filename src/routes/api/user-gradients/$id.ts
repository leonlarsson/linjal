import { createFileRoute } from "@tanstack/react-router";

import { GRADIENTS_CAN_BE_SHARED } from "#/lib/app";
import { NOT_THERE, shareItemHandlers } from "#/server/shareRoutes";

import { env } from "cloudflare:workers";

// A shared gradient, as the end of its long link: GET it, or DELETE it with its key.
export const Route = createFileRoute("/api/user-gradients/$id")({
	server: {
		handlers: GRADIENTS_CAN_BE_SHARED
			? shareItemHandlers("gradient", () => ({ store: env.USER_PATTERNS }))
			: NOT_THERE,
	},
});
