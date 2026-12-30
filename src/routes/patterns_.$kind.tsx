import { createFileRoute, redirect } from "@tanstack/react-router";

import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { addressOfKind, kindOfSlug, previewOfKind } from "#/doc/patterns/pages";
import { APP_NAME } from "#/lib/app";
import { PATTERNS_CRUMB, pageHead } from "#/lib/head";
import { PATTERN_ARRIVAL_SCRIPT } from "#/lib/patternArrival";
import { KindPage } from "#/ui/patterns/examples/KindPage";

// A page about each kind of pattern.
// The server sends its words and links.
// Its pictures are drawn in the browser.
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

		const { name, hidesSvg } = patternKindOf(kind);
		// Every kind moves, by its colors if by nothing else.
		const savedAs = hidesSvg ? "PNG or video" : "PNG, SVG or video";

		const head = pageHead({
			title: `${word} pattern generator`,
			description: `${description} Free, saved as ${savedAs}.`,
			path: addressOfKind(kind),
			crumbs: [PATTERNS_CRUMB, { name, path: addressOfKind(kind) }],
			image: {
				path: previewOfKind(kind),
				alt: `${word} pattern generator, ${APP_NAME}`,
				isLarge: true,
			},
		});

		return {
			...head,
			// A pattern after the # is for the generator, which these addresses once were.
			scripts: [...head.scripts, { children: PATTERN_ARRIVAL_SCRIPT }],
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
