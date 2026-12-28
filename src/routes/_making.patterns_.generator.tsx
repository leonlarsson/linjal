import { createFileRoute } from "@tanstack/react-router";

import { PATTERN_KIND_PAGES } from "#/doc/patterns/pages";
import { GENERATOR_PREVIEW_IMAGE, pageHead, patternsHead } from "#/lib/head";

// The pattern generator, which `_making.tsx` draws: for someone who wants a background and nothing
// else. The address to know it by is the start page's (`_patterns.patterns.tsx`), which leads here.
export const Route = createFileRoute("/_making/patterns_/generator")({
	head: () => ({
		...pageHead({
			...patternsHead(Object.keys(PATTERN_KIND_PAGES).length),
			path: "/patterns/generator",
			knownAs: "/patterns",
			image: GENERATOR_PREVIEW_IMAGE,
		}),
	}),
});
