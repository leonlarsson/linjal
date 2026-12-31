import { createFileRoute } from "@tanstack/react-router";

import { GRADIENTS_CAN_BE_SHARED } from "#/lib/app";
import { sharedPictureAnswer } from "#/server/sharedPicture";
import { NOT_THERE } from "#/server/shareRoutes";

import { env } from "cloudflare:workers";

// What a link to a shared gradient is previewed with.
export const Route = createFileRoute("/g/$id_/picture")({
	server: {
		handlers: GRADIENTS_CAN_BE_SHARED
			? { GET: ({ params }) => sharedPictureAnswer(params.id, env.USER_PATTERNS) }
			: NOT_THERE,
	},
});
