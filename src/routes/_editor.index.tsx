import { createFileRoute } from "@tanstack/react-router";

import { APP_DESCRIPTION } from "#/lib/app";
import { pageHead } from "#/lib/head";

// The editor's own address (the editor itself is the route around it, `_editor.tsx`).
export const Route = createFileRoute("/_editor/")({
	head: () => pageHead({ description: APP_DESCRIPTION, path: "/" }),
});
