import { createFileRoute, redirect } from "@tanstack/react-router";

import {
	addressOfFinish,
	FINISH_PAGES,
	FINISHES_ADDRESS,
	finishOfSlug,
} from "#/doc/finishes/finishPages";
import { finishNameOf } from "#/doc/finishes/finishSettings";
import { FINISHES_CRUMB, PATTERNS_CRUMB, pageHead, previewOfFinish } from "#/lib/head";
import { FinishPage } from "#/ui/patterns/examples/FinishPage";

// A page about each finish, as each kind of pattern has one.
export const Route = createFileRoute("/patterns_/finishes/$finish")({
	beforeLoad: ({ params }) => {
		const kind = finishOfSlug(params.finish);

		if (!kind) {
			throw redirect({ to: FINISHES_ADDRESS, replace: true });
		}

		const { slug } = FINISH_PAGES[kind];

		if (slug !== params.finish) {
			throw redirect({
				to: "/patterns/finishes/$finish",
				params: { finish: slug },
				replace: true,
			});
		}
	},
	head: ({ params }) => {
		const kind = finishOfSlug(params.finish);

		if (!kind) {
			return {};
		}

		const { title, about } = FINISH_PAGES[kind];

		return pageHead({
			title,
			description: `${about} Free, for any pattern.`,
			path: addressOfFinish(kind),
			crumbs: [
				PATTERNS_CRUMB,
				FINISHES_CRUMB,
				{ name: finishNameOf({ kind }), path: addressOfFinish(kind) },
			],
			image: previewOfFinish(FINISH_PAGES[kind].slug, finishNameOf({ kind })),
		});
	},
	component: FinishRoute,
});

function FinishRoute() {
	const { finish } = Route.useParams();
	const kind = finishOfSlug(finish);

	// By its finish, so another's page starts at its top.
	return kind && <FinishPage key={kind} kind={kind} />;
}
