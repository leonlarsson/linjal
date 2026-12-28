import { type RefObject, useRef } from "react";

import { changedPieces, type IPlacedSlice, placedOnce } from "#/doc/slice/placedSlice";
import type { TSlice } from "#/doc/slice/sliceSchema";
import type { IStroke } from "#/editor/slice/sliceStroke";
import { prefersCalm } from "#/lib/calm";
import { drawSlice } from "#/render/slice/sliceDraw";
import type { IPicturePlace } from "#/ui/patterns/usePictureView";

import {
	drawOpening,
	type ICutShown,
	type IOpening,
	isSettled,
	PARTING_MS,
	shownNext,
	tipAt,
} from "../sliceOpening";

import type { IFound, IKeyLine } from "./inHand";
import type { TCutting } from "./useCutting";
import type { TInHand } from "./useInHand";
import type { TStageCanvases } from "./useStageCanvases";

/** How long a line is looked for in one frame, in ms: what's left of it waits for the next. */
const PLANNING_MS = 4;

/** What's seen in this frame. */
export interface ISeenNow {
	at: IPicturePlace;
	slice: TSlice;
	draft: IStroke | null;
	found: IFound | null;
}

interface IPainting {
	paint: RefObject<(now: number) => void>;
	ask: () => void;
	slice: TSlice;
	placed: IPlacedSlice;
	room: { width: number };
	viewed: IPicturePlace;
	isFitted: boolean;
	keyLine: IKeyLine | null;
	held: TInHand;
	cutting: TCutting;
	canvases: TStageCanvases;
	/** Has what's held follow the pointer first. */
	follow: () => void;
	drawOverIt: (now: ISeenNow) => void;
	onShown: () => void;
}

/** Draws a frame: a cut that opens, what's in someone's hand, or the picture at rest. */
export const usePainting = ({
	paint,
	ask,
	slice,
	placed,
	room,
	viewed,
	isFitted,
	keyLine,
	held: { hand },
	cutting: { made, find },
	canvases: { still, startMoving, movingPlace, showStill, rest },
	follow,
	drawOverIt,
	onShown,
}: IPainting) => {
	/** What's seen of a cut that's drawn or was just made, which goes on from what was seen before. */
	const shown = useRef<ICutShown | null>(null);

	const openingNow = (now: number, draft: IStroke | null, opening?: IOpening | null) => {
		const isCalm = prefersCalm();

		if (made.current) {
			const since = Math.max(now - made.current.since, 0);

			return shownNext(shown.current, made.current.opening, { now, since, isCalm });
		}

		return (
			draft &&
			shownNext(
				shown.current,
				opening ? { ...opening, tip: tipAt(opening.line, draft.line[1]) } : null,
				{ now, isCalm },
			)
		);
	};
	const paintOpening = (seen: ICutShown, at: IPicturePlace) => {
		// What's round it is there already, unless that was cut a moment ago.
		if (!made.current) {
			showStill();
		}

		const context = startMoving();

		if (context) {
			drawOpening(context, seen, movingPlace(at));
		}

		if (made.current || !isSettled(seen)) {
			ask();
		}
	};
	const paintHeld = (changed: TSlice, at: IPicturePlace) => {
		showStill();
		const context = startMoving();

		if (context) {
			const now = placedOnce(changed);
			const only = changedPieces(placed, now);
			drawSlice(context, changed, movingPlace(at), { placed: now, isMoving: true, only });
		}
	};
	const paintPinched = (at: IPicturePlace) => {
		const context = startMoving();

		if (context && still.current) {
			drawSlice(context, slice, movingPlace(at), { placed, isMoving: true });
			still.current.style.visibility = "hidden";
		}
	};

	paint.current = (now) => {
		if (room.width === 0) {
			return;
		}

		follow();
		const { stroke, slice: changed, place: pinched } = hand.current;
		const draft = stroke ?? (keyLine && !keyLine.cutId ? keyLine : null);

		if (made.current && (now - made.current.since > PARTING_MS || draft || changed || pinched)) {
			made.current = null;
		}

		const at = pinched ?? viewed;
		const found = draft && find(draft, stroke ? PLANNING_MS : undefined);

		if (draft || changed || pinched || !isFitted) {
			// The hand is on the picture itself, so none may lie over it.
			onShown();
		}

		shown.current = openingNow(now, draft, found?.opening);

		if (shown.current) {
			paintOpening(shown.current, at);
		} else if (changed) {
			paintHeld(changed, at);
		} else if (pinched) {
			paintPinched(at);
		} else {
			rest();
		}

		if (draft && hand.current.found?.draft !== draft) {
			ask();
		}

		drawOverIt({ at, slice: changed ?? slice, draft, found });
	};
};
