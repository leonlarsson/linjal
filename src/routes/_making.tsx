import { createFileRoute, useMatch } from "@tanstack/react-router";

import { PatternErrorScreen } from "#/ui/patterns/PatternErrorScreen";
import { PatternPage } from "#/ui/patterns/page/PatternPage";

// Where patterns are made.
// It's drawn here, round both.
// So going from one to the other keeps the pattern, its undo and what's playing.
export const Route = createFileRoute("/_making")({
	ssr: "data-only",
	component: MakingRoute,
	errorComponent: PatternErrorScreen,
});

function MakingRoute() {
	const generator = useMatch({ from: "/_making/patterns_/generator", shouldThrow: false });

	return <PatternPage isGenerator={generator !== undefined} />;
}
