import { useRef } from "react";

import { type IPlacedSlice, placedOnce } from "#/doc/slice/placedSlice";
import { hasNoSliver, withCutAt } from "#/doc/slice/planningCut";
import type { TCutShape, TSlice } from "#/doc/slice/sliceSchema";

import { EMPTY_HAND, type IInHand, type TGesture, type TLine, type TSlicePicked } from "./inHand";

interface IInHandOptions {
	slice: TSlice;
	picked: TSlicePicked;
	/** Has the picture drawn again. */
	ask: () => void;
}

const pickedIn = ({ pieces }: IPlacedSlice, picked: TSlicePicked) =>
	picked?.kind === "piece" ? pieces.find(({ piece }) => piece.id === picked.id) : undefined;

/** What's held at the moment, kept beside React since it changes with every move of the pointer. */
export const useInHand = ({ slice, picked, ask }: IInHandOptions) => {
	const gesture = useRef<TGesture | null>(null);
	const hand = useRef<IInHand>(EMPTY_HAND);
	const take = (more: Partial<IInHand>) => {
		hand.current = { ...hand.current, ...more };
	};
	/** Moves a cut, as far as it leaves no sliver. */
	const moveCut = (cutId: string, to: TLine, shape?: TCutShape) => {
		const moved = withCutAt(slice, cutId, to, shape);

		if (hasNoSliver(moved, slice)) {
			take({ slice: moved });
			ask();

			return true;
		}

		return false;
	};

	return {
		gesture,
		hand,
		take,
		moveCut,
		pickedIn: (from: IPlacedSlice) => pickedIn(from, picked),
		/** The piece that's picked as it lies now, in someone's hand or not. */
		pickedPiece: () => pickedIn(placedOnce(hand.current.slice ?? slice), picked),
	};
};

export type TInHand = ReturnType<typeof useInHand>;
