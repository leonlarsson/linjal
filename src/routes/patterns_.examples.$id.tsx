import { createFileRoute, redirect } from "@tanstack/react-router";

import { pageHead } from "#/lib/head";
import { ExamplePage } from "#/ui/ExamplePage";

// An example by itself: /patterns/examples/canyon, open to be looked at as a pattern shared by
// link is. An address that means no example goes to all of them, and an example's older one, or one
// written another way, to its own.
export const Route = createFileRoute("/patterns_/examples/$id")({
	// Drawn on a canvas in the browser; `data-only` so the server still sends its head.
	ssr: "data-only",
	beforeLoad: async ({ params }) => {
		// Asked for here, or every page of the site would fetch every example.
		const { exampleOfAddress } = await import("#/editor/exampleLinks");
		const example = exampleOfAddress(params.id);
		if (!example) {
			throw redirect({ to: "/patterns/examples", replace: true });
		}
		if (example.id !== params.id) {
			throw redirect({
				to: "/patterns/examples/$id",
				params: { id: example.id },
				replace: true,
			});
		}
	},
	head: async ({ params }) => {
		const { addressOfExample, exampleOfAddress, previewOfExample, wordsOfExample } = await import(
			"#/editor/exampleLinks"
		);
		const example = exampleOfAddress(params.id);
		if (!example) {
			return {};
		}
		const { title, description, imageAlt } = wordsOfExample(example);
		return pageHead({
			title,
			description,
			path: addressOfExample(example),
			image: { path: previewOfExample(example), alt: imageAlt },
		});
	},
	component: ExampleRoute,
});

function ExampleRoute() {
	const { id } = Route.useParams();
	return <ExamplePage id={id} />;
}
