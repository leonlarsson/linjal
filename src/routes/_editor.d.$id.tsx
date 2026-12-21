import { createFileRoute } from "@tanstack/react-router";

import { sharedLinkHead } from "#/lib/shares";

// A document shared by link: /d/<id>. The editor around it reads the document from the site and
// opens it to be looked at, and the address stays this link until it's edited or closed
// (`editor/linkArrival.ts`). Never offered to search engines: what's shared by link is the
// sharer's, not the site's. Documents were shared at /p/<id> for a while; those go on to here
// (`routes/p.$id.tsx`).
export const Route = createFileRoute("/_editor/d/$id")({
	// Its link preview says what it is, never its name (`sharedLinkHead()`); the page shows it.
	head: ({ params }) => sharedLinkHead("document", params.id),
});
