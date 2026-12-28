import { createFileRoute, redirect } from "@tanstack/react-router";

import { linkToExample } from "#/doc/patterns/pages";

// Where an example's page was before its kind was in its address.
// Links to it are out there, so it goes on to where it is now, for good.
// One that means no example goes to all of them.
export const Route = createFileRoute("/patterns_/examples/$id")({
	beforeLoad: async ({ params }) => {
		const { exampleOfAddress } = await import("#/editor/examples/exampleLinks");
		const example = exampleOfAddress(params.id);
		throw example
			? redirect({ ...linkToExample(example), replace: true, statusCode: 301 })
			: redirect({ to: "/patterns/examples", replace: true });
	},
});
