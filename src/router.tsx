import {
	createRouter as createTanStackRouter,
	type ErrorComponentProps,
	lazyRouteComponent,
} from "@tanstack/react-router";
import { Suspense } from "react";

import { whenIdle } from "./lib/whenIdle";
import { routeTree } from "./routeTree.gen";

// Apart from the first script every page waits for, and fetched soon after it: once something has
// broken, it may be because nothing more can be fetched.
const LazyErrorScreen = lazyRouteComponent(() => import("./ui/ErrorScreen"), "ErrorScreen");

const AnyErrorScreen = (props: ErrorComponentProps) => (
	<Suspense fallback={null}>
		<LazyErrorScreen {...props} />
	</Suspense>
);

export const getRouter = () => {
	const router = createTanStackRouter({
		routeTree,
		scrollRestoration: true,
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
