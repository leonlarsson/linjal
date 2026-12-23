import { createFileRoute, redirect } from "@tanstack/react-router";

import { addressOfKind, kindOfSlug, PATTERN_KIND_PAGES, previewOfKind } from "#/doc/patternPages";
import { APP_NAME } from "#/lib/app";
import { pageHead } from "#/lib/head";

// A page for each kind of pattern: /patterns/weave is the generator on a weave. An address that
// means no kind goes to the generator itself, and one written another way to the kind's own.
export const Route = createFileRoute("/patterns/$kind")({
	beforeLoad: ({ params }) => {
		const kind = kindOfSlug(params.kind);
		if (!kind) {
			throw redirect({ to: "/patterns", replace: true });
		}
		const { slug } = PATTERN_KIND_PAGES[kind];
		if (slug !== params.kind) {
			throw redirect({ to: "/patterns/$kind", params: { kind: slug }, replace: true });
		}
	},
	head: ({ params }) => {
		const kind = kindOfSlug(params.kind);
		if (!kind) {
			return {};
		}
		const { word, description } = PATTERN_KIND_PAGES[kind];
		return pageHead({
			title: `${word} pattern generator`,
			description: `${description} Free, saved as PNG or SVG.`,
			path: addressOfKind(kind),
			image: { path: previewOfKind(kind), alt: `${word} pattern generator, ${APP_NAME}` },
		});
	},
});
