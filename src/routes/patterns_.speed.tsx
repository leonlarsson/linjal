import { createFileRoute } from "@tanstack/react-router";

import { SpeedTest } from "#/ui/SpeedTest";

// Plays heavy patterns and says what each step costs on this computer. Nothing links to it.
export const Route = createFileRoute("/patterns_/speed")({
	ssr: false,
	head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
	component: SpeedPage,
});

function SpeedPage() {
	return <SpeedTest />;
}
