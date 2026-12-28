import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";

import { pieceAt, placedOnce } from "#/doc/slice/placedSlice";
import { PIECES_OFFERED, type TSlice } from "#/doc/slice/sliceSchema";
import { nameOfPiece } from "#/editor/slice/slicePieces";
import type { ISliceWorld } from "#/editor/slice/sliceWorlds";
import type { TVec } from "#/lib/math";
import { hearPictures, isInSlice } from "#/render/slice/sliceDraw";

import type { IPicturePlace, usePictureView } from "../patterns/usePictureView";

import { drawOver, SliceOver } from "./SliceOver";
import type { IKeyLine, TSliceNote, TSlicePicked } from "./stage/inHand";
import { overlayOf } from "./stage/overlayOf";
import { underPointer } from "./stage/underPointer";
import { useCutting } from "./stage/useCutting";
import { useInHand } from "./stage/useInHand";
import { useNextFrame } from "./stage/useNextFrame";
import { type ISeenNow, usePainting } from "./stage/usePainting";
import { usePicturesAhead } from "./stage/usePicturesAhead";
import { sharpnessOf, useStageCanvases } from "./stage/useStageCanvases";
import { useStageKeys } from "./stage/useStageKeys";
import { useStagePointer } from "./stage/useStagePointer";
import { useWheelSizing } from "./stage/useWheelSizing";

import styles from "./SliceStage.module.css";

interface ISliceStageProps {
	slice: TSlice;
	view: ReturnType<typeof usePictureView>;
	stage: RefObject<HTMLDivElement | null>;
	drawsPinch: RefObject<(place: IPicturePlace) => void>;
	seed: number;
	/** And what the one after that opens by this. */
	seedAfter: number;
	chosen: ISliceWorld | null;
	/** Heard of by the view before it zooms: true when a piece's pattern has taken the wheel. */
	wheel: RefObject<(event: WheelEvent) => boolean>;
	picked: TSlicePicked;
	onPick: (picked: TSlicePicked) => void;
	onChange: (slice: TSlice) => void;
	/** A new cut's been made, so the next is another. */
	onCut: (slice: TSlice) => void;
	/** The first picture's on the canvas, so what stood in for it can go. */
	onShown: () => void;
	onSay: (note: TSliceNote) => void;
}

/** What a screen reader says of the picture, and which keys do something now. */
const labelOf = (
	pieces: number,
	keyLine: IKeyLine | null,
	picked: TSlicePicked,
	piece: string | null | undefined,
) => {
	if (keyLine?.shape.kind === "round") {
		return `A round window. The arrow keys move it, plus and minus size it, ${keyLine.cutId ? "and" : "B makes it a line, and"} Enter cuts`;
	}

	if (keyLine) {
		return "A line to cut along. The arrow keys move it, with Shift they turn it, B bends it, and Enter cuts";
	}

	if (picked) {
		return piece
			? `${piece}, a piece of the picture. With Shift the arrow keys slide its pattern, plus and minus size it`
			: "A cut. Enter takes it to move";
	}

	return `Picture of ${pieces} ${pieces === 1 ? "piece" : "pieces"}. Enter starts a cut, and the arrow keys pick a piece or a cut`;
};

/**
 * The picture, in all the room there is.
 * A stroke across it cuts it, and what's on the other side shows in the opening behind the pointer.
 * A cut is taken by an end to turn it, and a click picks a piece or a cut.
 */
export const SliceStage = ({
	slice,
	view,
	drawsPinch,
	stage,
	seed,
	seedAfter,
	chosen,
	wheel,
	picked,
	onPick,
	onChange,
	onCut,
	onShown,
	onSay,
}: ISliceStageProps) => {
	const { room, isFitted, zoom, left, top, placeOf: inStage } = view;
	const over = useRef<SVGSVGElement>(null);
	const [keyLine, setKeyLine] = useState<IKeyLine | null>(null);
	const [hovered, setHovered] = useState<string | null>(null);
	const [pieceUnder, setPieceUnder] = useState<string | null>(null);
	const isFull = slice.pieces.length >= PIECES_OFFERED;
	const placed = placedOnce(slice);
	const viewed: IPicturePlace = { left, top, zoom };
	const onPicture = ([x, y]: TVec): TVec => [(x - left) / zoom, (y - top) / zoom];
	const inRoom = ([x, y]: TVec): TVec => [left + x * zoom, top + y * zoom];

	const { paint, ask } = useNextFrame();
	const held = useInHand({ slice, picked, ask });
	const { gesture, hand, take, pickedIn } = held;
	const nexts = usePicturesAhead({
		slice,
		placed,
		seed,
		seedAfter,
		chosen,
		pieceUnder,
		shownScale: zoom * sharpnessOf(window.devicePixelRatio),
		ask,
	});
	const cutting = useCutting({ slice, placed, seed, nexts, held, onCut });
	const { made } = cutting;
	const canvases = useStageCanvases({ slice, placed, room, viewed, ask, onShown });
	const pickedNow = pickedIn(placed);
	const isOnPicked = (at: TVec) =>
		pickedNow !== undefined && pieceAt(placed, onPicture(at))?.id === pickedNow.piece.id;
	const { wheeled, settle, hold } = useWheelSizing({
		slice,
		wheel,
		held,
		zoom,
		inStage,
		onPicture,
		isOnPicked,
		ask,
		onChange,
	});
	const { press, move, release, follow, drop } = useStagePointer({
		stage,
		slice,
		placed,
		picked,
		view,
		held,
		cutting,
		under: underPointer({ placed, picked, zoom, inRoom }),
		onPicture,
		inRoom,
		isOnPicked,
		isFull,
		ask,
		settle,
		onPress: () => setKeyLine(null),
		onHover: ({ cutId, pieceId }) => {
			setHovered(cutId);

			if (pieceId !== undefined) {
				setPieceUnder(pieceId);
			}
		},
		onPick,
		onChange,
		onSay,
	});

	/** The cut whose line shows: the one held, picked or pointed at. */
	const shownCutId = () => {
		const now = gesture.current;

		if (keyLine?.cutId) {
			return keyLine.cutId;
		}

		if (now && "cutId" in now && now.kind !== "press") {
			return now.cutId;
		}

		return picked?.kind === "cut" ? picked.id : hovered;
	};
	const drawOverIt = ({ at, slice: seen, draft, found }: ISeenNow) => {
		if (!over.current) {
			return;
		}

		const now = placedOnce(seen);
		const cutId = shownCutId();
		drawOver(
			over.current,
			overlayOf({
				at,
				draft,
				isStroke: hand.current.stroke !== null,
				opening: found?.opening,
				outline: draft ? undefined : pickedIn(now)?.outline,
				cut: draft ? undefined : now.cuts.find((one) => one.cut.id === cutId),
				picked,
				zoom,
			}),
		);
	};
	usePainting({
		paint,
		ask,
		slice,
		placed,
		room,
		viewed,
		isFitted,
		keyLine,
		held,
		cutting,
		canvases,
		follow,
		drawOverIt,
		onShown,
	});
	drawsPinch.current = (place) => {
		take({ place });
		paint.current(performance.now());
	};
	useLayoutEffect(() => {
		if (!gesture.current && !wheeled.current && !keyLine) {
			take({ slice: null });
		}

		if (made.current && made.current.opening.after !== slice) {
			made.current = null;
		}

		paint.current(performance.now());
	});
	const heard = useRef<(key: string) => void>(() => {});
	heard.current = (key) => {
		if (isInSlice(slice, key)) {
			canvases.goStale();
		}

		// Not while something moves: it changes to the finer one once that's at rest.
		if (gesture.current?.kind !== "press") {
			ask();
		}
	};
	useEffect(() => hearPictures((key) => heard.current(key)), []);

	useStageKeys({
		stage,
		slice,
		placed,
		picked,
		keyLine,
		setKeyLine,
		held,
		cutting,
		isFull,
		hold,
		drop,
		onPick,
		onChange,
		onSay,
	});

	const isOverPattern = pickedNow?.piece.pattern && pieceUnder === pickedNow.piece.id;

	return (
		// biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields
		<div
			ref={stage}
			className={styles.stage}
			role="group"
			// biome-ignore lint/a11y/noNoninteractiveTabindex: it's cut and its pieces are picked from here
			tabIndex={0}
			aria-label={labelOf(
				slice.pieces.length,
				keyLine,
				picked,
				pickedNow && nameOfPiece(pickedNow.piece),
			)}
			data-holds={hovered ? "cut" : isOverPattern ? "pattern" : undefined}
			onPointerDown={press}
			onPointerMove={move}
			onPointerUp={(event) => release(event)}
			onPointerCancel={(event) => release(event, true)}
			onPointerLeave={() => {
				setHovered(null);
				setPieceUnder(null);
			}}
		>
			<canvas ref={canvases.still} className={styles.canvas} />

			<canvas ref={canvases.moving} className={styles.canvas} hidden />

			<SliceOver ref={over} />
		</div>
	);
};
