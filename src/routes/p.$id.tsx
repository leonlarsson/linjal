import { createFileRoute } from "@tanstack/react-router";

import { sharedLinkHead } from "#/lib/shares";
import { PatternPage } from "#/ui/patterns/page/PatternPage";

// A pattern shared by short link: /p/<id>, opened to be looked at (`SharedPatternView`).
// Never offered to search engines: what's shared by link is the sharer's, not the site's.
export const Route = createFileRoute("/p/$id")({
	// Its page is made in the browser; `data-only` so the server still sends its head (what it is,
	// and not to index it).
	ssr: "data-only",
	head: ({ params }) => sharedLinkHead("pattern", params.id),
	component: SharedPatternRoute,
});

function SharedPatternRoute() {
	const { id } = Route.useParams();

	return <PatternPage sharedId={id} />;
}
