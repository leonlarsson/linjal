import { createFileRoute } from "@tanstack/react-router";

import { NAMES_PREVIEW_IMAGE, pageHead } from "#/lib/head";
import { PatternPage } from "#/ui/PatternPage";

// The patterns page opened ready for a word, on that word's own picture. The word is only ever after the `#`, so the server
// never has it, and what the page says about itself is the same for all of them.
export const Route = createFileRoute("/name")({
	ssr: false,
	head: () =>
		pageHead({
			title: "Turn your name into art",
			description:
				"Type a name or any word and get a picture made of it, always the same for that word. Save it as a phone or desktop wallpaper, a post or a looping video. Free, in the browser.",
			path: "/name",
			image: NAMES_PREVIEW_IMAGE,
		}),
	component: NameRoute,
});

function NameRoute() {
	return <PatternPage address="/name" />;
}
