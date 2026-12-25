import { createFileRoute } from "@tanstack/react-router";

import { APP_DESCRIPTION } from "#/lib/app";
import { pageHead } from "#/lib/head";

// The start page (the editor itself, which draws it, is the route around it, `_editor.tsx`).
export const Route = createFileRoute("/_editor/")({
	head: () => pageHead({ description: APP_DESCRIPTION, path: "/" }),
});
