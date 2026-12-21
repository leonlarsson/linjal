import { createFileRoute } from "@tanstack/react-router";

import { sharedLinkHead } from "#/lib/shares";

import { sharedTitleOf } from "./-sharedLink";

// A document shared by link: /d/<id>. The editor around it reads the document from the site and
// opens it to be looked at, and the address stays this link until it's edited or closed
// (`editor/linkArrival.ts`). Never offered to search engines: what's shared by link is the
// sharer's, not the site's. Documents were shared at /p/<id> for a while; those go on to here
// (`routes/p.$id.tsx`).
export const Route = createFileRoute("/_editor/d/$id")({
	// Run on the server as the page is sent (the editor's route is `data-only`), so a link
	// preview shows the document's name.
	loader: ({ params }) => sharedTitleOf("document", params.id),
	head: ({ params, loaderData }) => sharedLinkHead("document", params.id, loaderData ?? null),
});
