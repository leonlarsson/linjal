import { createFileRoute, redirect } from "@tanstack/react-router";

// The patterns page in Swedish: /mönster goes on to /patterns. A shared pattern's link after
// the `#` comes along, since a browser keeps it across a redirect.
export const Route = createFileRoute("/mönster")({
	beforeLoad: () => {
		throw redirect({ to: "/patterns", replace: true });
	},
});
