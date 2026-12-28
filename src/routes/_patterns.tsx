import { createFileRoute, redirect, useMatch } from "@tanstack/react-router";

import { PATTERN_ARRIVAL_SCRIPT } from "#/lib/patternArrival";
import { PatternErrorScreen } from "#/ui/patterns/PatternErrorScreen";
import { PatternsHome } from "#/ui/patternsHome/PatternsHome";

// The patterns' start page.
// It's drawn here, round both, so going from one to the other leaves it as it is.
export const Route = createFileRoute("/_patterns")({
	beforeLoad: ({ location: { hash, state } }) => {
		if (hash) {
			throw redirect({ to: "/patterns/generator", hash, state, replace: true });
		}
	},
	// Which print it begins on and which examples it shows, others at each load.
	// Asked for here, so other pages don't load the lists.
	loader: async () => {
		const [{ shownExamples }, { anyPrint }] = await Promise.all([
			import("#/editor/examples/shownExamples"),
			import("#/editor/patterns/prints"),
		]);

		return { print: anyPrint().id, examples: shownExamples() };
	},
	shouldReload: ({ cause }) => cause !== "stay",
	head: () => ({ scripts: [{ children: PATTERN_ARRIVAL_SCRIPT }] }),
	component: PatternsRoute,
	errorComponent: PatternErrorScreen,
});

function PatternsRoute() {
	const { print, examples } = Route.useLoaderData();
	const all = useMatch({ from: "/_patterns/patterns_/examples/", shouldThrow: false });

	return <PatternsHome print={print} examples={examples} lookedFor={all?.search} />;
}
