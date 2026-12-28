import { createFileRoute } from "@tanstack/react-router";

import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import { PATTERN_EDITOR_PREVIEW_IMAGE, pageHead, patternsHead } from "#/lib/head";

// The pattern editor, which `_making.tsx` draws.
// The address to know it by is the start page's (`_patterns.patterns.tsx`), which leads here.
export const Route = createFileRoute("/_making/patterns_/editor")({
	head: () =>
		pageHead({
			...patternsHead(Object.keys(PATTERN_KIND_PAGES).length, "Pattern editor"),
			path: "/patterns/editor",
			knownAs: "/patterns",
			image: PATTERN_EDITOR_PREVIEW_IMAGE,
		}),
});
