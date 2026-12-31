import { createFileRoute, useMatch } from "@tanstack/react-router";

import { anyHero } from "#/editor/gradients/heroes";
import { GradientsHome } from "#/ui/gradients/home/GradientsHome";

// The gradients' start page: one to pull right there, and the ready-made ones.
// It's drawn here, round both its addresses, so going from one to the other leaves it as it is.
// Which one it opens on is picked here, so the server and the browser have the same.
export const Route = createFileRoute("/_gradients")({
	loader: () => ({ hero: anyHero() }),
	shouldReload: ({ cause }) => cause !== "stay",
	component: GradientsRoute,
});

function GradientsRoute() {
	const { hero } = Route.useLoaderData();
	const all = useMatch({ from: "/_gradients/gradients_/examples", shouldThrow: false });

	return <GradientsHome hero={hero} lookedFor={all?.search} />;
}
