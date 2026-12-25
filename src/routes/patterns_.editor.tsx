import { createFileRoute } from "@tanstack/react-router";

import { PATTERN_KIND_PAGES } from "#/doc/patternPages";
import { pageHead, patternsHead } from "#/lib/head";
import { PatternErrorScreen } from "#/ui/PatternErrorScreen";
import { PatternPage } from "#/ui/PatternPage";

// The pattern generator, for someone who wants a background and nothing else. It's drawn on a
// canvas in the browser: `data-only`, so the server sends its head and no more. The address to
// know it by is the start page's (`patterns.tsx`), which leads here.
export const Route = createFileRoute("/patterns_/editor")({
	ssr: "data-only",
	head: () => pageHead(patternsHead(Object.keys(PATTERN_KIND_PAGES).length)),
	component: GeneratorRoute,
	errorComponent: PatternErrorScreen,
});

function GeneratorRoute() {
	return <PatternPage />;
}
