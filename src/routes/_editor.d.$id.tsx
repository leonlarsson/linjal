import { createFileRoute } from "@tanstack/react-router";

import { sharedLinkHead } from "#/lib/shares";

// A document shared by link: /d/<id>. The editor around it reads the document from the site and
// opens it to be looked at, and the address stays this link until it's edited or closed
// (`editor/linkArrival.ts`). Never offered to search engines: what's shared by link is the
// sharer's, not the site's. Documents were shared at /p/<id> for a while; those go on to here
// (`routes/p.$id.tsx`).
export const Route = createFileRoute("/_editor/d/$id")({
	// Its link preview never names it: a document's name is whatever the sharer typed, and would
	// read as the site's own words. The preview says what it is; the page shows its name.
	head: ({ params }) => sharedLinkHead("document", params.id, null),
});
