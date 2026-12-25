import { createFileRoute } from "@tanstack/react-router";

import { APP_DESCRIPTION } from "#/lib/app";
import { EDITOR_PREVIEW_IMAGE, pageHead } from "#/lib/head";

// The pixel tools while they're being built: this address shows them in the browser it's opened in
// and leads to the editor (`ui/useEditorAddress.ts`). Nothing links to it and it isn't indexed.
export const Route = createFileRoute("/_editor/pixels")({
	head: () => {
		const head = pageHead({ description: APP_DESCRIPTION, path: "/", image: EDITOR_PREVIEW_IMAGE });
		return { ...head, meta: [...head.meta, { name: "robots", content: "noindex, nofollow" }] };
	},
});
