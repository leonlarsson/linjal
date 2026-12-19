import { createFileRoute } from "@tanstack/react-router";

import { APP_DESCRIPTION } from "#/lib/app";
import { pageHead } from "#/lib/head";
import { AppShell } from "#/ui/AppShell";

// The editor draws on a canvas and keeps its document in the browser: nothing to render on a server.
export const Route = createFileRoute("/")({
	ssr: false,
	head: () => pageHead({ description: APP_DESCRIPTION, path: "/" }),
	component: EditorPage,
});

function EditorPage() {
	return <AppShell />;
}
