import { useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { ALL_EXAMPLES, FAMILY_TABS, type ILookedFor } from "#/editor/examples/exampleList";

/** What's looked for as the wall's address says it: `/patterns/examples?family=lines&q=red`. */
export interface IExamplesSearch {
	family?: string;
	moving?: true;
	q?: string;
}

const WALL = "/patterns/examples";

const lookedForIn = ({ family, moving, q }: IExamplesSearch): ILookedFor => ({
	family: FAMILY_TABS.find(({ value }) => value === family)?.value ?? "all",
	isMovingOnly: moving ?? false,
	query: q ?? "",
});

const searchOf = ({ family, isMovingOnly, query }: ILookedFor): IExamplesSearch => ({
	family: family === "all" ? undefined : family,
	moving: isMovingOnly || undefined,
	q: query.trim() || undefined,
});

/** How long a word being typed waits to be in the address: a browser takes only so many changes of it. */
const TYPED_MS = 300;

/**
 * The wall of all the examples: whether it's out and what's looked for on it. Its address says both, so
 * the server draws it as it was left, a copied link shows the same, and Back finds it again.
 */
export const useExamplesWall = (search: IExamplesSearch | undefined) => {
	const navigate = useNavigate();
	const router = useRouter();
	const isOpen = search !== undefined;
	const [lookedFor, setLookedFor] = useState(() => lookedForIn(search ?? {}));
	const [wasOpen, setWasOpen] = useState(isOpen);

	if (isOpen !== wasOpen) {
		// Opened, or come back to: as the address has it.
		setWasOpen(isOpen);
		setLookedFor(lookedForIn(search ?? {}));
	}

	useEffect(() => {
		const wanted = searchOf(lookedFor);

		if (!search || JSON.stringify(wanted) === JSON.stringify(searchOf(lookedForIn(search)))) {
			return;
		}

		const isTyped = wanted.q !== search.q;
		const waiting = window.setTimeout(
			() => {
				// Not once an example is on its way, whose address this would take back.
				if (router.latestLocation.pathname === WALL) {
					void navigate({ to: WALL, search: wanted, replace: true, resetScroll: false });
				}
			},
			isTyped ? TYPED_MS : 0,
		);

		return () => window.clearTimeout(waiting);
	}, [lookedFor, search]);

	return {
		isOpen,
		lookedFor,
		look: (patch: Partial<ILookedFor>) => setLookedFor({ ...lookedFor, ...patch }),
		/** Shows none but the row again, or all of them, where the page is. */
		toggle: () =>
			void (isOpen
				? navigate({ to: "/patterns", replace: true, resetScroll: false })
				: navigate({ to: WALL, search: searchOf(ALL_EXAMPLES), resetScroll: false })),
	};
};
