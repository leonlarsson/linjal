import { type PointerEvent as ReactPointerEvent, type RefObject, useRef } from "react";

import { type IPlacedSlice, pieceAt } from "#/doc/slice/placedSlice";
import { bulgeOf, type TSlice } from "#/doc/slice/sliceSchema";
import { pinchedTo, spanOf } from "#/editor/canvas/pinch";
import { distance, scale, sub, type TVec } from "#/lib/math";
import type { usePictureView } from "#/ui/patterns/usePictureView";

import { draggedCut, drawnLine } from "./followedLine";
import { EMPTY_HAND, type TGesture, type TSliceNote, type TSlicePicked } from "./inHand";
import { largestScaleIn, withLaid, withSlid } from "./laidPieces";
import type { underPointer } from "./underPointer";
import type { TCutting } from "./useCutting";
import type { TInHand } from "./useInHand";

/** How far the pointer goes before a press is a stroke, in px; a finger that only taps wobbles more. */
const STROKE_START = 6;
const STROKE_START_TOUCH = 13;
/** And before a press on a cut moves it. */
const HOLD_START = 3;
/** How far a stroke goes from one of the places kept of it to the next, in px. */
const STROKE_STEP = 4;
/** How much farther a finger reaches than a mouse. */
const TOUCH_REACH = 2;

interface IStagePointer {
	stage: RefObject<HTMLDivElement | null>;
	slice: TSlice;
	placed: IPlacedSlice;
	picked: TSlicePicked;
	view: ReturnType<typeof usePictureView>;
	held: TInHand;
	cutting: TCutting;
	under: ReturnType<typeof underPointer>;
	onPicture: (at: TVec) => TVec;
	inRoom: (spot: TVec) => TVec;
	isOnPicked: (at: TVec) => boolean;
	isFull: boolean;
	ask: () => void;
	/** Ends what the wheel was sizing. */
	settle: () => void;
	/** A press on the picture lets go of a line the keys had. */
	onPress: () => void;
	onHover: (over: { cutId: string | null; pieceId?: string | null }) => void;
	onPick: (picked: TSlicePicked) => void;
	onChange: (slice: TSlice) => void;
	onSay: (note: TSliceNote) => void;
}

/** What a finger or the mouse does on the picture, from a press to its release. */
export const useStagePointer = ({
	stage,
	slice,
	placed,
	picked,
	view: { view, zoom, moveTo, placeOf: inStage, fingers },
	held: { gesture, hand, take, moveCut, pickedPiece },
	cutting: { begin, cutBy },
	under,
	onPicture,
	inRoom,
	isOnPicked,
	isFull,
	ask,
	settle,
	onPress,
	onHover,
	onPick,
	onChange,
	onSay,
}: IStagePointer) => {
	const touches = useRef(new Map<number, TVec>());

	/** Lets go of all there is in hand; with `isKept`, once the page has taken the picture over. */
	const drop = (isKept = false) => {
		gesture.current = null;
		hand.current = isKept ? { ...EMPTY_HAND, slice: hand.current.slice } : EMPTY_HAND;
		onSay("rest");
		ask();
	};

	/** What a press takes hold of: a cut's end, its middle, the cut, the picked pattern, or nothing yet. */
	const takenAt = (at: TVec, isMouse: boolean, reach: number): TGesture => {
		const end = under.end(at, reach);

		if (end) {
			return { kind: "end", from: at, cutId: end.cut.id, end: end.end, line: end.ends };
		}

		const bent = under.middle(at, reach);

		if (bent) {
			return {
				kind: "bend",
				from: at,
				cutId: bent.cut.id,
				line: bent.ends,
				bulge: bulgeOf(bent.shape),
			};
		}

		const cut = under.cut(at, reach);

		// A mouse sees which one it's over before it presses; a finger picks it first.
		if (cut && (picked?.id === cut.cut.id || isMouse)) {
			return { kind: "line", from: at, cutId: cut.cut.id, line: cut.ends };
		}

		const one = pickedPiece();

		if (!cut && one?.piece.pattern && isOnPicked(at)) {
			return { kind: "slide", from: at, one };
		}

		const pieceId = pieceAt(placed, onPicture(at))?.id ?? null;

		return { kind: "press", from: at, cutId: cut?.cut.id ?? null, pieceId };
	};

	const press = (event: ReactPointerEvent) => {
		if (event.button > 1) {
			return;
		}

		stage.current?.setPointerCapture(event.pointerId);
		const at = inStage(event);
		const isTouch = event.pointerType === "touch";
		const now = gesture.current;
		settle();

		if (isTouch) {
			touches.current.set(event.pointerId, at);
		}

		if (isTouch && now?.kind === "slide" && touches.current.size === 2) {
			const { laid } = now.one;
			gesture.current = {
				kind: "size",
				one: now.one,
				pinch: {
					...spanOf(touches.current),
					zoom: laid.scale * zoom,
					offset: inRoom([laid.x, laid.y]),
				},
			};

			return;
		}

		if (fingers.landed(event)) {
			// A second finger makes it a pinch, whatever the first had begun.
			drop();

			return;
		}

		onPress();

		if (event.button === 1) {
			event.preventDefault();
			gesture.current = { kind: "view", from: at, x: view.x, y: view.y };

			return;
		}

		const taken = takenAt(at, event.pointerType === "mouse", isTouch ? TOUCH_REACH : 1);

		if (taken.kind === "press") {
			begin(taken.pieceId);
		}

		gesture.current = taken;
	};

	const hover = (event: ReactPointerEvent, at: TVec) => {
		if (event.pointerType === "mouse") {
			onHover({
				cutId: (under.end(at, 1)?.cut ?? under.cut(at, 1)?.cut)?.id ?? null,
				pieceId: pieceAt(placed, onPicture(at))?.id ?? null,
			});
		}
	};

	const startsAfter = (now: TGesture, isTouch: boolean) => {
		if (isTouch) {
			return STROKE_START_TOUCH;
		}

		// A click on a cut, which picks it, seldom holds quite still.
		return now.kind === "press" ? STROKE_START : HOLD_START;
	};

	/** A press that has gone far enough moves what it took, or begins a stroke. */
	const getUnderWay = (now: Exclude<TGesture, { kind: "size" | "view" }>) => {
		take({ isUnderWay: true });

		if (now.kind !== "press") {
			onSay(now.kind === "slide" ? "sliding" : "moving");

			return;
		}

		gesture.current = { kind: "stroke", from: now.from, spots: [onPicture(now.from)] };
		onHover({ cutId: null });
		onPick(null);
		onSay(isFull ? "full" : "drawing");
	};

	const move = (event: ReactPointerEvent) => {
		const at = inStage(event);
		const now = gesture.current;

		if (touches.current.has(event.pointerId)) {
			touches.current.set(event.pointerId, at);
		}

		if (now?.kind !== "size" && fingers.pinched(event)) {
			return;
		}

		if (!now) {
			hover(event, at);

			return;
		}

		if (now.kind === "view") {
			moveTo(now.x + at[0] - now.from[0], now.y + at[1] - now.from[1]);

			return;
		}

		if (now.kind !== "size" && !hand.current.isUnderWay) {
			if (distance(at, now.from) < startsAfter(now, event.pointerType === "touch")) {
				return;
			}

			getUnderWay(now);
		}

		if (gesture.current?.kind === "stroke") {
			const { spots } = gesture.current;
			const spot = onPicture(at);

			if (distance(spot, spots[spots.length - 1]) * zoom >= STROKE_STEP) {
				spots.push(spot);
			}
		}

		take({ moved: { at, shiftKey: event.shiftKey } });
		ask();
	};

	/** Has what's held follow the pointer to where it last was. */
	const follow = () => {
		const now = gesture.current;
		const { moved } = hand.current;

		if (!now || !moved) {
			return;
		}

		take({ moved: null });
		const { at, shiftKey } = moved;

		if (now.kind === "size") {
			if (touches.current.size >= 2) {
				const { zoom: to, offset } = pinchedTo(now.pinch, touches.current, {
					min: 0.001,
					max: largestScaleIn(slice) * zoom,
				});
				const [x, y] = onPicture(offset);
				take({ slice: withLaid(slice, now.one, { x, y, scale: to / zoom }) });
			}

			return;
		}

		const by = scale(sub(at, now.from), 1 / zoom);

		if (now.kind === "slide") {
			take({ slice: withSlid(slice, now.one, by) });
		} else if (now.kind === "stroke") {
			take({ stroke: drawnLine(now.spots, onPicture(at), shiftKey) });
		} else if (now.kind === "end" || now.kind === "line" || now.kind === "bend") {
			moveCut(now.cutId, ...draggedCut(now, by, shiftKey));
		}
	};

	const clicked = (cutId: string | null, pieceId: string | null) => {
		const id = cutId ?? pieceId;
		onPick(id && id !== picked?.id ? { kind: cutId ? "cut" : "piece", id } : null);
	};

	/** What letting go does with what was held; true when the page has taken the picture over. */
	const finish = (now: TGesture) => {
		follow();
		const { stroke, slice: changed } = hand.current;

		if (now.kind === "stroke") {
			if (stroke) {
				cutBy(stroke, true);
			}
		} else if (now.kind === "press") {
			clicked(now.cutId, now.pieceId);
		} else if (now.kind !== "view") {
			if (changed) {
				onChange(changed);

				return true;
			}

			onPick(now.kind === "slide" || now.kind === "size" ? null : { kind: "cut", id: now.cutId });
		}

		return false;
	};

	const release = (event: ReactPointerEvent, isDropped = false) => {
		touches.current.delete(event.pointerId);
		const wasPinch = fingers.lifted(event);
		const now = gesture.current;

		if (wasPinch || !now) {
			if (wasPinch && touches.current.size === 0) {
				drop();
			}

			return;
		}

		drop(!isDropped && finish(now));
	};

	return { press, move, release, follow, drop };
};
