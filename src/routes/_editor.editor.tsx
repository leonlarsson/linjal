import { createFileRoute } from "@tanstack/react-router";

import { APP_DESCRIPTION } from "#/lib/app";
import { EDITOR_PREVIEW_IMAGE, pageHead } from "#/lib/head";

// The editor with the document that's open (the editor itself is the route around it,
// `_editor.tsx`). With none open it goes on to the start page, so the address to know both by is
// the start page's.
export const Route = createFileRoute("/_editor/editor")({
	head: () => pageHead({ description: APP_DESCRIPTION, path: "/", image: EDITOR_PREVIEW_IMAGE }),
});
