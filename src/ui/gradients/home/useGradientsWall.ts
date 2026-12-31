import { useNavigate } from "@tanstack/react-router";

import { READY_GROUPS } from "#/editor/gradients/readyFound";

import { useWallAddress } from "../../shell/useWallAddress";

/** What's looked for as the wall's address says it: `/gradients/examples?look=glass&q=red`. */
export interface IGradientsSearch {
	look?: string;
	q?: string;
}

const WALL = "/gradients/examples";

/** The looks to choose from: the extras are only in the editor. */
export const LOOK_CHOICES = READY_GROUPS.filter(({ id }) => id !== "extras");

export const lookedForIn = ({ look, q }: IGradientsSearch) => ({
	look: LOOK_CHOICES.find(({ id }) => id === look) ?? LOOK_CHOICES[0],
	query: q ?? "",
});

const searchOf = ({ look, query }: ReturnType<typeof lookedForIn>): IGradientsSearch => ({
	look: look === LOOK_CHOICES[0] ? undefined : look.id,
	q: query.trim() || undefined,
});

/** The wall of all the ready-made gradients, and what's looked for on it. */
export const useGradientsWall = (search: IGradientsSearch | undefined) => {
	const navigate = useNavigate();

	return useWallAddress({
		path: WALL,
		search,
		lookedForIn,
		searchOf,
		goTo: (wanted, isInPlace) =>
			void navigate({ to: WALL, search: wanted, replace: isInPlace, resetScroll: false }),
	});
};
