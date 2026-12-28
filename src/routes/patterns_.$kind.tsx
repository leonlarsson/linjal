import { createFileRoute, redirect } from "@tanstack/react-router";

import { addressOfKind, kindOfSlug, PATTERN_KIND_PAGES, previewOfKind } from "#/doc/patterns/pages";
import { APP_NAME } from "#/lib/app";
import { pageHead } from "#/lib/head";
import { PATTERN_ARRIVAL_SCRIPT } from "#/lib/patternArrival";
import { KindPage } from "#/ui/patterns/examples/KindPage";

// A page about each kind of pattern: /patterns/weave shows what a weave can be, and leads to the
// generator. The server sends its words and links; its pictures are drawn in the browser. An
// address that means no kind goes to the generator itself, and one written another way to the
// kind's own.
export const Route = createFileRoute("/patterns_/$kind")({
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

		const {
			word,
			paragraphs: [description],
		} = PATTERN_KIND_PAGES[kind];

		return {
			...pageHead({
				title: `${word} pattern generator`,
				description: `${description} Free, saved as PNG or SVG.`,
				path: addressOfKind(kind),
				image: {
					path: previewOfKind(kind),
					alt: `${word} pattern generator, ${APP_NAME}`,
					isLarge: true,
				},
			}),
			// A pattern after the # is for the generator, which these addresses once were.
			scripts: [{ children: PATTERN_ARRIVAL_SCRIPT }],
		};
	},
	component: KindRoute,
});

function KindRoute() {
	const { kind: slug } = Route.useParams();
	const kind = kindOfSlug(slug);

	// By its kind, so another's page starts at its top.
	return kind && <KindPage key={kind} kind={kind} />;
}
