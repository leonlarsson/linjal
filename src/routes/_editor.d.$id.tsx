import { createFileRoute } from "@tanstack/react-router";

import { sharedLinkHead } from "#/lib/shares";

// A document shared by link: /d/<id>.
export const Route = createFileRoute("/_editor/d/$id")({
	// Its link preview says what it is, never its name (`sharedLinkHead()`); the page shows it.
	head: ({ params }) => sharedLinkHead("document", params.id),
});
