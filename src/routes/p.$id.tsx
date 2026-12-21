import { createFileRoute, redirect } from "@tanstack/react-router";

import { isShareId, sharedLinkHead } from "#/lib/shares";
import { PatternPage } from "#/ui/PatternPage";

// A pattern shared by short link: /p/<id>, the patterns page opening on it. Documents were
// shared here for a while, with longer ids: those go on to /d/<id>, where documents open now.
// Never offered to search engines: what's shared by link is the sharer's, not the site's.
export const Route = createFileRoute("/p/$id")({
	// Its page is made in the browser; `data-only` so the server still sends its head (what it is,
	// and not to index it) and redirects an old document link.
	ssr: "data-only",
	beforeLoad: ({ params }) => {
		if (isShareId("document", params.id)) {
			throw redirect({ to: "/d/$id", params: { id: params.id }, replace: true });
		}
	},
	head: ({ params }) => sharedLinkHead("pattern", params.id),
	component: SharedPatternRoute,
});

function SharedPatternRoute() {
	const { id } = Route.useParams();
	return <PatternPage sharedId={id} />;
}
