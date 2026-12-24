import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { PATTERNS_PREVIEW_IMAGE, pageHead } from "#/lib/head";

// All the examples: /patterns/examples is the generator with their gallery open over it.
export const Route = createFileRoute("/patterns_/examples/")({
	ssr: "data-only",
	head: () =>
		pageHead({
			title: "Pattern examples",
			description:
				"Patterns to start from, still and moving, by kind and color: pick one, change it and save it as PNG, SVG, GIF or video. Free, in the browser.",
			path: "/patterns/examples",
			image: PATTERNS_PREVIEW_IMAGE,
		}),
	component: ExamplesRoute,
});

function ExamplesRoute() {
	const navigate = useNavigate();
	useEffect(() => {
		void navigate({ to: "/patterns/edit", state: { opensExamples: true }, replace: true });
	}, []);
	return null;
}
