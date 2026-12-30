import { createFileRoute, redirect } from "@tanstack/react-router";

import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import { addressOfExample, addressOfKind, linkToExample } from "#/doc/patterns/pages";
import { PATTERNS_CRUMB, pageHead } from "#/lib/head";
import { ExamplePage } from "#/ui/patterns/examples/ExamplePage";

// An example by itself.
// Its id alone finds it.
export const Route = createFileRoute("/patterns_/$kind_/$id")({
	// Drawn on a canvas in the browser; `data-only` so the server still sends its head.
	ssr: "data-only",
	beforeLoad: async ({ params }) => {
		// Asked for here, or every page of the site would fetch every example.
		const { exampleOfAddress } = await import("#/editor/examples/exampleLinks");
		const example = exampleOfAddress(params.id);

		if (!example) {
			throw redirect({ to: "/patterns/$kind", params: { kind: params.kind }, replace: true });
		}

		if (example.id !== params.id || PATTERN_KIND_PAGES[example.kind].slug !== params.kind) {
			throw redirect({ ...linkToExample(example), replace: true, statusCode: 301 });
		}
	},
	head: async ({ params }) => {
		const { exampleOfAddress, previewOfExample, wordsOfExample } = await import(
			"#/editor/examples/exampleLinks"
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
			crumbs: [
				PATTERNS_CRUMB,
				{ name: example.kindName, path: addressOfKind(example.kind) },
				{ name: example.name, path: addressOfExample(example) },
			],
			image: { path: previewOfExample(example), alt: imageAlt },
		});
	},
	component: ExampleRoute,
});

function ExampleRoute() {
	const { id } = Route.useParams();

	return <ExamplePage id={id} />;
}
