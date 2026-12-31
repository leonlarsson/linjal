import { createFileRoute, redirect } from "@tanstack/react-router";

import { gradientExampleHead } from "#/lib/head";
import { ExamplePage } from "#/ui/gradients/home/ExamplePage";

// A ready-made gradient by itself.
export const Route = createFileRoute("/gradients_/examples_/$id")({
	beforeLoad: async ({ params }) => {
		// Asked for here, or every page of the site would fetch all of them.
		const { readyOf } = await import("#/editor/gradients/readyPages");
		const ready = readyOf(params.id);

		if (!ready) {
			throw redirect({ to: "/gradients/examples", replace: true });
		}

		if (ready.id !== params.id) {
			throw redirect({
				to: "/gradients/examples/$id",
				params: { id: ready.id },
				replace: true,
				statusCode: 301,
			});
		}
	},
	head: async ({ params }) => {
		const { addressOfReady, readyOf, wordsOfReadyPage } = await import(
			"#/editor/gradients/readyPages"
		);
		const ready = readyOf(params.id);

		if (!ready) {
			return {};
		}

		return gradientExampleHead({
			name: ready.name,
			...wordsOfReadyPage(ready),
			path: addressOfReady(ready),
		});
	},
	component: GradientExampleRoute,
});

function GradientExampleRoute() {
	const { id } = Route.useParams();

	return <ExamplePage id={id} />;
}
