import { createFileRoute } from "@tanstack/react-router";

import { EDITOR_PREVIEW_IMAGE, pageHead } from "#/lib/head";

// The editor with the document that's open (the editor itself is the route around it, `_editor.tsx`).
// With none open it goes on to the start page, so the address to know both by is the start page's.
export const Route = createFileRoute("/_editor/editor")({
	head: () =>
		pageHead({
			title: "SVG editor and animator",
			description:
				"Open an SVG or draw from scratch, animate it with keyframes, and export SVG, animated SVG, PNG, GIF or video. Free, in your browser.",
			path: "/editor",
			knownAs: "/",
			image: EDITOR_PREVIEW_IMAGE,
		}),
});
