import { createFileRoute } from "@tanstack/react-router";

import { APP_DESCRIPTION } from "#/lib/app";
import { EDITOR_PREVIEW_IMAGE, pageHead } from "#/lib/head";

// A link straight to a starter: /template/neon-street.
export const Route = createFileRoute("/_editor/template/$id")({
	head: async ({ params }) => {
		// Asked for here, or the pattern generator's page would fetch every starter too.
		const { STARTERS } = await import("#/doc/starters");
		const starter = STARTERS.find((one) => one.id === params.id);

		return starter
			? pageHead({
					title: `${starter.name} template`,
					description: `${starter.description} A free template to open in the browser, change, and export as SVG, PNG, GIF or video.`,
					path: `/template/${starter.id}`,
					image: starter.isEmpty
						? EDITOR_PREVIEW_IMAGE
						: {
								path: `/og-templates/${starter.id}.jpg`,
								alt: `${starter.name}: ${starter.description}`,
							},
				})
			: pageHead({ description: APP_DESCRIPTION, path: "/" });
	},
});
