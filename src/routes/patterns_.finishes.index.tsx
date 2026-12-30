import { createFileRoute } from "@tanstack/react-router";

import { FINISHES_ADDRESS } from "#/doc/finishes/finishPages";
import { FINISHES_CRUMB, FINISHES_PREVIEW_IMAGE, PATTERNS_CRUMB, pageHead } from "#/lib/head";
import { FinishesPage } from "#/ui/patterns/examples/FinishesPage";

// Every finish there is, each a link to its page.
export const Route = createFileRoute("/patterns_/finishes/")({
	head: () =>
		pageHead({
			title: "Pattern finishes",
			description:
				"ASCII, ribbed glass, dither, pixels, halftone, grain, folded paper and more, over any pattern, still or moving. Free, saved as PNG, SVG, GIF or video.",
			path: FINISHES_ADDRESS,
			crumbs: [PATTERNS_CRUMB, FINISHES_CRUMB],
			image: FINISHES_PREVIEW_IMAGE,
		}),
	component: FinishesPage,
});
