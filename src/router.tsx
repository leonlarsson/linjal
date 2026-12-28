import {
	createRouter as createTanStackRouter,
	type ErrorComponentProps,
	lazyRouteComponent,
	type ParsedLocation,
} from "@tanstack/react-router";
import { Suspense } from "react";

import { whenIdle } from "./lib/whenIdle";
import { routeTree } from "./routeTree.gen";

// Apart from the first script every page waits for, and fetched soon after it: once something has
// broken, it may be because nothing more can be fetched.
const LazyErrorScreen = lazyRouteComponent(() => import("./ui/shell/ErrorScreen"), "ErrorScreen");

const AnyErrorScreen = (props: ErrorComponentProps) => (
	<Suspense fallback={null}>
		<LazyErrorScreen {...props} />
	</Suspense>
);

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
		defaultErrorComponent: AnyErrorScreen,
	});

	if (typeof window !== "undefined") {
		whenIdle(() => void LazyErrorScreen.preload?.());
	}

	return router;
};

declare module "@tanstack/react-router" {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
