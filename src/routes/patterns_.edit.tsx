import { createFileRoute, redirect } from "@tanstack/react-router";

import { makingAddress } from "#/editor/patternsPlace";

// Where the pattern generator was for its first days: it goes on to where it is now. A pattern
// after the `#` comes along, since a browser keeps it across a redirect.
export const Route = createFileRoute("/patterns_/edit")({
	beforeLoad: ({ location: { hash, state } }) => {
		throw redirect({ to: makingAddress(), search: true, hash, state, replace: true });
	},
});
