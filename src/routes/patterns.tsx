import { createFileRoute, redirect } from "@tanstack/react-router";

import { PATTERN_KIND_PAGES } from "#/doc/patternPages";
import { pageHead, patternsHead } from "#/lib/head";
import { KEPT_PICTURE_SCRIPT } from "#/lib/keptPicture";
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
	// Which examples it shows, others at each load. Asked for here, so other pages don't load the list.
	loader: async () => {
		const { shownExamples } = await import("#/editor/shownExamples");
		return { examples: shownExamples() };
	},
	head: () => ({
		...pageHead(patternsHead(Object.keys(PATTERN_KIND_PAGES).length)),
		scripts: [{ children: PATTERN_ARRIVAL_SCRIPT }, { children: KEPT_PICTURE_SCRIPT }],
	}),
	component: PatternsRoute,
});

function PatternsRoute() {
	const { examples } = Route.useLoaderData();
	return <PatternsHome examples={examples} />;
}
