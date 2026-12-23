import { createFileRoute, useParams } from "@tanstack/react-router";

import { kindOfSlug } from "#/doc/patternPages";
import { PatternPage } from "#/ui/PatternPage";

// The pattern generator as a page of its own, for someone who wants a background and nothing
// else: one route around its own address (`patterns.index.tsx`) and each kind's
// (`patterns.$kind.tsx`), so going from one kind to another leaves the page as it is. It's drawn
// on a canvas in the browser: `data-only`, so the server sends those routes' heads and no more.
export const Route = createFileRoute("/patterns")({
	ssr: "data-only",
	component: PatternsRoute,
});

function PatternsRoute() {
	const { kind } = useParams({ strict: false });
	return <PatternPage pageKind={kind === undefined ? null : kindOfSlug(kind)} />;
}
