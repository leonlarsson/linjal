import { createFileRoute } from "@tanstack/react-router";

import { PATTERNS_CRUMB, PATTERNS_PREVIEW_IMAGE, pageHead } from "#/lib/head";
import type { IExamplesSearch } from "#/ui/patternsHome/useExamplesWall";

// All the examples: the patterns' start page with every one of them out, which `_patterns.tsx` draws.
export const Route = createFileRoute("/_patterns/patterns_/examples/")({
	validateSearch: ({ family, moving, q }: Record<string, unknown>): IExamplesSearch => ({
		family: family ? String(family) : undefined,
		moving: moving ? true : undefined,
		q: q === undefined || q === "" ? undefined : String(q),
	}),
	head: () =>
		pageHead({
			title: "Pattern examples",
			description:
				"Patterns to start from, still and moving, by kind and color: pick one, change it and save it as PNG, SVG, GIF or video. Free, in the browser.",
			path: "/patterns/examples",
			crumbs: [PATTERNS_CRUMB, { name: "Examples", path: "/patterns/examples" }],
			image: PATTERNS_PREVIEW_IMAGE,
		}),
});
