import { createFileRoute } from "@tanstack/react-router";

import { sliceHead } from "#/lib/head";
import { KEPT_SLICE_SCRIPT } from "#/lib/keptSlice";
import { Slice } from "#/ui/slice/Slice";
import { SliceErrorScreen } from "#/ui/slice/SliceErrorScreen";

// A pattern to draw lines across, each of which cuts it.
// It's drawn in the browser.
// The server sends a picture of the one it opens on, so the page's first paint is that.
export const Route = createFileRoute("/patterns_/slice")({
	head: () => ({ ...sliceHead(), scripts: [{ children: KEPT_SLICE_SCRIPT }] }),
	component: SliceRoute,
	errorComponent: SliceErrorScreen,
});

function SliceRoute() {
	return <Slice />;
}
