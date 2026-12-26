import { createFileRoute } from "@tanstack/react-router";

import { PIXELS_PREVIEW_IMAGE, pageHead } from "#/lib/head";

// The editor with the pixel tools in hand (the editor itself is the route around it, `_editor.tsx`).
// With nothing open it begins an empty picture, so a link to it is a place to draw.
export const Route = createFileRoute("/_editor/editor_/pixels")({
	head: () =>
		pageHead({
			title: "Pixel art editor",
			description:
				"Draw and animate pixel art in your browser. Pencils, brushes, layers, frames and light, and hundreds of trees, houses and things to build a scene from. Export PNG, GIF, sprite sheets and video.",
			path: "/editor/pixels",
			image: PIXELS_PREVIEW_IMAGE,
		}),
});
