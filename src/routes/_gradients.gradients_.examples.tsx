import { createFileRoute } from "@tanstack/react-router";

import { gradientExamplesHead } from "#/lib/head";
import type { IGradientsSearch } from "#/ui/gradients/home/useGradientsWall";

// All the ready-made gradients: their start page with every one out, which `_gradients.tsx` draws.
export const Route = createFileRoute("/_gradients/gradients_/examples")({
	validateSearch: ({ look, q }: Record<string, unknown>): IGradientsSearch => ({
		look: look ? String(look) : undefined,
		q: q === undefined || q === "" ? undefined : String(q),
	}),
	head: gradientExamplesHead,
});
