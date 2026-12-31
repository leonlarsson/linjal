import { createFileRoute, useHydrated } from "@tanstack/react-router";

import { gradientEditorHead } from "#/lib/head";
import { GradientErrorScreen } from "#/ui/gradients/GradientErrorScreen";
import { GradientPage } from "#/ui/gradients/GradientPage";

// A gradient to pull into shape.
// It's drawn by the graphics card, so there's nothing of it to send ahead.
export const Route = createFileRoute("/gradients_/editor")({
	head: gradientEditorHead,
	component: GradientEditorRoute,
	errorComponent: GradientErrorScreen,
});

function GradientEditorRoute() {
	return useHydrated() ? <GradientPage /> : null;
}
