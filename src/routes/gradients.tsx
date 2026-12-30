import { createFileRoute } from "@tanstack/react-router";

import { GRADIENT_SHAPES } from "#/doc/gradients/gradientSchema";
import { anyHero } from "#/editor/gradients/heroGradients";
import { gradientsHead } from "#/lib/head";
import { GradientsHome } from "#/ui/gradients/home/GradientsHome";

// The gradients' start page: one to pull right there, and all the ready-made ones.
// Which one it opens on is picked here, so the server and the browser have the same.
export const Route = createFileRoute("/gradients")({
	loader: () => ({ hero: anyHero() }),
	shouldReload: ({ cause }) => cause !== "stay",
	head: () => gradientsHead(GRADIENT_SHAPES.length),
	component: GradientsRoute,
});

function GradientsRoute() {
	const { hero } = Route.useLoaderData();

	return <GradientsHome hero={hero} />;
}
