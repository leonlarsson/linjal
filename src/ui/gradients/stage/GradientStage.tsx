import { type RegisterableHotkey, useHotkeys } from "@tanstack/react-hotkeys";
import { type PointerEvent, type RefObject, useEffect, useRef, useState } from "react";

import { looksDeep } from "#/doc/gradients/gradientGaze";
import type { TBendKind, TGradient } from "#/doc/gradients/gradientSchema";
import type { IHeard } from "#/doc/gradients/gradientSound";
import { placeIn, unitsOf } from "#/doc/gradients/gradientUnits";
import { notify } from "#/editor/asking/toasts";
import { hotkeyWhen } from "#/editor/asking/typing";
import {
	bendOf,
	endedAt,
	isFull,
	kindOf,
	movedWhole,
	reachWithin,
	stirredOn,
	type TGradientTool,
	takenHold,
	turnedBy,
	withBend,
	withoutBend,
} from "#/editor/gradients/bends";
import { holdingOf } from "#/editor/gradients/holding";
import { carriedBy, FIRST_CLOTH, laidAcross, type TCloth } from "#/editor/gradients/ribbons";
import { clamp, type TVec } from "#/lib/math";
import { createLiveGradient, type TLiveGradient } from "#/render/gradients/liveGradient";

import { useArrows } from "../../kit";

import { BendMarks } from "./BendMarks";
import { PlacedMarks } from "./PlacedMarks";
import { type IPictureBox, type TBendPart, useHands } from "./useHands";
import { useTilt } from "./useTilt";

import styles from "./GradientStage.module.css";

/** How long the marks stay after the hand was last seen, in ms. */
const MARKS_STAY = 1500;
/** How long the wheel rests before what it did is one change, in ms. */
const WHEEL_RESTS = 260;
/** How far an arrow key goes, in the picture's own units. */
const A_STEP = 0.02;

interface IGradientStageProps {
	gradient: TGradient;
	onChange: (gradient: TGradient) => void;
	box: IPictureBox;
	room: RefObject<HTMLDivElement | null>;
	/** The gradient as it's drawn, for the page to play. */
	live: RefObject<TLiveGradient | null>;
	tool: TGradientTool;
	/** What the next ribbon is made of. */
	cloth?: TCloth;
	reach: number;
	onReach: (reach: number, kind: TBendKind) => void;
	picked: string | null;
	onPick: (id: string | null) => void;
	/** The lamp in hand, or the place of another effect. */
	lamp?: string | null;
	onLamp?: (id: string) => void;
	/** Whether the lamps and places are marked also while no hand is about. */
	showsLamps?: boolean;
	isPlaying: boolean;
	/** What a song makes of it just now, for one that moves to a song. */
	hear?: ((gradient: TGradient) => IHeard) | null;
	/** The loop it goes on through as it plays, which hands change all of at once. */
	loopOf?: ((gradient: TGradient) => TGradient) | null;
	/** A hand is on it. */
	onHeld?: () => void;
	/** On a page that scrolls: only to be pulled, with no marks, and the wheel is the page's. */
	isBare?: boolean;
	/** Whether what was done to it is marked on it, and where the hand would reach. */
	hasMarks?: boolean;
	/** The first of it is on the page. */
	onShown?: () => void;
	/** This browser can't draw one. */
	onRefused: () => void;
}

/** The gradient itself, to be taken hold of. */
export const GradientStage = ({
	gradient: whole,
	onChange: onWhole,
	box,
	room,
	live,
	tool,
	cloth = FIRST_CLOTH,
	reach,
	onReach,
	picked: pickedNow,
	onPick,
	lamp = null,
	onLamp,
	showsLamps = false,
	isPlaying,
	hear = null,
	loopOf = null,
	onHeld,
	isBare = false,
	hasMarks = !isBare,
	onShown,
	onRefused,
}: IGradientStageProps) => {
	/** What the canvas is in, which has the keyboard for the whole of the picture. */
	const sheet = useRef<HTMLDivElement>(null);
	const [draft, setDraft] = useState<TGradient | null>(null);
	const [isHeld, setIsHeld] = useState(false);
	const [at, setAt] = useState<TVec | null>(null);
	const [isNear, setIsNear] = useState(false);
	const isPlacing = tool === "place";
	const isDrawing = tool === "draw";
	const holding = holdingOf(tool);
	const gradient = holding.inHand(whole);
	const wholeOf = (held: TGradient) => holding.put(whole, held, cloth);
	const onChange = (held: TGradient) => onWhole(wholeOf(held));
	const shown = draft ?? gradient;
	// What was picked may be gone since, by an undo.
	const picked = shown.bends.some(({ id }) => id === pickedNow) ? pickedNow : null;

	useEffect(() => {
		if (!sheet.current) {
			return;
		}

		// Made here, since one whose drawing was closed can't be drawn on again.
		const canvas = document.createElement("canvas");
		sheet.current.append(canvas);
		const made = createLiveGradient(canvas);

		if (!made) {
			onRefused();

			return;
		}

		live.current = made;
		const drop = made.onDrawn(() => {
			drop();
			onShown?.();
		});

		return () => {
			live.current = null;
			made.close();
			canvas.remove();
		};
	}, []);
	useEffect(() => live.current?.resize(box.width, box.height), [box.width, box.height]);
	useEffect(() => {
		const now = draft ? wholeOf(draft) : whole;
		live.current?.show(loopOf?.(now) ?? now, loopOf !== null);
	}, [draft, whole, loopOf]);
	useEffect(() => live.current?.hold(isHeld), [isHeld]);
	useEffect(() => live.current?.play(isPlaying), [isPlaying]);
	useEffect(() => live.current?.hear(isPlacing ? null : hear), [hear, isPlacing]);
	useEffect(() => {
		if (isPlacing && !isPlaying) {
			live.current?.comeBack();
		}
	}, [isPlacing, isPlaying]);

	useTilt(live, !isBare && looksDeep(whole));
	/** One with depth is looked at from where the pointer is, but not while that pulls at it. */
	const lookFrom = ({ clientX, clientY, pointerType }: PointerEvent) => {
		const rect = room.current?.getBoundingClientRect();

		if (rect && pointerType !== "touch" && !isHeld) {
			live.current?.lookFrom([
				clamp(((clientX - rect.left - box.left) / box.width) * 2 - 1, -1, 1),
				clamp(1 - ((clientY - rect.top - box.top) / box.height) * 2, -1, 1),
			]);
		}
	};

	const away = useRef(0);
	const seen = () => {
		setIsNear(true);
		window.clearTimeout(away.current);
		away.current = window.setTimeout(() => setIsNear(false), MARKS_STAY);
	};
	useEffect(() => () => window.clearTimeout(away.current), []);
	const sayFull = () => notify(holding.full, "Remove one to make another.", "info");
	const hands = useHands({
		room,
		box,
		gradient,
		tool,
		reach,
		picked,
		onPick,
		onDraft: setDraft,
		onChange,
		onReach,
		onHeld: (held) => {
			setIsHeld(held);
			seen();

			if (held) {
				onHeld?.();
			}
		},
		most: holding.most,
		onFull: sayFull,
		onAt: setAt,
	});
	const take = (event: PointerEvent, part: TBendPart, id: string) => {
		event.stopPropagation();
		hands.takeHold(event, part, id);
	};

	const change = (patch: (bend: NonNullable<ReturnType<typeof bendOf>>) => object) => {
		const bend = bendOf(gradient, picked);

		if (bend) {
			seen();
			onChange(withBend(gradient, bend.id, patch(bend)));
		}
	};
	const isBend = (target: EventTarget | null) =>
		target instanceof HTMLElement && target.dataset.bend !== undefined;
	const keyOf = (hotkey: RegisterableHotkey, name: string, run: () => void) => {
		const { callback, options } = hotkeyWhen(isBend, run);

		return { hotkey, callback, options: { ...options, meta: { name } } };
	};
	const remove = () => {
		if (picked && !(isPlacing && gradient.bends.length < 2)) {
			onChange(withoutBend(gradient, picked));
			onPick(null);
			sheet.current?.focus();
		}
	};
	useHotkeys(
		[
			keyOf("Delete", "Remove it", remove),
			keyOf("Backspace", "Remove it", remove),
			keyOf("[", "Reach less far", () => change(({ reach: far }) => ({ reach: far * 0.92 }))),
			keyOf("]", "Reach farther", () => change(({ reach: far }) => ({ reach: far * 1.08 }))),
			keyOf(",", "Turn it left", () => change((bend) => turnedBy(bend, 6))),
			keyOf(".", "Turn it right", () => change((bend) => turnedBy(bend, -6))),
			keyOf("-", "Make it smaller", () => change(({ growth }) => ({ growth: growth / 1.08 }))),
			keyOf("=", "Make it larger", () => change(({ growth }) => ({ growth: growth * 1.08 }))),
		],
		{ target: room },
	);
	// A bend, or with the picture itself in hand the whole of it.
	useArrows(room, {
		name: "Stretch",
		isMeant: ({ dataset }) => dataset.placed === undefined,
		onMove: (dx, dy, { target }) => {
			const by: TVec = [dx * A_STEP, -dy * A_STEP];

			if (isBend(target)) {
				const bend = bendOf(gradient, picked);
				const to: TVec = [(bend?.toX ?? 0) + by[0], (bend?.toY ?? 0) + by[1]];

				if (bend && isDrawing) {
					change((held) => carriedBy(held, by));
				} else if (bend?.kind === "stir") {
					seen();
					onChange(stirredOn(gradient, bend.id, to));
				} else {
					change((held) => endedAt(held, to));
				}
			} else {
				onChange(movedWhole(gradient, { about: [0, 0], by }));
			}
		},
	});
	const enter = hotkeyWhen(
		(target) => target === sheet.current,
		() => {
			if (isFull(gradient, holding.most)) {
				sayFull();

				return;
			}

			const taken = takenHold(gradient, [0, 0], reach, kindOf(tool));
			onChange(isDrawing ? laidAcross(taken.gradient, taken.id) : taken.gradient);
			onPick(taken.id);
			requestAnimationFrame(() =>
				room.current?.querySelector<HTMLElement>(`[data-bend="${taken.id}"]`)?.focus(),
			);
		},
	);
	useHotkeys(
		[
			{
				hotkey: "Enter",
				callback: enter.callback,
				options: { ...enter.options, meta: { name: "Take hold of the middle" } },
			},
		],
		{ target: room },
	);

	// A turn of the wheel is many small ones: they're one change once it rests.
	const turning = useRef<{ made: TGradient; rest: number } | null>(null);
	const endTurning = () => {
		const { current: turned } = turning;

		if (turned) {
			window.clearTimeout(turned.rest);
			turning.current = null;
			onChange(turned.made);
			setDraft(null);
		}
	};
	const lastTurn = useRef(endTurning);
	useEffect(() => {
		lastTurn.current = endTurning;
	});
	const turnInto = (made: TGradient) => {
		window.clearTimeout(turning.current?.rest);
		turning.current = {
			made,
			rest: window.setTimeout(() => lastTurn.current(), WHEEL_RESTS),
		};
		setDraft(made);
	};
	useEffect(() => {
		// Changed some other way meanwhile, by an undo say: that's what counts.
		window.clearTimeout(turning.current?.rest);

		if (turning.current) {
			turning.current = null;
			setDraft(null);
		}
	}, [whole]);
	const wheel = (event: WheelEvent) => {
		const from = turning.current?.made ?? gradient;

		event.preventDefault();
		seen();
		const rect = room.current?.getBoundingClientRect();
		const place = placeIn(box.width, box.height, [
			event.clientX - (rect?.left ?? 0) - box.left,
			event.clientY - (rect?.top ?? 0) - box.top,
		]);
		const times = Math.exp(-event.deltaY * (event.ctrlKey ? 0.008 : 0.0016));

		if (event.ctrlKey || tool === "move") {
			turnInto(movedWhole(from, { about: place, times }));

			return;
		}

		const bend = bendOf(from, picked);
		const far = reachWithin((bend?.reach ?? reach) * times);
		onReach(far, bend?.kind ?? kindOf(tool));

		if (bend) {
			turnInto(withBend(from, bend.id, { reach: far }));
		}
	};
	const onWheel = useRef(wheel);
	useEffect(() => {
		onWheel.current = wheel;
	});
	useEffect(() => {
		const { current } = room;

		if (isBare) {
			return;
		}

		const turned = (event: WheelEvent) => onWheel.current(event);
		// Only one that's added by hand may keep the page from zooming.
		current?.addEventListener("wheel", turned, { passive: false });

		return () => current?.removeEventListener("wheel", turned);
	}, []);

	const unit = unitsOf(box.width, box.height);
	const showsRing = (hasMarks || isBare) && at && !isHeld && isNear && tool !== "move" && !picked;

	return (
		<div
			ref={room}
			className={styles.room}
			data-tool={tool}
			data-bare={isBare || undefined}
			data-held={isHeld || undefined}
			data-one-step=""
			onPointerDownCapture={endTurning}
			onPointerDown={(event) => {
				seen();
				hands.takeHold(event, "whole", null);
			}}
			onPointerMove={(event) => {
				seen();
				lookFrom(event);
				hands.onPointerMove(event);
			}}
			onPointerUp={hands.onPointerUp}
			onPointerCancel={hands.onPointerUp}
			onPointerLeave={() => {
				live.current?.lookFrom([0, 0]);
				hands.onPointerLeave();
			}}
		>
			<div
				ref={sheet}
				className={styles.sheet}
				style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
				// biome-ignore lint/a11y/noNoninteractiveTabindex: it is worked with the keyboard, as an application
				tabIndex={0}
				role="application"
				aria-label="Gradient"
				aria-description="Arrow keys move it. Enter takes hold of its middle."
			/>

			{hasMarks && (
				<BendMarks
					gradient={shown}
					name={holding.name}
					box={box}
					picked={picked}
					// A ribbon shows where the hand goes by itself.
					isShown={
						isHeld
							? !isDrawing
							: isPlacing
								? !isPlaying
								: isNear && !(isPlaying && gradient.others.length > 0)
					}
					onTake={take}
					onPick={onPick}
				/>
			)}

			{hasMarks && onLamp && (
				<PlacedMarks
					gradient={draft ? wholeOf(draft) : whole}
					box={box}
					picked={lamp}
					// As it plays they swing, away from where they're put.
					isShown={(isNear || showsLamps) && !isPlaying && !isPlacing && !isDrawing}
					onPick={onLamp}
					onDraft={(made) => {
						seen();
						setDraft(made);
					}}
					onChange={onWhole}
				/>
			)}

			{showsRing && (
				<span
					className={styles.ring}
					style={{
						width: reach * unit * 2,
						height: reach * unit * 2,
						transform: `translate(${at[0] - reach * unit}px, ${at[1] - reach * unit}px)`,
					}}
				/>
			)}
		</div>
	);
};
