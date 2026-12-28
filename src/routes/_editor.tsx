import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "#/ui/shell/AppShell";
import { EditorErrorScreen } from "#/ui/shell/EditorErrorScreen";

// The editor, for its own address and the links it opens (/template/<id>, /d/<id>): one route
// around them all, so going from a link back to / (Edit a copy, Close) leaves the editor as it is
// instead of starting it over. It draws on a canvas and keeps its documents in the browser:
// nothing to render on a server. It's `data-only` all the same, so the server sends its routes'
// heads (a shared document's link says what it is, and isn't indexed); none of them loads data.
export const Route = createFileRoute("/_editor")({
	ssr: "data-only",
	component: EditorPage,
	errorComponent: EditorErrorScreen,
});

function EditorPage() {
	return <AppShell />;
}
