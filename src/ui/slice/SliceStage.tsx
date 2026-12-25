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
	hasNoSliver,
	type ICutPlan,
	type IPlacedCut,
	PIECES_OFFERED,
	pieceAt,
	placedSlice,
	planCut,
	type TSlice,
	type TSliceCut,
	withCutAt,
	withoutCut,
} from "#/doc/slice";
import { cutThrough, nameOfPiece } from "#/editor/slices";
import { hotkeyWhen } from "#/editor/typing";
import { prefersCalm } from "#/lib/calm";
import {
	add,
	degToRad,
	distance,
	dot,
	lerpVec,
	normalize,
	scale,
	sub,
	type TVec,
} from "#/lib/math";
import { drawSlice, useSlicePictures } from "#/render/sliceDraw";

import { useArrows } from "../kit";
import type { usePictureView } from "../usePictureView";

import styles from "./SliceStage.module.css";

/** How far the pointer goes before a press is a stroke, in px. */
const STROKE_START = 6;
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
/** How far apart a cut's sides spring as it's made, as a share of the shorter side, and for how long. */
const SPRING = 0.022;
const SPRING_MS = 260;

export type TSlicePicked = { kind: "piece" | "cut"; id: string } | null;

type TLine = [TVec, TVec];

type TGesture =
	| { kind: "press"; from: TVec; cutId: string | null; pieceId: string | null }
	| { kind: "stroke"; from: TVec }
	| { kind: "end"; from: TVec; cutId: string; end: 0 | 1; line: TLine }
	| { kind: "line"; from: TVec; cutId: string; line: TLine }
	| { kind: "view"; from: TVec; x: number; y: number };

interface ISliceStageProps {
	slice: TSlice;
	/** The picture's view, and the element it's shown in. */
	view: ReturnType<typeof usePictureView>;
	stage: RefObject<HTMLDivElement | null>;
	/** What comes on the other side of the next cut goes by this. */
	seed: number;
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
export type TSliceNote = "rest" | "drawing" | "full" | "keyboard" | "moving";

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

/**
 * The picture, in all the room there is. A stroke across it cuts it, with the other side there
 * from the moment there is one; a cut is taken by an end to turn it and a click picks a piece or a
 * cut. Two fingers and the wheel zoom.
 */
export const SliceStage = ({
	slice,
	view: { room, view, zoom, left, top, moveTo, placeOf: inStage, fingers },
	stage,
	seed,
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
	const pictures = useSlicePictures();
	const short = Math.min(slice.width, slice.height);

	const line = stroke ?? (keyLine && !keyLine.cutId ? keyLine.line : null);
	const plan = useMemo<ICutPlan | null>(
		() => line && planCut(slice, line[0], line[1]),
		[slice, line],
	);
	const next = useMemo(
		() => plan && cutThrough(slice, plan, seed, (at) => `${NEXT_ID}${at + 1}`),
		[slice, plan, seed],
	);
	const shown = next ?? inHand ?? slice;
	const isFull = slice.pieces.length >= PIECES_OFFERED;

	// A cut that's just been made springs open a little, and closes to the gap there is.
	const [spring, setSpring] = useState<{ cutId: string; open: number } | null>(null);
	const springing = useRef(0);
	const springOpen = (cutId: string) => {
		if (prefersCalm()) {
			return;
		}
		const since = performance.now();
		const step = (now: number) => {
			const share = Math.min((now - since) / SPRING_MS, 1);
			setSpring(share < 1 ? { cutId, open: Math.sin(share * Math.PI) * (1 - share) } : null);
			if (share < 1) {
				springing.current = requestAnimationFrame(step);
			}
		};
		cancelAnimationFrame(springing.current);
		springing.current = requestAnimationFrame(step);
	};
	useEffect(() => () => cancelAnimationFrame(springing.current), []);

	const placed = useMemo(() => {
		const gapOf = ({ id }: TSliceCut) =>
			(shown.gap + (spring?.cutId === id ? spring.open * SPRING : 0)) * short;
		return placedSlice(shown, gapOf);
	}, [shown, spring, short]);

	const sharpness = Math.min(window.devicePixelRatio || 1, 2);
	useLayoutEffect(() => {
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
		drawSlice(
			context,
			shown,
			{ x: left * sharpness, y: top * sharpness, scale: zoom * sharpness },
			{ placed, hasGap: shown.gap > 0 || spring !== null },
		);
		onShown();
	}, [
		shown,
		placed,
		spring,
		pictures,
		room.width,
		room.height,
		left,
		top,
		zoom,
		sharpness,
		onShown,
	]);

	const onPicture = ([x, y]: TVec): TVec => [(x - left) / zoom, (y - top) / zoom];
	const inRoom = ([x, y]: TVec): TVec => [left + x * zoom, top + y * zoom];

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

	const press = (event: ReactPointerEvent) => {
		if (event.button > 1) {
			return;
		}
		stage.current?.setPointerCapture(event.pointerId);
		if (fingers.landed(event)) {
			// A second finger makes it a pinch, whatever the first had begun.
			drop();
			return;
		}
		const at = inStage(event);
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
		gesture.current = {
			kind: "press",
			from: at,
			cutId: cut?.cut.id ?? null,
			pieceId: pieceAt(placed, onPicture(at))?.id ?? null,
		};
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
		if (fingers.pinched(event)) {
			return;
		}
		const at = inStage(event);
		const now = gesture.current;
		if (!now) {
			if (event.pointerType === "mouse") {
				setHovered((endUnder(at, 1)?.cut ?? cutUnder(at, 1)?.cut)?.id ?? null);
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
			if (distance(at, now.from) < HOLD_START) {
				return;
			}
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
		if (now.kind === "press" && distance(at, now.from) >= STROKE_START) {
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
			const cut = cutThrough(slice, through, seed);
			onCut(cut);
			springOpen(cut.cuts[cut.cuts.length - 1].id);
		}
	};

	const release = (event: ReactPointerEvent, isDropped = false) => {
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
	const keys = [
		{
			hotkey: "Enter" as const,
			name: "Cut with the keyboard",
			run: () => {
				if (!keyLine) {
					take(picked?.kind === "cut" ? picked.id : null);
					return;
				}
				if (!keyLine.cutId) {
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

	const pickedPiece =
		picked?.kind === "piece" && placed.pieces.find(({ piece }) => piece.id === picked.id);
	const heldId =
		keyLine?.cutId ??
		(gesture.current?.kind === "end" || gesture.current?.kind === "line"
			? gesture.current.cutId
			: picked?.kind === "cut"
				? picked.id
				: hovered);
	const heldCut = !line && placed.cuts.find(({ cut }) => cut.id === heldId);
	/** The line as it cuts: from the pointer's own two ends while there's nothing to cut. */
	const nextCut = next && placed.cuts.find(({ cut }) => cut.id === next.cuts.at(-1)?.id);
	const drawn = nextCut ? nextCut.ends : line;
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
						? `${saidPiece ? `${saidPiece}, a piece of the picture` : "A cut. Enter takes it to move"}`
						: `Picture of ${slice.pieces.length} ${slice.pieces.length === 1 ? "piece" : "pieces"}. Enter starts a cut, and the arrow keys pick a piece or a cut`
			}
			data-holds={hovered && !line ? "" : undefined}
			onPointerDown={press}
			onPointerMove={move}
			onPointerUp={(event) => release(event)}
			onPointerCancel={(event) => release(event, true)}
			onPointerLeave={() => setHovered(null)}
		>
			<canvas ref={canvas} className={styles.canvas} />

			<svg className={styles.over} aria-hidden>
				{pickedPiece && pickedPiece.outline.length > 2 && !line && (
					<Outline spots={pickedPiece.outline.map(inRoom)} />
				)}

				{heldCut && <CutLine ends={heldCut.ends.map(inRoom) as TLine} hasHandles />}

				{drawn && <CutLine ends={drawn.map(inRoom) as TLine} hasHandles={!nextCut} />}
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
