import type { IPlacedCut } from "#/doc/slice/placedSlice";
import { circleOf, courseOf } from "#/doc/slice/sliceCourse";
import { bulgeOf } from "#/doc/slice/sliceSchema";
import type { IStroke } from "#/editor/slice/sliceStroke";
import { distance, lerpVec, type TVec } from "#/lib/math";
import type { IPicturePlace } from "#/ui/patterns/usePictureView";

import type { ISliceOver } from "../SliceOver";
import { aheadOf, type IOpening, tipAt } from "../sliceOpening";

import type { TLine, TSlicePicked } from "./inHand";
import { bendHandleOf } from "./underPointer";

interface IOverlay {
	at: IPicturePlace;
	/** The line that's being drawn, by hand (`isStroke`) or by the keys, and what it opens. */
	draft: IStroke | null;
	isStroke: boolean;
	opening: IOpening | null | undefined;
	/** The picked piece's outline and the cut that's shown, while nothing's drawn. */
	outline: TVec[] | undefined;
	cut: IPlacedCut | undefined;
	picked: TSlicePicked;
	/** How large the picture is shown when it's not being pinched. */
	zoom: number;
}

/** A line as far as it's drawn whole. */
const wholeOf = ({ line, shape }: IStroke): TVec[] => {
	const [from, to] = line;

	if (shape.kind === "round") {
		const circle = circleOf(lerpVec(from, to, 0.5), distance(from, to) / 2);

		return [...circle, circle[0]];
	}

	return [from, ...courseOf(line, bulgeOf(shape)).between(0, distance(from, to)), to];
};

/** A line by the keys, or one that cuts nothing, is seen whole. */
const seenWhole = ({ draft, isStroke, opening }: IOverlay) => {
	if (opening) {
		return isStroke ? null : aheadOf(opening, 0);
	}

	return draft && (isStroke ? draft.line : wholeOf(draft));
};

/** What lies over the picture at the moment, in px of the room. */
export const overlayOf = (overlay: IOverlay): ISliceOver => {
	const { at, draft, isStroke, opening, outline, cut, picked, zoom } = overlay;
	const toRoom = ([x, y]: TVec): TVec => [at.left + x * at.zoom, at.top + y * at.zoom];
	const whole = seenWhole(overlay);
	const handle = cut && bendHandleOf(cut, picked, zoom);
	const isOpening = opening && draft && isStroke;

	return {
		piece: outline && outline.length > 2 ? outline.map(toRoom) : null,
		cut: cut
			? {
					path: cut.path.map(toRoom),
					ends: cut.ends.map(toRoom) as TLine,
					middle: handle ? toRoom(handle) : null,
				}
			: whole && { path: whole.map(toRoom), ends: null, middle: null },
		ahead: isOpening ? aheadOf(opening, tipAt(opening.line, draft.line[1])).map(toRoom) : null,
	};
};
