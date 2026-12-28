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
	areaOf,
	bulgeOf,
	changedPieces,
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
	placedOnce,
	planningCut,
	shapeOfBulge,
	type TCutShape,
	type TSlice,
	withCutAt,
	withoutCut,
} from "#/doc/slice/slice";
import { circleOf, courseOf, LEAST_BULGE, MOST_BULGE } from "#/doc/slice/sliceCourse";
import { hotkeyWhen } from "#/editor/asking/typing";
import { type IPinchStart, pinchedTo, spanOf } from "#/editor/canvas/pinch";
import { type IStroke, strokeOf } from "#/editor/slice/sliceStroke";
import { cutThrough, nameOfPiece, nextIn, withPiece } from "#/editor/slice/slices";
import type { ISliceWorld } from "#/editor/slice/sliceWorlds";
import { prefersCalm } from "#/lib/calm";
import {
	add,
	clamp,
	cross,
	degToRad,
	distance,
	dot,
	lerpVec,
	normalize,
	scale,
	sub,
	type TVec,
} from "#/lib/math";
import {
	drawSlice,
	hearPictures,
	type ISlicePlace,
	isInSlice,
	isPastFine,
	isShownFine,
	wantPictures,
} from "#/render/slice/sliceDraw";
import { useSharpSlice } from "#/render/slice/sliceSharp";

import { useArrows } from "../kit";
import type { IPicturePlace, usePictureView } from "../patterns/usePictureView";
import { zoomOfWheel } from "../shell/wheel";

import { drawOver, SliceOver } from "./SliceOver";
import {
	aheadOf,
	drawOpening,
	type ICutShown,
	type IOpening,
	isSettled,
	openingOf,
	PARTING_MS,
	shownNext,
	tipAt,
} from "./sliceOpening";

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
/** How far a stroke goes from one of the places kept of it to the next, in px. */
const STROKE_STEP = 4;
/** What B makes of a line in hand, one after the other. */
const BENDS: TCutShape[] = [
	{ kind: "straight" },
	{ kind: "bent", bulge: 0.2 },
	{ kind: "bent", bulge: -0.2 },
	{ kind: "round" },
];
/** How many pixels to a px the picture has as it rests, at the most, and while something moves in it. */
const SHARPEST = 2;
const SHARPEST_MOVING = 1.25;
export const sharpnessOf = (density = 1) => Math.min(density || 1, SHARPEST);
/** How long what moved takes to become what stays, in ms. */
const RESTED_MS = 180;
/** How long a line is looked for in one frame, in ms: what's left of it waits for the next. */
const PLANNING_MS = 4;
/** And as the hand lets go. */
const LAST_PLANNING_MS = 12;
/** How wide a window the keys make is at the least, as a share of the picture's shorter side. */
const LEAST_WIDE = 0.12;
/** How much larger a pattern may be sized by hand than it's made. */
const LARGEST_SCALE = 8;
/** How long the wheel rests before what it sized is a step to undo, in ms. */
const WHEEL_RESTS = 350;

export type TSlicePicked = { kind: "piece" | "cut"; id: string } | null;

type TLine = [TVec, TVec];

type TGesture =
	| { kind: "press"; from: TVec; cutId: string | null; pieceId: string | null }
	/** Where it's been, in the picture's px. */
	| { kind: "stroke"; from: TVec; spots: TVec[] }
	| { kind: "end"; from: TVec; cutId: string; end: 0 | 1; line: TLine }
	/** The middle of a cut, which bends it. */
	| { kind: "bend"; from: TVec; cutId: string; line: TLine; bulge: number }
	| { kind: "line"; from: TVec; cutId: string; line: TLine }
	| { kind: "slide"; from: TVec; one: IPlacedPiece }
	| { kind: "size"; one: IPlacedPiece; pinch: IPinchStart }
	| { kind: "view"; from: TVec; x: number; y: number };

interface ISliceStageProps {
	slice: TSlice;
	/** The picture's view, and the element it's shown in. */
	view: ReturnType<typeof usePictureView>;
	stage: RefObject<HTMLDivElement | null>;
	/** Asked by the view to draw the picture where a pinch has it. */
	drawsPinch: RefObject<(place: IPicturePlace) => void>;
	/** What the next cut opens goes by this, or is the one that's chosen. */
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

/** What's under way, for the line at the foot. */
export type TSliceNote = "rest" | "drawing" | "full" | "keyboard" | "window" | "moving" | "sliding";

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

const distanceToPath = (at: TVec, path: TVec[]) =>
	Math.min(
		...path.slice(1).map((to, index) => {
			const from = path[index];
			const way = sub(to, from);
			const share = dot(sub(at, from), way) / Math.max(dot(way, way), 1e-6);

			return distance(at, lerpVec(from, to, clamp(share, 0, 1)));
		}),
	);

/** The place in the middle of a cut, by which it's bent. */
const middleOf = ({ ends, shape }: Pick<IPlacedCut, "ends" | "shape">) =>
	courseOf(ends, bulgeOf(shape)).at(distance(...ends) / 2);

/** Ids for a cut that's only being drawn, and what comes on its other side. */
const NEXT_ID = "next";
const LATER_ID = "later";

/** What's in someone's hand, which only the stage knows until it's let go. */
interface IInHand {
	/** The line that's being drawn, in the picture's px, and what it was last found to cut. */
	stroke: IStroke | null;
	found: IFound | null;
	/** The search for what it cuts now, which goes on from frame to frame. */
	search: { draft: IStroke; steps: ReturnType<typeof planningCut> } | null;
	/** The picture as a cut or a pattern that's moved has it. */
	slice: TSlice | null;
	/** Where a pinch has the picture. */
	place: IPicturePlace | null;
	/** Where the pointer last was, for the frame to come. */
	moved: { at: TVec; shiftKey: boolean } | null;
	/** Whether it has gone far enough to be more than a press. */
	isUnderWay: boolean;
}

interface IFound {
	draft: IStroke;
	plan: ICutPlan | null;
	opening: IOpening | null;
}

const EMPTY: IInHand = {
	stroke: null,
	found: null,
	search: null,
	slice: null,
	place: null,
	moved: null,
	isUnderWay: false,
};

/**
 * The picture, in all the room there is. A stroke across it cuts it, and what's on the other side
 * shows in the opening behind the pointer; a cut is taken by an end to turn it, and a click picks a
 * piece or a cut. A picked piece's pattern is slid by a drag and sized by the wheel or two fingers,
 * which zoom the picture anywhere else.
 */
export const SliceStage = ({
	slice,
	view: { room, view, isFitted, zoom, left, top, moveTo, placeOf: inStage, fingers },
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
	/** The picture as it rests, and over it only what moves, coarser and quicker to draw. */
	const still = useRef<HTMLCanvasElement>(null);
	const moving = useRef<HTMLCanvasElement>(null);
	const over = useRef<SVGSVGElement>(null);
	const [opened] = useState(slice);
	const gesture = useRef<TGesture | null>(null);
	const hand = useRef<IInHand>(EMPTY);
	const take = (more: Partial<IInHand>) => {
		hand.current = { ...hand.current, ...more };
	};
	/** The line the arrow keys move. */
	const [keyLine, setKeyLine] = useState<(IStroke & { cutId: string | null }) | null>(null);
	const [hovered, setHovered] = useState<string | null>(null);
	const [pieceUnder, setPieceUnder] = useState<string | null>(null);
	const short = Math.min(slice.width, slice.height);
	const density = window.devicePixelRatio || 1;
	const sharpness = sharpnessOf(density);
	const isFull = slice.pieces.length >= PIECES_OFFERED;
	const placed = placedOnce(slice);
	const placeAt = (at: IPicturePlace, by: number): ISlicePlace => ({
		x: at.left * by,
		y: at.top * by,
		scale: at.zoom * by,
	});

	// What a cut would open is made before there's a hand on the picture: for every piece it may start
	// in, first the one the pointer is over or else the largest, and then what the cut after may.
	const nexts = useMemo(
		() => new Map(slice.pieces.map(({ id }) => [id, nextIn(slice, id, seed, chosen)])),
		[slice, seed, chosen],
	);
	/** The largest first, as a phone may not have room for a picture of each. */
	const bySize = useMemo(
		() =>
			placed.pieces
				.map((one) => ({ ...one, area: areaOf(one.outline) }))
				.sort((one, other) => other.area - one.area),
		[placed],
	);
	const likeliest = nexts.has(pieceUnder ?? "") ? (pieceUnder as string) : bySize[0].piece.id;
	const shownScale = zoom * sharpness;
	useEffect(() => {
		ask();
		wantPictures(
			"shown",
			bySize
				.filter(({ outline }) => outline.length > 2)
				.map(({ piece, laid }) => ({ piece, scale: laid.scale * shownScale })),
		);
		const next = isFull ? undefined : nexts.get(likeliest);

		if (!next) {
			wantPictures("next", []);
			wantPictures("later", []);

			return;
		}

		const others = bySize.flatMap(({ piece: { id } }) => {
			const other = id === likeliest ? undefined : nexts.get(id);

			return other ? [{ piece: other }] : [];
		});
		wantPictures("next", [{ piece: next, scale: (shownScale * short) / FRAME_SIDE }, ...others]);
		const after = { ...slice, pieces: [...slice.pieces, { ...next, id: LATER_ID }] };
		wantPictures(
			"later",
			[likeliest, LATER_ID].map((id) => ({ piece: nextIn(after, id, seedAfter) })),
		);
	}, [slice, bySize, nexts, likeliest, seedAfter, shownScale, short, isFull]);

	/** The piece a stroke began in, whose other side is what opens however far it goes on. */
	const beganIn = useRef<string | null>(null);
	/** The piece it last opened from, which it stays for as long as the line goes through that. */
	const openedFrom = useRef<string | null>(null);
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

	/** The cut that was just made, until it's open and its sides have settled. */
	const made = useRef<{ opening: IOpening; since: number } | null>(null);
	/** What's seen of a cut that's drawn or was just made, which goes on from what was seen before. */
	const shown = useRef<ICutShown | null>(null);
	const frame = useRef(0);
	/** What's on the canvas that stays, so it's only drawn when that's another. */
	const stays = useRef({ slice: null as TSlice | null, place: "", isStale: false });
	const fading = useRef<Animation | null>(null);

	/** A canvas as large as the room, so many pixels to a px, ready to be drawn on. */
	const contextOf = ({ current }: RefObject<HTMLCanvasElement | null>, by: number) => {
		const context = current?.getContext("2d");

		if (!current || !context) {
			return null;
		}

		const [width, height] = [room.width, room.height].map((side) => Math.round(side * by));

		if (current.width !== width || current.height !== height) {
			current.width = width;
			current.height = height;
		}

		context.setTransform(1, 0, 0, 1, 0, 0);
		context.clearRect(0, 0, width, height);

		return context;
	};
	const movingSharpness = Math.min(density, SHARPEST_MOVING);
	/** The canvas over it, with nothing on it. */
	const startMoving = (by = movingSharpness) => {
		const context = contextOf(moving, by);

		if (context && moving.current) {
			fading.current?.cancel();
			fading.current = null;
			moving.current.hidden = false;
		}

		return context;
	};
	/** Puts it away softly, over the picture that stays, so that comes up without a jump. */
	const putAway = () => {
		const canvas = moving.current;

		if (!canvas || canvas.hidden || fading.current) {
			return;
		}

		if (prefersCalm()) {
			canvas.hidden = true;

			return;
		}

		const fade = canvas.animate([{ opacity: 1 }, { opacity: 0 }], {
			duration: RESTED_MS,
			easing: "ease-out",
			fill: "forwards",
		});
		fading.current = fade;
		fade.onfinish = () => {
			canvas.hidden = true;
			fade.cancel();
			fading.current = null;
		};
	};
	const viewed: IPicturePlace = { left, top, zoom };
	const placeNow = [left, top, zoom, room.width, room.height].join();
	const viewedAt = placeAt(viewed, sharpness);
	const isClose = room.width > 0 && isPastFine(slice, viewedAt.scale);
	/** What's looked at from close by, from the patterns' own shapes: pictures would be blurred there. */
	const sharp = useSharpSlice(
		slice,
		isClose
			? {
					...viewedAt,
					width: Math.round(room.width * sharpness),
					height: Math.round(room.height * sharpness),
				}
			: null,
	);
	useLayoutEffect(() => {
		if (sharp) {
			stays.current.isStale = true;
			ask();
		}
	}, [sharp]);
	const isThere = () => stays.current.slice === slice && stays.current.place === placeNow;
	const drawStill = () => {
		const context = contextOf(still, sharpness);

		if (context) {
			drawSlice(context, slice, viewedAt, { placed });

			if (sharp) {
				context.setTransform(1, 0, 0, 1, 0, 0);
				context.drawImage(sharp, 0, 0);
			}

			stays.current = { slice, place: placeNow, isStale: false };
		}
	};
	/** The picture as it rests, as fine as it's looked at. */
	const rest = () => {
		if (isThere() && stays.current.isStale && moving.current?.hidden && still.current) {
			// Finer pictures of what's there come up through it.
			startMoving(sharpness)?.drawImage(still.current, 0, 0);
		}

		if (!isThere() || stays.current.isStale) {
			drawStill();
		}

		if (still.current) {
			still.current.style.visibility = "";
		}

		putAway();

		if (isShownFine(slice) || slice !== opened) {
			onShown();
		}
	};

	const paint = useRef<(now: number) => void>(() => {});
	paint.current = (now) => {
		if (room.width === 0) {
			return;
		}

		follow();
		const { stroke, slice: held, place: pinched } = hand.current;
		const draft = stroke ?? (keyLine && !keyLine.cutId ? keyLine : null);

		if (made.current && (now - made.current.since > PARTING_MS || draft || held || pinched)) {
			made.current = null;
		}

		const at = pinched ?? viewed;
		const found = draft && find(draft, stroke ? PLANNING_MS : undefined);

		if (draft || held || pinched || !isFitted) {
			// The hand is on the picture itself, so none may lie over it.
			onShown();
		}

		const isCalm = prefersCalm();

		if (made.current) {
			const { opening, since } = made.current;
			const ago = Math.max(now - since, 0);
			shown.current = shownNext(shown.current, opening, { now, since: ago, isCalm });
		} else if (draft) {
			const opening = found?.opening;
			shown.current = shownNext(
				shown.current,
				opening ? { ...opening, tip: tipAt(opening.line, draft.line[1]) } : null,
				{ now, isCalm },
			);
		} else {
			shown.current = null;
		}

		if (shown.current) {
			// What's round it is there already, unless that was cut a moment ago.
			if (!made.current && !isThere()) {
				drawStill();
			}

			const context = startMoving();

			if (context) {
				drawOpening(context, shown.current, placeAt(at, movingSharpness));
			}

			if (made.current || !isSettled(shown.current)) {
				ask();
			}
		} else if (held) {
			if (!isThere()) {
				drawStill();
			}

			const context = startMoving();

			if (context) {
				const now = placedOnce(held);
				const only = changedPieces(placed, now);
				drawSlice(context, held, placeAt(at, movingSharpness), {
					placed: now,
					isMoving: true,
					only,
				});
			}
		} else if (pinched) {
			const context = startMoving();

			if (context && still.current) {
				drawSlice(context, slice, placeAt(at, movingSharpness), { placed, isMoving: true });
				still.current.style.visibility = "hidden";
			}
		} else {
			rest();
		}

		if (draft && hand.current.found?.draft !== draft) {
			ask();
		}

		drawOverIt(at, held ?? slice, draft, found);
	};
	/** Has it drawn in the next frame, once however much happens until then. */
	const ask = () => {
		if (!frame.current) {
			frame.current = requestAnimationFrame((now) => {
				frame.current = 0;
				paint.current(now);
			});
		}
	};
	useEffect(
		() => () => {
			cancelAnimationFrame(frame.current);
			// In development it's mounted twice, and would wait for that frame for good.
			frame.current = 0;
		},
		[],
	);
	drawsPinch.current = (place) => {
		take({ place });
		paint.current(performance.now());
	};
	useLayoutEffect(() => {
		// What was let go is the page's now.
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
			stays.current.isStale = true;
		}

		// Not while something moves: it changes to the finer one once that's at rest.
		if (gesture.current?.kind !== "press") {
			ask();
		}
	};
	useEffect(() => hearPictures((key) => heard.current(key)), []);

	const onPicture = ([x, y]: TVec): TVec => [(x - left) / zoom, (y - top) / zoom];
	const inRoom = ([x, y]: TVec): TVec => [left + x * zoom, top + y * zoom];

	const pickedIn = (from: IPlacedPiece[]) =>
		picked?.kind === "piece" ? from.find(({ piece }) => piece.id === picked.id) : undefined;
	/** As it lies now, in someone's hand or not. */
	const pickedPiece = () => pickedIn(placedOnce(hand.current.slice ?? slice).pieces);
	const pickedNow = pickedIn(placed.pieces);
	const isOnPicked = (at: TVec) =>
		pickedNow && pieceAt(placed, onPicture(at))?.id === pickedNow.piece.id;

	/** The lines and outlines over the picture. */
	const drawOverIt = (
		at: IPicturePlace,
		shown: TSlice,
		draft: IStroke | null,
		found: IFound | null,
	) => {
		if (!over.current) {
			return;
		}

		const toRoom = ([x, y]: TVec): TVec => [at.left + x * at.zoom, at.top + y * at.zoom];
		const { pieces, cuts } = placedOnce(shown);
		const outline = draft ? undefined : pickedIn(pieces)?.outline;
		const held = gesture.current;
		const heldId =
			keyLine?.cutId ??
			(held && "cutId" in held && held.kind !== "press"
				? held.cutId
				: picked?.kind === "cut"
					? picked.id
					: hovered);
		const cut = draft ? undefined : cuts.find((one) => one.cut.id === heldId);
		const isStroke = hand.current.stroke !== null;
		const opening = found?.opening;
		/** A line by the keys, or one that cuts nothing, is seen whole. */
		const wholeOf = (): TVec[] | null => {
			if (opening) {
				return isStroke ? null : aheadOf(opening, 0);
			}

			if (!draft || isStroke) {
				return draft?.line ?? null;
			}

			const [from, to] = draft.line;

			if (draft.shape.kind === "round") {
				const circle = circleOf(lerpVec(from, to, 0.5), distance(from, to) / 2);

				return [...circle, circle[0]];
			}

			const course = courseOf(draft.line, bulgeOf(draft.shape));

			return [from, ...course.between(0, distance(from, to)), to];
		};
		const whole = wholeOf();
		drawOver(over.current, {
			piece: outline && outline.length > 2 ? outline.map(toRoom) : null,
			cut: cut
				? {
						path: cut.path.map(toRoom),
						ends: cut.ends.map(toRoom) as TLine,
						middle:
							cut.cut.id === picked?.id && cut.shape.kind !== "round" && isRoomy(cut)
								? toRoom(middleOf(cut))
								: null,
					}
				: whole && { path: whole.map(toRoom), ends: null, middle: null },
			ahead:
				opening && draft && isStroke
					? aheadOf(opening, tipAt(opening.line, draft.line[1])).map(toRoom)
					: null,
		});
	};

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
			const { slice: sized } = wheeled.current;
			wheeled.current = null;
			onChange(sized);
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
		take({ slice: next });
		ask();
	};
	useEffect(() => () => window.clearTimeout(wheeled.current?.rests), []);
	wheel.current = (event) => {
		if (gesture.current) {
			// A wheel that's still rolling out as a drag begins would size the picture under it.
			return true;
		}

		const at = inStage(event);
		const now = pickedPiece();

		if (!now?.piece.pattern || !isOnPicked(at)) {
			return false;
		}

		const { factor, by } = zoomOfWheel(event);

		if (factor !== null) {
			hold(sizedBy(now, factor, onPicture(at)));
		} else {
			const { x, y, scale: size } = now.laid;
			hold(withLaid(now, { x: x - by[0] / zoom, y: y - by[1] / zoom, scale: size }));
		}

		return true;
	};

	const reachOf = (event: ReactPointerEvent) => (event.pointerType === "touch" ? 2 : 1);
	/** Whether the place that bends the picked cut is there. */
	const middleUnder = (at: TVec, reach: number) => {
		const cut = placed.cuts.find((one) => one.cut.id === picked?.id);

		return cut && cut.shape.kind !== "round" && isRoomy(cut)
			? distance(inRoom(middleOf(cut)), at) <= END_REACH * reach && cut
			: undefined;
	};
	/** Whether its middle is far enough from its ends, on the screen, for a handle of its own. */
	const isRoomy = ({ ends }: IPlacedCut) => distance(...ends) * zoom > END_REACH * 6;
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
			.map((one) => ({ one, far: distanceToPath(at, one.path.map(inRoom)) }))
			.filter(({ far }) => far <= REACH * reach)
			.sort((one, other) => one.far - other.far)[0]?.one;

	/** The fingers there are, for two on a picked piece. */
	const touches = useRef(new Map<number, TVec>());
	const press = (event: ReactPointerEvent) => {
		if (event.button > 1) {
			return;
		}

		stage.current?.setPointerCapture(event.pointerId);
		const at = inStage(event);
		// With what the wheel made of it a moment ago, which the page hasn't taken over yet.
		const inHand = pickedPiece();
		settle();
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

		const bent = middleUnder(at, reach);

		if (bent) {
			gesture.current = {
				kind: "bend",
				from: at,
				cutId: bent.cut.id,
				line: bent.ends,
				bulge: bulgeOf(bent.shape),
			};

			return;
		}

		const cut = cutUnder(at, reach);

		// A mouse sees which one it's over before it presses; a finger picks it first.
		if (cut && (picked?.id === cut.cut.id || event.pointerType === "mouse")) {
			gesture.current = { kind: "line", from: at, cutId: cut.cut.id, line: cut.ends };

			return;
		}

		if (!cut && inHand?.piece.pattern && isOnPicked(at)) {
			gesture.current = { kind: "slide", from: at, one: inHand };

			return;
		}

		const pieceId = pieceAt(placed, onPicture(at))?.id ?? null;
		beganIn.current = pieceId;
		openedFrom.current = null;
		gesture.current = { kind: "press", from: at, cutId: cut?.cut.id ?? null, pieceId };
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
			if (event.pointerType === "mouse") {
				setHovered((endUnder(at, 1)?.cut ?? cutUnder(at, 1)?.cut)?.id ?? null);
				setPieceUnder(pieceAt(placed, onPicture(at))?.id ?? null);
			}

			return;
		}

		if (now.kind === "view") {
			moveTo(now.x + at[0] - now.from[0], now.y + at[1] - now.from[1]);

			return;
		}

		if (now.kind !== "size" && !hand.current.isUnderWay) {
			const isTouch = event.pointerType === "touch";
			// A click on a cut, which picks it, seldom holds quite still.
			const starts = isTouch
				? STROKE_START_TOUCH
				: now.kind === "press"
					? STROKE_START
					: HOLD_START;

			if (distance(at, now.from) < starts) {
				return;
			}

			take({ isUnderWay: true });

			if (now.kind === "press") {
				gesture.current = { kind: "stroke", from: now.from, spots: [onPicture(now.from)] };
				setHovered(null);
				onPick(null);
			}

			onSay(
				now.kind === "slide"
					? "sliding"
					: now.kind !== "press"
						? "moving"
						: isFull
							? "full"
							: "drawing",
			);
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

	/** Brings what's in hand to where the pointer is: once a frame, whatever it told of in between. */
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
					max: ((LARGEST_SCALE * short) / FRAME_SIDE) * zoom,
				});
				const [x, y] = onPicture(offset);
				take({ slice: withLaid(now.one, { x, y, scale: to / zoom }) });
			}

			return;
		}

		const by = scale(sub(at, now.from), 1 / zoom);

		if (now.kind === "slide") {
			const { x, y, scale: size } = now.one.laid;
			take({ slice: withLaid(now.one, { x: x + by[0], y: y + by[1], scale: size }) });
		} else if (now.kind === "end") {
			const kept = now.line[1 - now.end];
			const [, dragged] = caught([kept, add(now.line[now.end], by)], shiftKey);
			moveCut(now.cutId, now.end === 0 ? [dragged, kept] : [kept, dragged]);
		} else if (now.kind === "line") {
			moveCut(now.cutId, [add(now.line[0], by), add(now.line[1], by)]);
		} else if (now.kind === "bend") {
			const [from, to] = now.line;
			const bulge = clamp(
				now.bulge + cross(normalize(sub(to, from)), by) / distance(from, to),
				-MOST_BULGE,
				MOST_BULGE,
			);
			moveCut(now.cutId, now.line, shapeOfBulge(Math.abs(bulge) < LEAST_BULGE * 1.5 ? 0 : bulge));
		} else if (now.kind === "stroke") {
			const { spots } = now;
			const spot = onPicture(at);
			const drawn = strokeOf([...spots, spot]);
			take({
				stroke:
					shiftKey || drawn.shape.kind === "straight"
						? { line: caught([spots[0], spot], shiftKey), shape: { kind: "straight" } }
						: drawn,
			});
		}
	};

	/** Lets go of all there is in hand; with `isKept`, once the page has taken the picture over. */
	const drop = (isKept = false) => {
		gesture.current = null;
		hand.current = isKept ? { ...EMPTY, slice: hand.current.slice } : EMPTY;
		onSay("rest");
		ask();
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

		let isKept = false;

		if (!isDropped) {
			follow();
			const { stroke, slice: held } = hand.current;

			if (now.kind === "stroke") {
				if (stroke) {
					cutBy(stroke, true);
				}
			} else if (now.kind === "press") {
				const hit: TSlicePicked = now.cutId
					? { kind: "cut", id: now.cutId }
					: now.pieceId
						? { kind: "piece", id: now.pieceId }
						: null;
				onPick(hit?.id === picked?.id ? null : hit);
			} else if (now.kind !== "view") {
				if (held) {
					isKept = true;
					onChange(held);
				} else if (now.kind === "slide" || now.kind === "size") {
					onPick(null);
				} else {
					onPick({ kind: "cut", id: now.cutId });
				}
			}
		}

		drop(isKept);
	};

	// The keyboard: the arrows go from one piece or cut to the next, Enter takes a line in hand,
	// and the arrows then move that until Enter lets it go.
	const all: NonNullable<TSlicePicked>[] = [
		...slice.pieces.map(({ id }) => ({ kind: "piece" as const, id })),
		...slice.cuts.map(({ id }) => ({ kind: "cut" as const, id })),
	];
	/** What's said of a line in hand, or of a window. */
	const noteOf = (shape?: TCutShape) => (shape?.kind === "round" ? "window" : "keyboard");
	const takeLine = (cutId: string | null) => {
		const known = placed.cuts.find(({ cut }) => cut.id === cutId);
		const { width, height } = slice;
		const middle = height > width ? [0, height * 0.45, width, height * 0.55] : null;
		const [x0, y0, x1, y1] = middle ?? [width * 0.58, 0, width * 0.42, height];
		beganIn.current = null;
		openedFrom.current = null;
		setKeyLine({
			cutId,
			line: known?.ends ?? [
				[x0, y0],
				[x1, y1],
			],
			shape: known?.shape ?? { kind: "straight" },
		});
		onSay(isFull && !cutId ? "full" : noteOf(known?.shape));
	};
	useArrows(stage, {
		name: "Move cut",
		onMove: (dx, dy, event) => {
			const pickedOne = pickedPiece();

			if (!keyLine && event.shiftKey && pickedOne) {
				const { x, y, scale: size } = pickedOne.laid;
				const by = NUDGE * short;
				hold(withLaid(pickedOne, { x: x + dx * by, y: y + dy * by, scale: size }));

				return;
			}

			if (!keyLine) {
				const at = all.findIndex(({ id }) => id === picked?.id);
				const to = at < 0 ? (dx + dy > 0 ? 0 : all.length - 1) : at + Math.sign(dx + dy);
				onPick(all[(to + all.length) % all.length]);

				return;
			}

			if (event.shiftKey && keyLine.shape.kind === "round") {
				// A window has no angle.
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

			if (keyLine.cutId ? moveCut(keyLine.cutId, moved, keyLine.shape) : isOver) {
				setKeyLine({ ...keyLine, line: moved });
			}
		},
	});
	const onStage = (target: EventTarget | null) => target === stage.current;
	const letGo = () => {
		setKeyLine(null);
		drop();
	};
	const sizeBy = (by: number) => {
		if (keyLine?.shape.kind === "round") {
			const { cutId, line, shape } = keyLine;
			const middle = lerpVec(line[0], line[1], 0.5);
			const sized = line.map((end) => add(middle, scale(sub(end, middle), by))) as TLine;
			const wide = distance(...sized) / short;

			if (cutId ? moveCut(cutId, sized, shape) : wide > LEAST_WIDE && wide < 1) {
				setKeyLine({ ...keyLine, line: sized });
			}

			return;
		}

		const now = pickedPiece();

		if (now && !keyLine) {
			const { outline } = now;
			const middle = outline.reduce((sum, spot) => add(sum, scale(spot, 1 / outline.length)), [
				0, 0,
			] as TVec);
			hold(sizedBy(now, by, middle));
		}
	};
	/** A line in hand bent one way, then the other, then round. */
	const bend = () => {
		if (!keyLine) {
			return;
		}

		const { cutId, shape, line } = keyLine;
		// One that's there already stays a line or a window.
		const bends = BENDS.filter(({ kind }) => !cutId || kind !== "round");
		const at = bends.findIndex(
			(one) => one.kind === shape.kind && Math.sign(bulgeOf(one)) === Math.sign(bulgeOf(shape)),
		);

		if (cutId && shape.kind === "round") {
			return;
		}

		const to = bends[(at + 1) % bends.length];

		if (!cutId || moveCut(cutId, line, to)) {
			setKeyLine({ cutId, line, shape: to });
			onSay(noteOf(to));
		}
	};
	const keys = [
		{ hotkey: "B" as const, name: "Bend cut", run: () => bend() },
		{ hotkey: "=" as const, name: "Pattern or window larger", run: () => sizeBy(1.1) },
		{ hotkey: "-" as const, name: "Pattern or window smaller", run: () => sizeBy(1 / 1.1) },
		{
			hotkey: "Enter" as const,
			name: "Cut with the keyboard",
			run: () => {
				if (!keyLine) {
					takeLine(picked?.kind === "cut" ? picked.id : null);

					return;
				}

				if (!keyLine.cutId) {
					cutBy(keyLine, false);
				} else if (hand.current.slice) {
					onChange(hand.current.slice);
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

	const saidPiece = pickedNow && nameOfPiece(pickedNow.piece);

	return (
		// biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields
		<div
			ref={stage}
			className={styles.stage}
			role="group"
			// biome-ignore lint/a11y/noNoninteractiveTabindex: it's cut and its pieces are picked from here
			tabIndex={0}
			aria-label={
				keyLine?.shape.kind === "round"
					? `A round window. The arrow keys move it, plus and minus size it, ${keyLine.cutId ? "and" : "B makes it a line, and"} Enter cuts`
					: keyLine
						? "A line to cut along. The arrow keys move it, with Shift they turn it, B bends it, and Enter cuts"
						: picked
							? `${saidPiece ? `${saidPiece}, a piece of the picture. With Shift the arrow keys slide its pattern, plus and minus size it` : "A cut. Enter takes it to move"}`
							: `Picture of ${slice.pieces.length} ${slice.pieces.length === 1 ? "piece" : "pieces"}. Enter starts a cut, and the arrow keys pick a piece or a cut`
			}
			data-holds={
				hovered
					? "cut"
					: pickedNow?.piece.pattern && pieceUnder === pickedNow.piece.id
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
			<canvas ref={still} className={styles.canvas} />

			<canvas ref={moving} className={styles.canvas} hidden />

			<SliceOver ref={over} />
		</div>
	);
};
