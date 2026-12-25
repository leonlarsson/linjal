import { createFileRoute } from "@tanstack/react-router";

import { sliceHead } from "#/lib/head";
import { KEPT_SLICE_SCRIPT } from "#/lib/keptSlice";
import { Slice } from "#/ui/slice/Slice";

// A pattern to draw lines across, each of which cuts it. It's drawn in the browser; the server
// sends a picture of the one it opens on, so the page's first paint is that.
export const Route = createFileRoute("/patterns_/slice")({
	head: () => ({ ...sliceHead(), scripts: [{ children: KEPT_SLICE_SCRIPT }] }),
	component: SliceRoute,
});

function SliceRoute() {
	return <Slice />;
}
