import { createFileRoute, notFound } from "@tanstack/react-router";

import { GRADIENTS_CAN_BE_SHARED } from "#/lib/app";
import { sharedLinkHead } from "#/lib/shares";
import { SharedGradientPage } from "#/ui/gradients/home/SharedGradientPage";

// A gradient shared by short link: /g/<id>, opened to be looked at.
// Never offered to search engines: what's shared by link is the sharer's, not the site's.
export const Route = createFileRoute("/g/$id")({
	// It's drawn in the browser; `data-only` so the server still sends its head.
	ssr: "data-only",
	beforeLoad: () => {
		if (!GRADIENTS_CAN_BE_SHARED) {
			throw notFound();
		}
	},
	head: ({ params }) => sharedLinkHead("gradient", params.id),
	component: SharedGradientRoute,
});

function SharedGradientRoute() {
	const { id } = Route.useParams();

	return <SharedGradientPage key={id} id={id} />;
}
