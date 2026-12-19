import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "#/lib/head";
import { PatternPage } from "#/ui/PatternPage";

// The pattern generator as a page of its own, for someone who wants a background and nothing
// else. Drawn on a canvas from what the link holds: nothing to render on a server.
export const Route = createFileRoute("/patterns")({
	ssr: false,
	head: () =>
		pageHead({
			title: "Pattern generator",
			description:
				"Make a background or wallpaper in seconds: triangles, shards, waves, halftone dots and more, in your colors and any size. Free, in the browser, saved as PNG or SVG.",
			path: "/patterns",
			image: {
				path: "/og-patterns.png",
				alt: "Linjal Patterns. A free background and wallpaper generator",
			},
		}),
	component: PatternsRoute,
});

function PatternsRoute() {
	return <PatternPage />;
}
