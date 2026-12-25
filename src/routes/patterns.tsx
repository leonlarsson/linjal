import { createFileRoute } from "@tanstack/react-router";

import { PATTERNS_PREVIEW_IMAGE, pageHead } from "#/lib/head";
import { PatternErrorScreen } from "#/ui/PatternErrorScreen";
import { PatternPage } from "#/ui/PatternPage";

// The pattern generator as a page of its own, for someone who wants a background and nothing
// else. It's drawn on a canvas in the browser: `data-only`, so the server sends its head and no
// more. The page about each kind is beside it (`patterns_.$kind.tsx`), not inside it.
export const Route = createFileRoute("/patterns")({
	ssr: "data-only",
	head: () =>
		pageHead({
			title: "Pattern generator",
			description:
				"Make a background or wallpaper in seconds: triangles, shards, waves, halftone dots and more, in your colors and any size. Free, in the browser, saved as PNG or SVG.",
			path: "/patterns",
			image: PATTERNS_PREVIEW_IMAGE,
		}),
	component: PatternsRoute,
	errorComponent: PatternErrorScreen,
});

function PatternsRoute() {
	return <PatternPage />;
}
