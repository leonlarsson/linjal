import { createFileRoute } from "@tanstack/react-router";

import { APP_NAME } from "#/lib/app";
import { PatternPage } from "#/ui/PatternPage";

// The pattern generator as a page of its own, for someone who wants a background and nothing
// else. Drawn on a canvas from what the link holds: nothing to render on a server.
export const Route = createFileRoute("/patterns")({
	ssr: false,
	head: () => ({ meta: [{ title: `Patterns · ${APP_NAME}` }] }),
	component: PatternsRoute,
});

function PatternsRoute() {
	return <PatternPage />;
}
