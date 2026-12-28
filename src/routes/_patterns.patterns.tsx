import { createFileRoute } from "@tanstack/react-router";

import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import { pageHead, patternsHead } from "#/lib/head";

// The patterns' start page, which `_patterns.tsx` draws.
export const Route = createFileRoute("/_patterns/patterns")({
	head: () => pageHead(patternsHead(Object.keys(PATTERN_KIND_PAGES).length)),
});
