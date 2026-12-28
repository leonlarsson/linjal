import { createFileRoute } from "@tanstack/react-router";

import { KitGallery } from "#/ui/kit/KitGallery";

// Every part of the UI kit on one page, to check a change to the kit at a glance. Development only.
export const Route = createFileRoute("/kit")({
	ssr: false,
	component: KitPage,
});

function KitPage() {
	if (!import.meta.env.DEV) {
		return <p>The UI kit page is only available while developing.</p>;
	}

	return <KitGallery />;
}
