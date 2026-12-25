import { useHotkeys } from "@tanstack/react-hotkeys";
import {
	type PointerEvent as ReactPointerEvent,
	type RefObject,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";

import {
	FRAME_SIDE,
	frameOfLaid,
	hasNoSliver,
	type ICutPlan,
	type ILaidPattern,
	type IPlacedCut,
	type IPlacedPiece,
	laidPattern,
	PIECES_OFFERED,
	pieceAt,
	placedSlice,
	planCut,
	type TSlice,
	type TSliceCut,
	withCutAt,
	withoutCut,
} from "#/doc/slice";
import { type IPinchStart, pinchedTo, spanOf, wheelAsks } from "#/editor/pinch";
import { cutThrough, nameOfPiece, nextIn, withPiece } from "#/editor/slices";
import type { ISliceWorld } from "#/editor/sliceWorlds";
import { hotkeyWhen } from "#/editor/typing";
import { prefersCalm } from "#/lib/calm";
import {
	add,
	clamp,
	degToRad,
	distance,
	dot,
	lerp,
	lerpVec,
	normalize,
	scale,
	sub,
	type TVec,
} from "#/lib/math";
import {
	drawSlice,
	type ISlicePlace,
	isDrawnSharp,
	prepare,
	traceOutline,
	useSlicePictures,
} from "#/render/sliceDraw";

import { useArrows } from "../kit";
import type { usePictureView } from "../usePictureView";

import styles from "./SliceStage.module.css";

/** How far the pointer goes before a press is a stroke, in px; a finger that only taps wobbles more. */
const STROKE_START = 6;
const STROKE_START_TOUCH = 13;
/** And before a press on a cut moves it. */
const HOLD_START = 3;
/** How near a cut, or one of its ends, has to be to be taken hold of, in px; for a finger, twice that. */
const REACH = 6;
const END_REACH = 13;
/** What an arrow key moves a line by, as a share of the picture's shorter side, and turns it by. */
const NUDGE = 0.02;
const NUDGE_TURN = 3;
/** A stroke this near to straight across, straight down or halfway between is that, in degrees. */
const CATCH_TURN = 1.5;
/** With Shift it's one of these, in degrees. */
const SHIFT_TURN = 15;
/** How far a cut opens behind the pointer, as a share of the shorter side, and how steeply from its tip. */
const OPENING = 0.2;
const OPENING_STEEP = 0.5;
/** Let go, it opens all the way in so long, in ms, */
const OPENED_MS = 300;
/** while its sides part, as far as this share of the shorter side, and settle. */
const PARTING = 0.034;
const PARTING_MS = 760;
/** How much larger a pattern may be sized by hand than it's made. */
const LARGEST_SCALE = 8;
/** How long the wheel rests before what it sized is a step to undo, in ms. */
const WHEEL_RESTS = 350;

export type TSlicePicked = { kind: "piece" | "cut"; id: string } | null;

type TLine = [TVec, TVec];

type TGesture =
	| { kind: "press"; from: TVec; cutId: string | null; pieceId: string | null }
	| { kind: "stroke"; from: TVec }
	| { kind: "end"; from: TVec; cutId: string; end: 0 | 1; line: TLine }
	| { kind: "line"; from: TVec; cutId: string; line: TLine }
	| { kind: "slide"; from: TVec; one: IPlacedPiece }
	| { kind: "size"; one: IPlacedPiece; pinch: IPinchStart }
	| { kind: "view"; from: TVec; x: number; y: number };

interface ISliceStageProps {
	slice: TSlice;
	/** The picture's view, and the element it's shown in. */
	view: ReturnType<typeof usePictureView>;
	stage: RefObject<HTMLDivElement | null>;
	/** What the next cut opens goes by this, or is the one that's chosen. */
	seed: number;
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

/** What's under way, for the line at the foot. */
export type TSliceNote = "rest" | "drawing" | "full" | "keyboard" | "moving" | "sliding";

const turnedTo = ([from, to]: TLine, degrees: number): TLine => {
	const long = distance(from, to);
	return [
		from,
		add(from, [Math.cos(degToRad(degrees)) * long, Math.sin(degToRad(degrees)) * long]),
	];
};

/** A line caught by the nearest straight one, or with Shift by the nearest of a few. */
const caught = (line: TLine, isHeldStraight: boolean): TLine => {
	const [across, down] = sub(line[1], line[0]);
	const turn = (Math.atan2(down, across) * 180) / Math.PI;
	if (isHeldStraight) {
		return turnedTo(line, Math.round(turn / SHIFT_TURN) * SHIFT_TURN);
	}
	const straight = Math.round(turn / 45) * 45;
	return Math.abs(turn - straight) < CATCH_TURN ? turnedTo(line, straight) : line;
};

const distanceToLine = (at: TVec, [from, to]: TLine) => {
	const way = sub(to, from);
	const share = dot(sub(at, from), way) / Math.max(dot(way, way), 1);
	return distance(at, lerpVec(from, to, Math.min(Math.max(share, 0), 1)));
};

/** Ids for a cut that's only being drawn, and what comes on its other side. */
const NEXT_ID = "next";

/** A cut that opens: the picture before it, with it, and how far along its line the knife is. */
interface IOpening {
	before: TSlice;
	after: TSlice;
	cutId: string;
	/** Its line from where the hand began, and which side of that is new: its right for 1. */
	line: TLine;
	side: 1 | -1;
	/** How far along the line the tip is, in the picture's px. */
	tip: number;
	/** Since when it's let go, or null while it's drawn. */
	since: number | null;
}

/** Up quickly and slowly to rest. */
const settling = (share: number) => 1 - (1 - share) ** 3;

/** How far a cut's sides are apart so long after it's made, beside how far they part at the most. */
const partingAt = (seconds: number) => 1.55 * Math.exp(-7 * seconds) * Math.sin(15 * seconds);

const BLADE_STEPS = 24;

/**
 * The part of a picture a cut has opened: like cloth behind the scissors, a point at the tip and
 * wider the further behind it. `past` is how much of the near side is in it too, for the gap.
 */
const openedArea = (
	{ line: [from, to], side, tip }: IOpening,
	{ open, steep, past }: { open: number; steep: number; past: number },
	before: number,
): TVec[] => {
	const way = normalize(sub(to, from));
	const across: TVec = [-way[1] * side, way[0] * side];
	const spots = Array.from({ length: BLADE_STEPS + 1 }, (_, at) => {
		const behind = ((tip + before) * at * at) / (BLADE_STEPS * BLADE_STEPS);
		const wide = open * (1 - Math.exp((-steep * behind) / open));
		return { on: add(from, scale(way, tip - behind)), wide };
	});
	return [
		...spots.map(({ on, wide }) => add(on, scale(across, wide))),
		...spots.map(({ on, wide }) => sub(on, scale(across, Math.min(wide, past)))).reverse(),
	];
};

/**
 * The picture, in all the room there is. A stroke across it cuts it, and what's on the other side
 * shows in the opening behind the pointer; a cut is taken by an end to turn it, and a click picks a
 * piece or a cut. A picked piece's pattern is slid by a drag and sized by the wheel or two fingers,
 * which zoom the picture anywhere else.
 */
export const SliceStage = ({
	slice,
	view: { room, view, zoom, left, top, moveTo, placeOf: inStage, fingers },
	stage,
	seed,
	chosen,
	wheel,
	picked,
	onPick,
	onChange,
	onCut,
	onShown,
	onSay,
}: ISliceStageProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const gesture = useRef<TGesture | null>(null);
	/** The line being drawn, or the one the arrow keys move, in the picture's px. */
	const [stroke, setStroke] = useState<TLine | null>(null);
	const [keyLine, setKeyLine] = useState<{ line: TLine; cutId: string | null } | null>(null);
	/** The picture as a cut that's moved has it, until it's let go. */
	const [inHand, setInHand] = useState<TSlice | null>(null);
	const [hovered, setHovered] = useState<string | null>(null);
	const [pieceUnder, setPieceUnder] = useState<string | null>(null);
	useSlicePictures();
	const short = Math.min(slice.width, slice.height);
	const sharpness = Math.min(window.devicePixelRatio || 1, 2);
	const place = useMemo<ISlicePlace>(
		() => ({ x: left * sharpness, y: top * sharpness, scale: zoom * sharpness }),
		[left, top, zoom, sharpness],
	);

	// What a cut would open is made before there's a hand on the picture: small for every piece it may
	// start in, and as sharp as it'll be for the one the pointer is over.
	const nexts = useMemo(
		() => new Map(slice.pieces.map(({ id }) => [id, nextIn(slice, id, seed, chosen)])),
		[slice, seed, chosen],
	);
	const likeliest = pieceUnder ?? slice.pieces[0].id;
	useEffect(() => {
		if (slice.pieces.length < PIECES_OFFERED) {
			const sharp = nexts.get(likeliest);
			if (sharp) {
				prepare(sharp, (place.scale * short) / FRAME_SIDE);
			}
			for (const next of nexts.values()) {
				prepare(next);
			}
		}
	}, [nexts, likeliest, slice, place, short]);

	const line = stroke ?? (keyLine && !keyLine.cutId ? keyLine.line : null);
	const plan = useMemo<ICutPlan | null>(
		() => line && planCut(slice, line[0], line[1]),
		[slice, line],
	);
	/** The piece a stroke began in, whose other side is what opens however far it goes on. */
	const beganIn = useRef<string | null>(null);
	const nextFor = ({ of }: ICutPlan) =>
		nexts.get(beganIn.current && of.includes(beganIn.current) ? beganIn.current : of[0]);
	const next =
		plan &&
		cutThrough(slice, plan, seed, { idOf: (at) => `${NEXT_ID}${at + 1}`, next: nextFor(plan) });
	const shown = inHand ?? slice;
	const isFull = slice.pieces.length >= PIECES_OFFERED;
	const placed = useMemo(() => placedSlice(shown), [shown]);

	/** A cut's opening, from the stroke that makes it. */
	const openingOf = (after: TSlice, [from, to]: TLine): IOpening | null => {
		const cut = after.cuts[after.cuts.length - 1];
		const ends = placedSlice(after, () => 0).cuts.find((one) => one.cut.id === cut.id)?.ends;
		if (!ends) {
			return null;
		}
		const isAlong = dot(sub(ends[1], ends[0]), sub(to, from)) >= 0;
		const own: TLine = isAlong ? ends : [ends[1], ends[0]];
		const tip = dot(sub(to, own[0]), normalize(sub(own[1], own[0])));
		return {
			before: slice,
			after,
			cutId: cut.id,
			line: own,
			side: isAlong ? 1 : -1,
			tip: Math.max(tip, 1),
			since: null,
		};
	};
	const drawing = next && line && openingOf(next, line);

	/** The cut that was just made, until it's open and its sides have settled. */
	const made = useRef<IOpening | null>(null);
	const paint = useRef<(now: number) => void>(() => {});
	paint.current = (now) => {
		const context = canvas.current?.getContext("2d");
		if (!canvas.current || !context || room.width === 0) {
			return;
		}
		const [width, height] = [room.width, room.height].map((side) => Math.round(side * sharpness));
		if (canvas.current.width !== width || canvas.current.height !== height) {
			canvas.current.width = width;
			canvas.current.height = height;
		}
		context.setTransform(1, 0, 0, 1, 0, 0);
		context.clearRect(0, 0, width, height);
		if (made.current && made.current.after !== shown) {
			made.current = null;
		}
		const opening = made.current ?? drawing;
		if (!opening) {
			drawSlice(context, shown, place, { placed });
			return;
		}
		const { after, before, cutId, line: own, tip, since } = opening;
		const seconds = since === null ? 0 : (now - since) / 1000;
		const share = settling(clamp((seconds * 1000) / OPENED_MS, 0, 1));
		const gapOf = ({ id }: TSliceCut) =>
			Math.max(after.gap + (id === cutId && since !== null ? partingAt(seconds) * PARTING : 0), 0) *
			short;
		const parted = placedSlice(after, gapOf);
		const drawAfter = () =>
			drawSlice(context, after, place, {
				placed: parted,
				hasGap: after.gap > 0 || since !== null,
			});
		if (share >= 1) {
			drawAfter();
			return;
		}
		const far = Math.hypot(after.width, after.height);
		drawSlice(context, before, place);
		context.save();
		const area = openedArea(
			{ ...opening, tip: lerp(tip, distance(...own) + far, share) },
			{
				open: lerp(OPENING * short, far * 1.5, share),
				steep: lerp(OPENING_STEEP, 5, share),
				past: gapOf(after.cuts[after.cuts.length - 1]),
			},
			// On past where it began, or a side of the picture that's aslant would keep a corner of it.
			short,
		);
		traceOutline(context, area, place);
		context.clip();
		drawAfter();
		context.restore();
	};
	const frame = useRef(0);
	const play = (opening: IOpening) => {
		if (prefersCalm()) {
			return;
		}
		const since = performance.now();
		made.current = { ...opening, since };
		const step = (now: number) => {
			if (made.current && now - since > PARTING_MS) {
				made.current = null;
			}
			paint.current(now);
			if (made.current) {
				frame.current = requestAnimationFrame(step);
			}
		};
		cancelAnimationFrame(frame.current);
		frame.current = requestAnimationFrame(step);
	};
	useEffect(() => () => cancelAnimationFrame(frame.current), []);
	useLayoutEffect(() => {
		paint.current(performance.now());
	});
	const isShown = room.width > 0 && isDrawnSharp(shown, place.scale, placed);
	useEffect(() => {
		if (isShown) {
			onShown();
		}
	}, [isShown, onShown]);

	const onPicture = ([x, y]: TVec): TVec => [(x - left) / zoom, (y - top) / zoom];
	const inRoom = ([x, y]: TVec): TVec => [left + x * zoom, top + y * zoom];

	const pickedPiece =
		picked?.kind === "piece"
			? placed.pieces.find(({ piece }) => piece.id === picked.id)
			: undefined;
	const isOnPicked = (at: TVec) =>
		pickedPiece && pieceAt(placed, onPicture(at))?.id === pickedPiece.piece.id;
	/** The picture with a piece's pattern lying elsewhere, as near to that as still fills the piece. */
	const withLaid = ({ piece, seated }: IPlacedPiece, laid: ILaidPattern) => {
		const kept = laidPattern({ ...piece, frame: frameOfLaid(laid, piece, slice) }, seated, slice);
		return withPiece(slice, { ...piece, frame: frameOfLaid(kept, piece, slice) });
	};
	/** A pattern so many times larger, with a place in it staying where it is. */
	const sizedBy = (one: IPlacedPiece, by: number, [middleX, middleY]: TVec) => {
		const { x, y, scale: now } = one.laid;
		const nowhere = { x: 0.5, y: 0.5, scale: 0.02 };
		const cover = laidPattern({ ...one.piece, frame: nowhere }, one.seated, slice).scale;
		const largest = Math.max((LARGEST_SCALE * short) / FRAME_SIDE, cover);
		const times = clamp(now * by, cover, largest) / now;
		return withLaid(one, {
			x: middleX - (middleX - x) * times,
			y: middleY - (middleY - y) * times,
			scale: now * times,
		});
	};

	// The wheel over a picked piece is for its pattern; a run of it is one step to undo.
	const wheeled = useRef<{ slice: TSlice; rests: number } | null>(null);
	const settle = () => {
		if (wheeled.current) {
			window.clearTimeout(wheeled.current.rests);
			onChange(wheeled.current.slice);
			wheeled.current = null;
			setInHand(null);
		}
	};
	const settleNow = useRef(settle);
	settleNow.current = settle;
	const hold = (next: TSlice) => {
		window.clearTimeout(wheeled.current?.rests);
		wheeled.current = {
			slice: next,
			rests: window.setTimeout(() => settleNow.current(), WHEEL_RESTS),
		};
		setInHand(next);
	};
	useEffect(() => () => window.clearTimeout(wheeled.current?.rests), []);
	wheel.current = (event) => {
		const at = inStage(event);
		if (!pickedPiece?.piece.pattern || gesture.current || !isOnPicked(at)) {
			return false;
		}
		const asked = wheelAsks(event);
		if ("zoomBy" in asked) {
			hold(sizedBy(pickedPiece, asked.zoomBy, onPicture(at)));
		} else {
			const { x, y, scale: now } = pickedPiece.laid;
			const [dx, dy] = asked.moveBy;
			hold(withLaid(pickedPiece, { x: x + dx / zoom, y: y + dy / zoom, scale: now }));
		}
		return true;
	};

	const reachOf = (event: ReactPointerEvent) => (event.pointerType === "touch" ? 2 : 1);
	const endUnder = (at: TVec, reach: number) => {
		const near = placed.cuts.flatMap(({ cut, ends }) =>
			([0, 1] as const).map((end) => ({ cut, ends, end, far: distance(inRoom(ends[end]), at) })),
		);
		// Where several meet, the one that's picked.
		return near
			.filter(({ far }) => far <= END_REACH * reach)
			.sort(
				(one, other) =>
					Number(other.cut.id === picked?.id) - Number(one.cut.id === picked?.id) ||
					one.far - other.far,
			)[0];
	};
	const cutUnder = (at: TVec, reach: number): IPlacedCut | undefined =>
		placed.cuts
			.map((one) => ({ one, far: distanceToLine(at, one.ends.map(inRoom) as TLine) }))
			.filter(({ far }) => far <= REACH * reach)
			.sort((one, other) => one.far - other.far)[0]?.one;

	/** The fingers there are, for two on a picked piece. */
	const touches = useRef(new Map<number, TVec>());
	const press = (event: ReactPointerEvent) => {
		if (event.button > 1) {
			return;
		}
		stage.current?.setPointerCapture(event.pointerId);
		settle();
		const at = inStage(event);
		const isTouch = event.pointerType === "touch";
		if (isTouch) {
			touches.current.set(event.pointerId, at);
		}
		const held = gesture.current;
		if (isTouch && held?.kind === "slide" && touches.current.size === 2) {
			// Two fingers on the pattern size it.
			const { laid } = held.one;
			gesture.current = {
				kind: "size",
				one: held.one,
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
		setKeyLine(null);
		if (event.button === 1) {
			event.preventDefault();
			gesture.current = { kind: "view", from: at, x: view.x, y: view.y };
			return;
		}
		const reach = reachOf(event);
		const end = endUnder(at, reach);
		if (end) {
			gesture.current = {
				kind: "end",
				from: at,
				cutId: end.cut.id,
				end: end.end,
				line: end.ends,
			};
			return;
		}
		const cut = cutUnder(at, reach);
		// A mouse sees which one it's over before it presses; a finger picks it first.
		if (cut && (picked?.id === cut.cut.id || event.pointerType === "mouse")) {
			gesture.current = { kind: "line", from: at, cutId: cut.cut.id, line: cut.ends };
			return;
		}
		if (!cut && pickedPiece?.piece.pattern && isOnPicked(at)) {
			gesture.current = { kind: "slide", from: at, one: pickedPiece };
			return;
		}
		const pieceId = pieceAt(placed, onPicture(at))?.id ?? null;
		beganIn.current = pieceId;
		gesture.current = { kind: "press", from: at, cutId: cut?.cut.id ?? null, pieceId };
	};

	/** Moves a cut, as far as it leaves no sliver. */
	const moveCut = (cutId: string, to: TLine) => {
		const moved = withCutAt(slice, cutId, to);
		if (hasNoSliver(moved, slice)) {
			setInHand(moved);
			return true;
		}
		return false;
	};

	const move = (event: ReactPointerEvent) => {
		const at = inStage(event);
		const now = gesture.current;
		if (touches.current.has(event.pointerId)) {
			touches.current.set(event.pointerId, at);
		}
		if (now?.kind === "size") {
			if (touches.current.size >= 2) {
				const { zoom: to, offset } = pinchedTo(now.pinch, touches.current, {
					min: 0.001,
					max: ((LARGEST_SCALE * short) / FRAME_SIDE) * zoom,
				});
				const [x, y] = onPicture(offset);
				setInHand(withLaid(now.one, { x, y, scale: to / zoom }));
			}
			return;
		}
		if (fingers.pinched(event)) {
			return;
		}
		if (!now) {
			if (event.pointerType === "mouse") {
				setHovered((endUnder(at, 1)?.cut ?? cutUnder(at, 1)?.cut)?.id ?? null);
				setPieceUnder(pieceAt(placed, onPicture(at))?.id ?? null);
			}
			return;
		}
		const by = scale(sub(at, now.from), 1 / zoom);
		if (now.kind === "view") {
			moveTo(now.x + at[0] - now.from[0], now.y + at[1] - now.from[1]);
			return;
		}
		if (now.kind !== "press" && now.kind !== "stroke" && !inHand) {
			// A click on a cut, which picks it, seldom holds quite still.
			if (
				distance(at, now.from) < (event.pointerType === "touch" ? STROKE_START_TOUCH : HOLD_START)
			) {
				return;
			}
		}
		if (now.kind === "slide") {
			const { x, y, scale: size } = now.one.laid;
			setInHand(withLaid(now.one, { x: x + by[0], y: y + by[1], scale: size }));
			onSay("sliding");
			return;
		}
		if (now.kind === "end") {
			const kept = now.line[1 - now.end];
			const [, dragged] = caught([kept, add(now.line[now.end], by)], event.shiftKey);
			moveCut(now.cutId, now.end === 0 ? [dragged, kept] : [kept, dragged]);
			onSay("moving");
			return;
		}
		if (now.kind === "line") {
			moveCut(now.cutId, [add(now.line[0], by), add(now.line[1], by)]);
			onSay("moving");
			return;
		}
		const starts = event.pointerType === "touch" ? STROKE_START_TOUCH : STROKE_START;
		if (now.kind === "press" && distance(at, now.from) >= starts) {
			gesture.current = { kind: "stroke", from: now.from };
			setHovered(null);
			onPick(null);
		}
		if (gesture.current?.kind === "stroke") {
			setStroke(caught([onPicture(now.from), onPicture(at)], event.shiftKey));
			onSay(isFull ? "full" : "drawing");
		}
	};

	const drop = () => {
		gesture.current = null;
		setStroke(null);
		setInHand(null);
		onSay("rest");
	};

	const cutBy = (through: ICutPlan | null) => {
		if (through) {
			const cut = cutThrough(slice, through, seed, { next: nextFor(through) });
			onCut(cut);
			// By the keys there's no pointer: it runs along the line from its start.
			const opening = line && openingOf(cut, stroke ? line : [line[0], line[0]]);
			if (opening) {
				play(opening);
			}
		}
	};

	const release = (event: ReactPointerEvent, isDropped = false) => {
		touches.current.delete(event.pointerId);
		const wasPinch = fingers.lifted(event);
		const now = gesture.current;
		if (wasPinch || !now) {
			return;
		}
		if (!isDropped) {
			if (now.kind === "stroke") {
				cutBy(plan);
			} else if (now.kind === "press") {
				const hit: TSlicePicked = now.cutId
					? { kind: "cut", id: now.cutId }
					: now.pieceId
						? { kind: "piece", id: now.pieceId }
						: null;
				onPick(hit?.id === picked?.id ? null : hit);
			} else if (now.kind !== "view") {
				if (inHand) {
					onChange(inHand);
				} else if (now.kind === "slide" || now.kind === "size") {
					onPick(null);
				} else {
					onPick({ kind: "cut", id: now.cutId });
				}
			}
		}
		drop();
	};

	// The keyboard: the arrows go from one piece or cut to the next, Enter takes a line in hand,
	// and the arrows then move that until Enter lets it go.
	const all: NonNullable<TSlicePicked>[] = [
		...slice.pieces.map(({ id }) => ({ kind: "piece" as const, id })),
		...slice.cuts.map(({ id }) => ({ kind: "cut" as const, id })),
	];
	const take = (cutId: string | null) => {
		const known = placed.cuts.find(({ cut }) => cut.id === cutId);
		const { width, height } = slice;
		const middle = height > width ? [0, height * 0.45, width, height * 0.55] : null;
		const [x0, y0, x1, y1] = middle ?? [width * 0.58, 0, width * 0.42, height];
		setKeyLine({
			cutId,
			line: known?.ends ?? [
				[x0, y0],
				[x1, y1],
			],
		});
		onSay(isFull && !cutId ? "full" : "keyboard");
	};
	useArrows(stage, {
		name: "Move cut",
		onMove: (dx, dy, event) => {
			if (!keyLine && event.shiftKey && pickedPiece) {
				const { x, y, scale: size } = pickedPiece.laid;
				const by = NUDGE * short;
				hold(withLaid(pickedPiece, { x: x + dx * by, y: y + dy * by, scale: size }));
				return;
			}
			if (!keyLine) {
				const at = all.findIndex(({ id }) => id === picked?.id);
				const to = at < 0 ? (dx + dy > 0 ? 0 : all.length - 1) : at + Math.sign(dx + dy);
				onPick(all[(to + all.length) % all.length]);
				return;
			}
			const [from, to] = keyLine.line;
			const middle = lerpVec(from, to, 0.5);
			const turn = degToRad(Math.sign(dx + dy) * NUDGE_TURN);
			const half = sub(to, middle);
			const turnedHalf: TVec = [
				half[0] * Math.cos(turn) - half[1] * Math.sin(turn),
				half[0] * Math.sin(turn) + half[1] * Math.cos(turn),
			];
			const by: TVec = [dx * NUDGE * short, dy * NUDGE * short];
			const moved: TLine = event.shiftKey
				? [sub(middle, turnedHalf), add(middle, turnedHalf)]
				: [add(from, by), add(to, by)];
			const isOver = [moved[0], moved[1], lerpVec(moved[0], moved[1], 0.5)].some(
				([x, y]) => x >= 0 && y >= 0 && x <= slice.width && y <= slice.height,
			);
			if (keyLine.cutId ? moveCut(keyLine.cutId, moved) : isOver) {
				setKeyLine({ ...keyLine, line: moved });
			}
		},
	});
	const onStage = (target: EventTarget | null) => target === stage.current;
	const letGo = () => {
		setKeyLine(null);
		setInHand(null);
		onSay("rest");
	};
	const sizeBy = (by: number) => {
		if (pickedPiece && !keyLine) {
			const { outline } = pickedPiece;
			const middle = outline.reduce((sum, spot) => add(sum, scale(spot, 1 / outline.length)), [
				0, 0,
			] as TVec);
			hold(sizedBy(pickedPiece, by, middle));
		}
	};
	const keys = [
		{ hotkey: "=" as const, name: "Pattern larger", run: () => sizeBy(1.1) },
		{ hotkey: "-" as const, name: "Pattern smaller", run: () => sizeBy(1 / 1.1) },
		{
			hotkey: "Enter" as const,
			name: "Cut with the keyboard",
			run: () => {
				if (!keyLine) {
					take(picked?.kind === "cut" ? picked.id : null);
					return;
				}
				if (!keyLine.cutId) {
					beganIn.current = null;
					cutBy(plan);
				} else if (inHand) {
					onChange(inHand);
				}
				letGo();
			},
		},
		{
			hotkey: "Escape" as const,
			name: "Let go of a cut",
			run: () => {
				if (gesture.current) {
					drop();
				} else if (keyLine) {
					letGo();
				} else {
					onPick(null);
				}
			},
		},
		...(["Delete", "Backspace"] as const).map((hotkey) => ({
			hotkey,
			name: "Remove cut",
			run: () => {
				if (picked?.kind === "cut") {
					letGo();
					onChange(withoutCut(slice, picked.id));
					onPick(null);
				}
			},
		})),
	];
	useHotkeys(
		keys.map(({ hotkey, name, run }) => {
			const { callback, options } = hotkeyWhen(onStage, run);
			return { hotkey, callback, options: { ...options, meta: { name } } };
		}),
		{ target: stage },
	);

	const heldId =
		keyLine?.cutId ??
		(gesture.current?.kind === "end" || gesture.current?.kind === "line"
			? gesture.current.cutId
			: picked?.kind === "cut"
				? picked.id
				: hovered);
	const heldCut = !line && placed.cuts.find(({ cut }) => cut.id === heldId);
	/** Where a stroke has yet to cut, ahead of the pointer. */
	const aheadOf = ({ line: [from, to], tip }: IOpening): TLine => {
		const way = normalize(sub(to, from));
		return [add(from, scale(way, Math.min(tip, distance(from, to)))), to];
	};
	const ahead = drawing && stroke && aheadOf(drawing);
	const drawn = drawing && !stroke ? drawing.line : line;
	const saidPiece = pickedPiece && nameOfPiece(pickedPiece.piece);
	return (
		// biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields
		<div
			ref={stage}
			className={styles.stage}
			role="group"
			// biome-ignore lint/a11y/noNoninteractiveTabindex: it's cut and its pieces are picked from here
			tabIndex={0}
			aria-label={
				keyLine
					? "A line to cut along. The arrow keys move it, with Shift they turn it, and Enter cuts"
					: picked
						? `${saidPiece ? `${saidPiece}, a piece of the picture. With Shift the arrow keys slide its pattern, plus and minus size it` : "A cut. Enter takes it to move"}`
						: `Picture of ${slice.pieces.length} ${slice.pieces.length === 1 ? "piece" : "pieces"}. Enter starts a cut, and the arrow keys pick a piece or a cut`
			}
			data-holds={
				line
					? undefined
					: hovered
						? "cut"
						: pickedPiece?.piece.pattern && pieceUnder === pickedPiece.piece.id
							? "pattern"
							: undefined
			}
			onPointerDown={press}
			onPointerMove={move}
			onPointerUp={(event) => release(event)}
			onPointerCancel={(event) => release(event, true)}
			onPointerLeave={() => {
				setHovered(null);
				setPieceUnder(null);
			}}
		>
			<canvas ref={canvas} className={styles.canvas} />

			<svg className={styles.over} aria-hidden>
				{pickedPiece && pickedPiece.outline.length > 2 && !line && (
					<Outline spots={pickedPiece.outline.map(inRoom)} />
				)}

				{heldCut && <CutLine ends={heldCut.ends.map(inRoom) as TLine} hasHandles />}

				{ahead ? (
					<AheadLine ends={ahead.map(inRoom) as TLine} />
				) : (
					drawn && <CutLine ends={drawn.map(inRoom) as TLine} hasHandles />
				)}
			</svg>
		</div>
	);
};

const Outline = ({ spots }: { spots: TVec[] }) => {
	const points = spots.map((spot) => spot.join()).join(" ");
	return (
		<>
			<polygon className={`${styles.piece} ${styles.under}`} points={points} />

			<polygon className={`${styles.piece} ${styles.line}`} points={points} />
		</>
	);
};

/** Where a cut will go on to from the pointer. */
const AheadLine = ({ ends: [from, to] }: { ends: TLine }) => (
	<g>
		<line className={styles.aheadUnder} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} />

		<line className={styles.ahead} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} />
	</g>
);

/** How far inside a cut's end its handle is, so it's whole at the window's edge, in px. */
const HANDLE_IN = 9;

const CutLine = ({ ends: [from, to], hasHandles }: { ends: TLine; hasHandles: boolean }) => {
	const way = scale(normalize(sub(to, from)), Math.min(HANDLE_IN, distance(from, to) / 2));
	return (
		<g>
			<line className={styles.under} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} />

			<line className={styles.line} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} />

			{hasHandles &&
				[add(from, way), sub(to, way)].map(([x, y], at) => (
					<circle key={at === 0 ? "from" : "to"} className={styles.handle} cx={x} cy={y} r={5} />
				))}
		</g>
	);
};
