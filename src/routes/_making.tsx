import { createFileRoute, useMatch } from "@tanstack/react-router";

import { PatternErrorScreen } from "#/ui/patterns/PatternErrorScreen";
import { PatternPage } from "#/ui/patterns/page/PatternPage";

// Where patterns are made, which has two addresses: `/patterns/generator`, a pattern, its colors and
// the throws, and `/patterns/editor`, every setting it has. It's drawn here, round both, so going
// from one to the other keeps the pattern, its undo and what's playing. It's drawn on a canvas in
// the browser: `data-only`, so the server sends its head and no more.
export const Route = createFileRoute("/_making")({
	ssr: "data-only",
	component: MakingRoute,
	errorComponent: PatternErrorScreen,
});

function MakingRoute() {
	const generator = useMatch({ from: "/_making/patterns_/generator", shouldThrow: false });

	return <PatternPage isGenerator={generator !== undefined} />;
}
