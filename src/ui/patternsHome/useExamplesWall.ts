import { useNavigate } from "@tanstack/react-router";

import { ALL_EXAMPLES, FAMILY_TABS, type ILookedFor } from "#/editor/examples/exampleList";

import { useWallAddress } from "../shell/useWallAddress";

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

/** The wall of all the patterns' examples, and what's looked for on it. */
export const useExamplesWall = (search: IExamplesSearch | undefined) => {
	const navigate = useNavigate();
	const wall = useWallAddress({
		path: WALL,
		search,
		lookedForIn,
		searchOf,
		goTo: (wanted, isInPlace) =>
			void navigate({ to: WALL, search: wanted, replace: isInPlace, resetScroll: false }),
	});

	return {
		...wall,
		/** Shows none but the row again, or all of them, where the page is. */
		toggle: () =>
			void (wall.isOpen
				? navigate({ to: "/patterns", replace: true, resetScroll: false })
				: navigate({ to: WALL, search: searchOf(ALL_EXAMPLES), resetScroll: false })),
	};
};
