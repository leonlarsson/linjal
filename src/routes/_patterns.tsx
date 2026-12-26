import { createFileRoute, redirect, useMatch } from "@tanstack/react-router";

import { makingAddress } from "#/editor/patternsPlace";
import { PATTERN_ARRIVAL_SCRIPT } from "#/lib/patternArrival";
import { PatternErrorScreen } from "#/ui/PatternErrorScreen";
import { PatternsHome } from "#/ui/patternsHome/PatternsHome";

// The patterns' start page, which has two addresses: `/patterns`, and `/patterns/examples` with all
// the examples out. It's drawn here, round both, so going from one to the other leaves it as it is.
// Every long link to a pattern is one of them (the first) with the pattern after its `#`, and always
// will be: that's for the generator (`_making.tsx`), which it goes on to before anything of
// this page is drawn, by the script in its head when a browser loads it, and here when it's gone to
// inside the app or pasted into the address bar of this very page.
export const Route = createFileRoute("/_patterns")({
	beforeLoad: ({ location: { hash, state } }) => {
		if (hash) {
			throw redirect({ to: makingAddress(), hash, state, replace: true });
		}
	},
	// Which print it begins on and which examples it shows, others at each load. Asked for here, so
	// other pages don't load the lists.
	loader: async () => {
		const [{ shownExamples }, { anyPrint }] = await Promise.all([
			import("#/editor/shownExamples"),
			import("#/editor/prints"),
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
