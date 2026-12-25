import { createFileRoute } from "@tanstack/react-router";

import { EXPLORE_ARRIVAL_SCRIPT } from "#/lib/exploreArrival";
import { exploreHead } from "#/lib/head";
import { ExploreErrorScreen } from "#/ui/explore/ExploreErrorScreen";
import { ExplorePage } from "#/ui/explore/ExplorePage";

// Patterns to go into, each with others like it round it. The server draws the first wall whole,
// from ready-made pictures.
export const Route = createFileRoute("/patterns_/explore")({
	head: () => ({ ...exploreHead(), scripts: [{ children: EXPLORE_ARRIVAL_SCRIPT }] }),
	component: ExploreRoute,
	errorComponent: ExploreErrorScreen,
});

function ExploreRoute() {
	return <ExplorePage />;
}
