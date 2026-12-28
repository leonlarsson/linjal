import { createFileRoute } from "@tanstack/react-router";

import { overprintHead } from "#/lib/head";
import { KEPT_PRINT_SCRIPT } from "#/lib/keptPrint";
import { Overprint } from "#/ui/overprint/Overprint";
import { OverprintErrorScreen } from "#/ui/overprint/OverprintErrorScreen";

// Patterns printed over each other in see-through inks.
// The print is drawn in the browser.
// The server sends a picture of the one that's offered, so the page's first paint is a print.
export const Route = createFileRoute("/patterns_/overprint")({
	head: () => ({ ...overprintHead(), scripts: [{ children: KEPT_PRINT_SCRIPT }] }),
	component: OverprintRoute,
	errorComponent: OverprintErrorScreen,
});

function OverprintRoute() {
	return <Overprint />;
}
