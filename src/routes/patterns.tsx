import { createFileRoute, redirect } from "@tanstack/react-router";

import { PATTERN_KIND_PAGES } from "#/doc/patternPages";
import { pageHead, patternsHead } from "#/lib/head";
import { PATTERN_ARRIVAL_SCRIPT } from "#/lib/patternArrival";
import { PatternsHome } from "#/ui/patternsHome/PatternsHome";

// The patterns' start page. Every long link to a pattern is this address with the pattern after its
// `#`, and always will be: that's for the generator (`patterns_.edit.tsx`), which it goes on to
// before anything of this page is drawn, by the script in its head when a browser loads it, and
// here when it's gone to inside the app or pasted into the address bar of this very page.
export const Route = createFileRoute("/patterns")({
	beforeLoad: ({ location: { hash, state } }) => {
		if (hash) {
			throw redirect({ to: "/patterns/edit", hash, state, replace: true });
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
	head: () => ({
		...pageHead(patternsHead(Object.keys(PATTERN_KIND_PAGES).length)),
		scripts: [{ children: PATTERN_ARRIVAL_SCRIPT }],
	}),
	component: PatternsRoute,
});

function PatternsRoute() {
	const { print, examples } = Route.useLoaderData();
	return <PatternsHome print={print} examples={examples} />;
}
