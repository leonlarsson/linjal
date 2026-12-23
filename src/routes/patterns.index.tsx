import { createFileRoute } from "@tanstack/react-router";

import { PATTERNS_PREVIEW_IMAGE, pageHead } from "#/lib/head";

// The pattern generator's own address (the page itself is the route around it, `patterns.tsx`).
export const Route = createFileRoute("/patterns/")({
	head: () =>
		pageHead({
			title: "Pattern generator",
			description:
				"Make a background or wallpaper in seconds: triangles, shards, waves, halftone dots and more, in your colors and any size. Free, in the browser, saved as PNG or SVG.",
			path: "/patterns",
			image: PATTERNS_PREVIEW_IMAGE,
		}),
});
