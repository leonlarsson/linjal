import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "#/ui/AppShell";

// The editor, for its own address and the links it opens (/template/<id>, /d/<id>): one route
// around them all, so going from a link back to / (Edit a copy, Close) leaves the editor as it is
// instead of starting it over. It draws on a canvas and keeps its documents in the browser:
// nothing to render on a server.
export const Route = createFileRoute("/_editor")({
	ssr: false,
	component: EditorPage,
});

function EditorPage() {
	return <AppShell />;
}
