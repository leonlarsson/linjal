import { createFileRoute, redirect } from "@tanstack/react-router";

import { isShareId, sharedLinkHead } from "#/lib/shares";
import { PatternPage } from "#/ui/PatternPage";

import { sharedTitleOf } from "./-sharedLink";

// A pattern shared by short link: /p/<id>, the patterns page opening on it. Documents were
// shared here for a while, with longer ids: those go on to /d/<id>, where documents open now.
// Never offered to search engines: what's shared by link is the sharer's, not the site's.
export const Route = createFileRoute("/p/$id")({
	// Its page is made in the browser, but its loader runs on the server, so the head names it.
	ssr: "data-only",
	beforeLoad: ({ params }) => {
		if (isShareId("document", params.id)) {
			throw redirect({ to: "/d/$id", params: { id: params.id }, replace: true });
		}
	},
	loader: ({ params }) => sharedTitleOf("pattern", params.id),
	head: ({ params, loaderData }) => sharedLinkHead("pattern", params.id, loaderData ?? null),
	component: SharedPatternRoute,
});

function SharedPatternRoute() {
	const { id } = Route.useParams();
	return <PatternPage sharedId={id} />;
}
