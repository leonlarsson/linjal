import { useRef } from "react";

import type { IPlacedSlice } from "#/doc/slice/placedSlice";
import { type ICutPlan, planningCut } from "#/doc/slice/planningCut";
import type { TSlice } from "#/doc/slice/sliceSchema";
import { cutThrough } from "#/editor/slice/cutThrough";
import type { IStroke } from "#/editor/slice/sliceStroke";
import { prefersCalm } from "#/lib/calm";

import { type IOpening, openingOf, tipAt } from "../sliceOpening";

import type { IFound } from "./inHand";
import type { TInHand } from "./useInHand";
import type { usePicturesAhead } from "./usePicturesAhead";

/** An id for a cut that's only being drawn. */
const NEXT_ID = "next";
/** How long a line is looked for as it's let go, in ms. */
const LAST_PLANNING_MS = 12;

interface ICutting {
	slice: TSlice;
	placed: IPlacedSlice;
	seed: number;
	nexts: ReturnType<typeof usePicturesAhead>;
	held: TInHand;
	onCut: (slice: TSlice) => void;
}

/** Finds what a line cuts, and cuts it. */
export const useCutting = ({
	slice,
	placed,
	seed,
	nexts,
	held: { hand, take },
	onCut,
}: ICutting) => {
	/** The piece a stroke began in, whose other side is what opens however far it goes on. */
	const beganIn = useRef<string | null>(null);
	const openedFrom = useRef<string | null>(null);
	/** The cut that was just made, until it's open and its sides have settled. */
	const made = useRef<{ opening: IOpening; since: number } | null>(null);
	const begin = (pieceId: string | null) => {
		beganIn.current = pieceId;
		openedFrom.current = null;
	};
	const nextFor = ({ of, shape }: ICutPlan) => {
		const from =
			beganIn.current && (of.includes(beganIn.current) || shape.kind === "round")
				? beganIn.current
				: (of.find((id) => id === openedFrom.current) ?? of[0]);
		openedFrom.current = from;

		return nexts.get(from);
	};
	/** What a line cuts, as far as that's found within so many ms; what was found before, until it is. */
	const find = (draft: IStroke, within = Number.POSITIVE_INFINITY): IFound | null => {
		const { found } = hand.current;

		if (found?.draft === draft) {
			return found;
		}

		const from = performance.now();
		const search = hand.current.search ?? {
			draft,
			steps: planningCut(slice, ...draft.line, {
				shape: draft.shape,
				side: found?.opening?.side,
			}),
		};

		if (within === Number.POSITIVE_INFINITY && search.draft !== draft) {
			take({ search: null });

			return find(draft);
		}

		let step = search.steps.next();

		while (!step.done && performance.now() - from < within) {
			step = search.steps.next();
		}

		if (!step.done) {
			take({ search });

			return found;
		}

		const plan = step.value;
		const after =
			plan &&
			cutThrough(slice, plan, seed, { idOf: (at) => `${NEXT_ID}${at + 1}`, next: nextFor(plan) });
		const opening = after && openingOf(placed, after, search.draft.line);
		take({ search: null, found: { draft: search.draft, plan, opening } });

		return hand.current.found;
	};
	const cutBy = (draft: IStroke, isByHand: boolean) => {
		// A hand gets the cut it was shown last, unless there was none.
		const isKnown = isByHand && !!hand.current.found?.plan;
		const through = (isKnown ? find(draft, LAST_PLANNING_MS) : find(draft))?.plan;

		if (!through) {
			return;
		}

		const cut = cutThrough(slice, through, seed, { next: nextFor(through) });
		// By the keys there's no pointer: it runs along the line from its start.
		const opening = prefersCalm() ? null : openingOf(placed, cut, draft.line);
		made.current = opening && {
			opening: isByHand ? opening : { ...opening, tip: tipAt(opening.line, draft.line[0]) },
			since: performance.now(),
		};
		onCut(cut);
	};

	return { made, begin, find, cutBy };
};

export type TCutting = ReturnType<typeof useCutting>;
