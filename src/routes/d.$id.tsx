import { createFileRoute, redirect } from "@tanstack/react-router";

// The first address shared links had: /d/<id> goes on to /p/<id>, where they open now.
export const Route = createFileRoute("/d/$id")({
	beforeLoad: ({ params }) => {
		throw redirect({ to: "/p/$id", params: { id: params.id }, replace: true });
	},
});
