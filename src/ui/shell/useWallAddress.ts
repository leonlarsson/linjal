import { useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";

interface IWallAddress<TSearch extends { q?: string }, TLookedFor> {
	/** Where the wall of all of them is. */
	path: string;
	/** What its address looks for, or nothing while only a few are out. */
	search: TSearch | undefined;
	lookedForIn: (search: TSearch) => TLookedFor;
	searchOf: (lookedFor: TLookedFor) => TSearch;
	/** Goes to the wall, in place of the address there is or as a step of its own. */
	goTo: (search: TSearch, isInPlace: boolean) => void;
}

/** How long a word being typed waits to be in the address: a browser takes only so many changes of it. */
const TYPED_MS = 300;

/**
 * A wall of all the examples: whether it's out and what's looked for on it.
 * Its address says both.
 * So the server draws it as it was left, a copied link shows the same, and Back finds it again.
 */
export const useWallAddress = <TSearch extends { q?: string }, TLookedFor>({
	path,
	search,
	lookedForIn,
	searchOf,
	goTo,
}: IWallAddress<TSearch, TLookedFor>) => {
	const router = useRouter();
	const isOpen = search !== undefined;
	const [lookedFor, setLookedFor] = useState(() => lookedForIn(search ?? ({} as TSearch)));
	const [wasOpen, setWasOpen] = useState(isOpen);
	const wordsOf = (one: TLookedFor) => JSON.stringify(searchOf(one));
	const isLooking = (one: TLookedFor) => wordsOf(one) !== "{}";

	if (isOpen !== wasOpen) {
		setWasOpen(isOpen);

		// What was picked or typed to open it is here before it's in the address.
		if (!isOpen || !isLooking(lookedFor)) {
			setLookedFor(lookedForIn(search ?? ({} as TSearch)));
		}
	}

	useEffect(() => {
		const wanted = searchOf(lookedFor);

		if (!search || JSON.stringify(wanted) === wordsOf(lookedForIn(search))) {
			return;
		}

		const waiting = window.setTimeout(
			() => {
				// Not once another page is on its way, whose address this would take back.
				if (router.latestLocation.pathname === path) {
					goTo(wanted, true);
				}
			},
			wanted.q === search.q ? 0 : TYPED_MS,
		);

		return () => window.clearTimeout(waiting);
	}, [lookedFor, search]);

	return {
		isOpen,
		lookedFor,
		/** Looks for something else, which opens the wall if only a few are out. */
		look: (patch: Partial<TLookedFor>) => {
			const next = { ...lookedFor, ...patch };
			setLookedFor(next);

			if (!isOpen && isLooking(next)) {
				goTo(searchOf(next), router.latestLocation.pathname === path);
			}
		},
	};
};
