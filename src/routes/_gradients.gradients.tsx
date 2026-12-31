import { createFileRoute } from "@tanstack/react-router";

import { GRADIENT_SHAPES } from "#/doc/gradients/gradientSchema";
import { gradientsHead } from "#/lib/head";

// The gradients' start page, which `_gradients.tsx` draws.
export const Route = createFileRoute("/_gradients/gradients")({
	head: () => gradientsHead(GRADIENT_SHAPES.length),
});
