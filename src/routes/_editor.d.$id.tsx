import { createFileRoute } from "@tanstack/react-router";

import { APP_NAME } from "#/lib/app";

// A document shared by link: /d/<id>. The editor around it reads the document from the site and
// opens it to be looked at, and the address stays this link until it's edited or closed
// (`editor/linkArrival.ts`). Never offered to search engines: what's shared by link is the
// sharer's, not the site's. Documents were shared at /p/<id> for a while; those go on to here
// (`routes/p.$id.tsx`).
export const Route = createFileRoute("/_editor/d/$id")({
	head: () => ({
		meta: [
			{ title: `Shared document · ${APP_NAME}` },
			{ name: "robots", content: "noindex, nofollow" },
		],
	}),
});
