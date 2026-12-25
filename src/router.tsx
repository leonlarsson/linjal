import { createRouter as createTanStackRouter, type ParsedLocation } from "@tanstack/react-router";

import { routeTree } from "./routeTree.gen";

let isAwake = false;

/**
 * Whether the router scrolls the page that's come to: back to where it was, or to its top. Not the
 * one of all the examples as it wakes, which is sent at them (`ComeToExamples.tsx`) and may have
 * been scrolled on from there.
 */
const scrollRestoration = ({ location }: { location: ParsedLocation }) => {
	const isSent = typeof window !== "undefined" && !isAwake;
	isAwake = true;
	return !(isSent && location.pathname === "/patterns/examples");
};

export const getRouter = () => {
	const router = createTanStackRouter({
		routeTree,
		scrollRestoration,
		defaultPreload: "intent",
		defaultPreloadStaleTime: 0,
	});

	return router;
};

declare module "@tanstack/react-router" {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
