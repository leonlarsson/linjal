import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "#/ui/shell/AppShell";
import { EditorErrorScreen } from "#/ui/shell/EditorErrorScreen";

// The editor, for its own address and the links it opens: one route around them all.
// So going from a link back to / leaves the editor as it is instead of starting it over.
// It draws on a canvas and keeps its documents in the browser: nothing to render on a server.
export const Route = createFileRoute("/_editor")({
	ssr: "data-only",
	component: EditorPage,
	errorComponent: EditorErrorScreen,
});

function EditorPage() {
	return <AppShell />;
}
