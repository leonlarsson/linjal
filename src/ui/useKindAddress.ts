import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { PATTERN_KIND_PAGES } from "#/doc/patternPages";
import type { TPatternKind } from "#/doc/patterns";

interface IKindAddress {
	/** The kind the address names, or null at `/patterns`. */
	pageKind: TPatternKind | null;
	/** The kind of the pattern in hand, or null for a grid. */
	kindInHand: TPatternKind | null;
	/** The address was changed to another kind's from outside: by Back, or a link. */
	onArrive: (kind: TPatternKind) => void;
}

/** How long the kind in hand rests before the address follows, so a run of throws is one change. */
const REST_MS = 300;

/**
 * On a kind's page the address names the kind in hand: picked, thrown or undone to another, it's
 * that one's page, and with a grid the generator's own. So an address copied or loaded again is of
 * what's seen. It takes the place of the one before, so the browser's Back leaves the page, and
 * follows once the kind has rested a moment. At `/patterns` it stays as it is, whatever's in hand.
 */
export const useKindAddress = ({ pageKind, kindInHand, onArrive }: IKindAddress) => {
	const navigate = useNavigate();
	const seen = useRef(pageKind);
	/** The addresses gone to from here that aren't there yet: going takes a moment. */
	const going = useRef<(TPatternKind | null)[]>([]);
	useEffect(() => {
		if (pageKind !== seen.current) {
			seen.current = pageKind;
			const ours = going.current.indexOf(pageKind);
			going.current = ours === -1 ? [] : going.current.slice(ours + 1);
			if (ours === -1) {
				if (pageKind && pageKind !== kindInHand) {
					onArrive(pageKind);
				}
				return;
			}
		}
		const [headedFor = pageKind] = going.current.slice(-1);
		if (pageKind === null || kindInHand === headedFor) {
			return;
		}
		const timer = setTimeout(() => {
			going.current.push(kindInHand);
			void (kindInHand
				? navigate({
						to: "/patterns/$kind",
						params: { kind: PATTERN_KIND_PAGES[kindInHand].slug },
						replace: true,
					})
				: navigate({ to: "/patterns", replace: true }));
		}, REST_MS);
		return () => clearTimeout(timer);
	}, [pageKind, kindInHand]);
};
