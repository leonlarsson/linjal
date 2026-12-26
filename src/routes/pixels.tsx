import { createFileRoute, redirect } from "@tanstack/react-router";

// A shorter way to the pixel tools, and where they were while they were built.
export const Route = createFileRoute("/pixels")({
	beforeLoad: () => {
		throw redirect({ to: "/editor/pixels", replace: true });
	},
});
