import { useHotkeys } from "@tanstack/react-hotkeys";
import {
	type CSSProperties,
	type PointerEvent,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

import { allPlacedOf } from "#/doc/finishes/finishLamps";
import {
	centerAt,
	type IPlaced,
	patternGripsOf,
	pulledTo,
	turnedTo,
	withPlaceCopied,
} from "#/doc/patterns/grips";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import type { IPlacedList } from "#/doc/patterns/settings/items";
import { cropOf } from "#/doc/patterns/shared/crop";
import { clamp, type TVec, turnBetween } from "#/lib/math";
import type { ISize } from "#/lib/size";
import { inPercent } from "#/lib/words";
import { Icon, useArrows, useKeepsFocus } from "#/ui/kit";
import { useMediaQuery } from "#/ui/shell/useMediaQuery";

import type { TFinger } from "../usePictureView";

import { GripWords } from "./GripWords";
import { along, armOf, degreesOf, isInRoom, wayOf } from "./gripArm";
import { gripPlaces } from "./gripPlaces";
import { calledOf, DRAG_START, KEY_STEP } from "./PlaceHandles";
import { useGripsAwake } from "./useGripsAwake";

import styles from "./PatternGrips.module.css";

export interface IPatternGripsProps {
	settings: TPatternSettings;
	picture: ISize;
	/** Where it's shown in the room there is for pictures, in px, and that room. */
	area: ISize & { left: number; top: number };
	room: ISize;
	onChange: (settings: TPatternSettings) => void;
	onHold: (isHeld: boolean, isDropped: boolean) => void;
	/** Told of something placed on it that's taken hold of, so its list shows that one. */
	onPick: (listId: IPlacedList["id"], id: string) => void;
	/**
	 * A finger lands on a grip.
	 * False where it's one of two that are on the picture, which zoom it: then it holds nothing.
	 */
	onFinger: (event: TFinger) => boolean;
}

/** Shift turns by steps of so many degrees, as in the editor, and sizes by so many of its own steps. */
const TURN_STEP = 15;
const PULL_STEPS = 10;
/** Alt drags so much slower, as it does a number. */
const SLOWLY = 0.1;
/** The middle goes to the very middle of the picture from this near, in px, unless Ctrl is held. */
const SNAP = 7;
/** How many of the things nearest the pointer have a ring. */
const NEAR_THINGS = 5;
/** How near a thing a finger taps to pick it, in px. */
const TAP_REACH = 32;

const keyOf = ({ listId, id }: IPlaced) => `${listId} ${id}`;

/** The things on a picture to take hold of: all that's placed on it, but for what lies all over. */
const thingsOn = (settings: TPatternSettings, picture: ISize) =>
	allPlacedOf(settings, picture).flatMap((list) =>
		list.items.filter((item) => !item.isEverywhere).map((item) => ({ list, item })),
	);

/** What the pointer holds, how it was as it was pressed, and how far it's been dragged since. */
interface IHeld {
	what: "size" | "angle" | "center" | "thing";
	/** Which thing, for one: another than the one pressed once that's been copied. */
	placed: IPlaced | null;
	pointerId: number;
	from: TVec;
	last: TVec;
	/** Where what's held was, in px in the room. */
	at: TVec;
	/** How far it's gone: across and down, and round the middle in degrees; slower while Alt is held. */
	by: TVec;
	turned: number;
	isMoving: boolean;
	settings: TPatternSettings;
	value: number;
	pivot: TVec;
	way: TVec;
	reach: number;
}

/**
 * The pattern taken hold of on the picture itself.
 * From its middle goes an arm.
 * Pulled out by the grip along it the pattern gets larger, and by the one at its end it's turned.
 */
export const PatternGrips = ({
	settings,
	picture,
	area,
	room,
	onChange,
	onHold,
	onPick,
	onFinger,
}: IPatternGripsProps) => {
	const grips = useRef<HTMLDivElement>(null);
	const held = useRef<IHeld | null>(null);
	const [holding, setHolding] = useState<{ what: IHeld["what"]; key: string } | null>(null);
	const [pulled, setPulled] = useState<number | null>(null);
	const [pointed, setPointed] = useState<string | null>(null);
	const rest = useRef<{ of: string; value: number; reach: number } | null>(null);
	const { pull, turn, center } = patternGripsOf(settings, picture);
	const things = thingsOn(settings, picture);

	const { insideOf, placeOf, shareOf, nudged, isOnShow, standOf } = gripPlaces(
		settings,
		picture,
		area,
	);
	const centerPlace: TVec = center && !center.whyOff ? settings.center : [0.5, 0.5];
	const middle = placeOf(centerPlace);
	const isMiddleShown = isInRoom(middle, room) && isOnShow(centerPlace);
	const isCoarse = useMediaQuery("(pointer: coarse)");
	const resting = armOf({
		area,
		room,
		middle: center && isMiddleShown ? middle : null,
		angle: turn && !turn.whyOff ? settings.angle + (cropOf(settings)?.rotation ?? 0) : null,
		hasTurn: turn !== null,
		isCoarse,
	});
	const { length: arm, nearest, farthest } = resting;
	const lying = held.current;
	const pivot = lying?.what === "size" || lying?.what === "angle" ? lying.pivot : resting.pivot;
	const angleWay =
		lying?.what === "angle"
			? wayOf(degreesOf(lying.way) + turnBetween(lying.settings.angle, settings.angle))
			: null;
	const way: TVec = angleWay ?? (lying?.what === "size" ? lying.way : resting.way);
	const restingReach = () => {
		if (!pull) {
			return 0;
		}

		const { value } = pull;
		const of = `${settings.kind} ${pull.key}`;

		if (rest.current?.of !== of) {
			rest.current = { of, value, reach: Math.sqrt(nearest * farthest) };
		}

		const { value: was, reach } = rest.current;

		return clamp((reach * value) / was, nearest, farthest);
	};
	const reach = pulled ?? restingReach();

	// However many things there are, only the few nearest the pointer have a ring.
	// Written straight to the page too, for the press that comes right after.
	const [pickedKey, setPickedKey] = useState<string | null>(null);
	const pointer = useRef<TVec | null>(null);
	const places = things
		.filter(({ list, item }) => isOnShow(standOf(list, item), list))
		.map(({ list, item }) => ({
			placed: { listId: list.id, id: item.id },
			at: placeOf(standOf(list, item), list),
		}))
		.filter(({ at: [x, y] }) => x >= 0 && y >= 0 && x <= room.width && y <= room.height);
	const nearestTo = ([x, y]: TVec) =>
		places
			.map((one) => ({ ...one, far: Math.hypot(one.at[0] - x, one.at[1] - y) }))
			.sort((a, b) => a.far - b.far);
	const showNear = () => {
		if (held.current) {
			return;
		}

		const near = isCoarse
			? [pickedKey]
			: nearestTo(pointer.current ?? pivot)
					.slice(0, NEAR_THINGS)
					.map(({ placed }) => keyOf(placed));

		for (const thing of grips.current?.querySelectorAll<HTMLElement>(`.${styles.thing}`) ?? []) {
			thing.toggleAttribute("data-near", near.includes(thing.dataset.grip ?? ""));
		}
	};
	useLayoutEffect(showNear);
	/** A finger tapped the picture: what's there is picked, or nothing is any more. */
	const tap = (at: TVec) => {
		const [nearest] = nearestTo(at);
		const placed = nearest?.far <= TAP_REACH ? nearest.placed : null;
		setPickedKey(placed && keyOf(placed));

		if (placed) {
			onPick(placed.listId, placed.id);
		}
	};
	useGripsAwake({
		grips,
		isHolding: () => held.current !== null,
		onNear: (at) => {
			pointer.current = at;
			showNear();
		},
		onTap: tap,
	});

	const take = (
		event: PointerEvent<HTMLElement>,
		what: IHeld["what"],
		at: TVec,
		placed: IPlaced | null = null,
	) => {
		if (event.button !== 0 || held.current || (event.pointerType === "touch" && !onFinger(event))) {
			return;
		}

		event.currentTarget.setPointerCapture(event.pointerId);
		const from: TVec = [event.clientX, event.clientY];
		grips.current?.removeAttribute("data-keyed");
		held.current = {
			what,
			placed,
			pointerId: event.pointerId,
			from,
			last: from,
			at,
			by: [0, 0],
			turned: 0,
			isMoving: false,
			settings,
			value: pull?.value ?? 0,
			pivot,
			way,
			reach,
		};
		setHolding({ what, key: event.currentTarget.dataset.grip ?? "" });
		onHold(true, false);
	};
	const letGo = (isDropped: boolean) => {
		const was = held.current;

		if (!was) {
			return;
		}

		held.current = null;
		setHolding(null);

		if (was.what === "size" && pull && pulled !== null && !isDropped) {
			rest.current = {
				of: `${settings.kind} ${pull.key}`,
				value: pull.value,
				reach: clamp(pulled, nearest, farthest),
			};
		}

		setPulled(null);
		onHold(false, isDropped && was.isMoving);
	};
	useHotkeys(
		(["Escape", "Shift+Escape"] as const).map((hotkey) => ({
			hotkey,
			callback: () => letGo(true),
			options: { enabled: holding !== null, meta: { name: "Drop what's being dragged" } },
		})),
	);
	// Its picture may go while it's held (another kind, a grid): nothing stays held for it.
	const latest = useRef(letGo);
	latest.current = letGo;
	useEffect(() => () => latest.current(false), []);

	const drag = (event: PointerEvent<HTMLElement>) => {
		const now = held.current;

		if (!now || now.pointerId !== event.pointerId) {
			return;
		}

		const to: TVec = [event.clientX, event.clientY];
		const isStarting = !now.isMoving;
		now.isMoving ||= Math.hypot(to[0] - now.from[0], to[1] - now.from[1]) >= DRAG_START;

		if (!now.isMoving) {
			return;
		}

		const pace = event.altKey && now.what !== "thing" ? SLOWLY : 1;
		const box = grips.current?.getBoundingClientRect();
		const fromPivot = ([x, y]: TVec): TVec => [
			x - (box?.left ?? 0) - now.pivot[0],
			y - (box?.top ?? 0) - now.pivot[1],
		];
		now.by = [now.by[0] + (to[0] - now.last[0]) * pace, now.by[1] + (to[1] - now.last[1]) * pace];
		now.turned += turnBetween(degreesOf(fromPivot(now.last)), degreesOf(fromPivot(to))) * pace;
		now.last = to;

		if (now.what === "size" && pull) {
			const out = Math.max(now.reach + now.by[0] * now.way[0] + now.by[1] * now.way[1], 1);
			setPulled(out);
			const value = pulledTo(pull, (now.value * out) / now.reach, event.shiftKey ? PULL_STEPS : 1);

			if (value !== pull.value) {
				onChange({ ...settings, [pull.key]: value });
			}

			return;
		}

		if (now.what === "angle") {
			const angle = turnedTo(now.settings.angle + now.turned, event.shiftKey ? TURN_STEP : 1);

			if (angle !== settings.angle) {
				onChange({ ...settings, angle });
			}

			return;
		}

		// Shift keeps to the way it's gone the most, across or down.
		const [dx, dy] = now.by;
		const by: TVec = !event.shiftKey ? now.by : Math.abs(dx) >= Math.abs(dy) ? [dx, 0] : [0, dy];
		const at: TVec = [now.at[0] + by[0], now.at[1] + by[1]];

		if (now.what === "center") {
			const inside = insideOf();
			const near = event.ctrlKey || event.metaKey ? 0 : SNAP;
			const next = centerAt(shareOf(at), [near / inside.width, near / inside.height]);

			if (next.some((share, i) => share !== settings.center[i])) {
				onChange({ ...settings, center: next });
			}

			return;
		}

		if (!now.placed) {
			return;
		}

		const copied =
			isStarting && event.altKey ? withPlaceCopied(settings, picture, now.placed) : null;

		if (copied) {
			now.placed = { ...now.placed, id: copied.id };
			setHolding({ what: "thing", key: keyOf(now.placed) });
			setPickedKey(keyOf(now.placed));
			onPick(now.placed.listId, copied.id);
		}

		moveThing(copied?.settings ?? settings, now.placed, at);
	};
	const moveThing = (from: TPatternSettings, { listId, id }: IPlaced, at: TVec) => {
		const list = allPlacedOf(from, picture).find((one) => one.id === listId);

		if (list) {
			const [x, y] = shareOf(at, list);
			onChange({ ...from, ...list.withMoved(id, clamp(x, 0, 1), clamp(y, 0, 1)) });
		}
	};

	const thingAt = (target: EventTarget | null) =>
		target instanceof HTMLElement
			? things.find(
					({ list, item }) => keyOf({ listId: list.id, id: item.id }) === target.dataset.grip,
				)
			: undefined;
	useArrows(grips, {
		name: "Size, turn or move on the picture",
		onMove: (dx, dy, event) => {
			const what = (event.target as HTMLElement).dataset.grip;
			grips.current?.setAttribute("data-keyed", "");

			if (what === "size" && pull && !pull.whyOff) {
				const steps = dx - dy;
				const { value } = pull;
				const far = pulledTo(pull, value * 1.02 ** steps);
				const near = pulledTo(pull, value + pull.step * Math.sign(steps));
				onChange({
					...settings,
					[pull.key]: steps > 0 ? Math.max(far, near) : Math.min(far, near),
				});
			} else if (what === "angle" && turn && !turn.whyOff) {
				onChange({ ...settings, angle: turnedTo(settings.angle + dx + dy) });
			} else if (what === "center" && center && !center.whyOff) {
				onChange({
					...settings,
					center: centerAt(nudged(settings.center, [dx / 100, dy / 100])),
				});
			}

			const thing = thingAt(event.target);

			if (thing) {
				const { list, item } = thing;
				const to = placeOf(nudged(standOf(list, item), [dx * KEY_STEP, dy * KEY_STEP], list), list);
				moveThing(settings, { listId: list.id, id: item.id }, to);
			}
		},
	});
	useHotkeys(
		(["Delete", "Backspace"] as const).map((hotkey) => ({
			hotkey,
			callback: ({ target }: KeyboardEvent) => {
				const thing = thingAt(target);

				if (thing && thing.list.items.length > (thing.list.least ?? 0)) {
					onChange({ ...settings, ...thing.list.without(thing.item.id) });
				}
			},
			options: { meta: { name: "Remove from the picture" } },
		})),
		{ target: grips },
	);
	useKeepsFocus(grips, "[data-grip]");

	const styleAt = ([left, top]: TVec): CSSProperties => ({ left, top });
	const gripProps = (key: string, at: TVec, whyOff: string | null = null) => ({
		"data-grip": key,
		"data-held": holding?.key === key || undefined,
		"aria-disabled": whyOff ? true : undefined,
		style: styleAt(at),
		onPointerEnter: () => setPointed(key),
		onPointerLeave: () => setPointed(null),
		onFocus: () => setPointed(key),
		onBlur: () => setPointed(null),
		onPointerMove: drag,
		onPointerUp: () => letGo(false),
		onPointerCancel: () => letGo(true),
		onLostPointerCapture: () => letGo(true),
	});
	const wordsOf = (key: string, at: TVec, words: string, armWay: TVec | null) => {
		const isHeld = holding?.key === key;

		return isHeld || pointed === key ? (
			<GripWords
				at={at}
				roomWidth={room.width}
				way={armWay}
				isUnderFinger={isCoarse && isHeld}
				words={words}
			/>
		) : null;
	};
	const sizeAt = along(pivot, way, reach);
	const angleAt = along(pivot, way, arm);
	const armEnd = turn ? arm : reach;
	const hasArm = pull !== null || turn !== null;
	// Out of sight there's nothing to take hold of, unless that's where it's being dragged.
	const showsCenter = center !== null && (isMiddleShown || holding?.what === "center");

	return (
		// biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields.
		<div
			ref={grips}
			className={styles.grips}
			role="group"
			aria-label="Handles on the picture"
			data-one-step=""
			data-holding={holding?.what}
		>
			{things.map(({ list, item }) => {
				const placed = { listId: list.id, id: item.id };
				const at = placeOf(standOf(list, item), list);
				const name = calledOf(list, item);

				return (
					<button
						key={keyOf(placed)}
						{...gripProps(keyOf(placed), at)}
						type="button"
						className={styles.thing}
						aria-label={`${name} on the picture`}
						aria-description="The arrow keys move it, Delete removes it."
						onPointerDown={(event) => {
							take(event, "thing", at, placed);
							onPick(list.id, item.id);
						}}
					>
						{wordsOf(keyOf(placed), at, name, null)}
					</button>
				);
			})}

			{hasArm && (
				<svg className={styles.arm} style={styleAt(pivot)} aria-hidden="true">
					{holding?.what === "angle" && <circle r={arm} />}

					<line className={styles.edge} x2={way[0] * armEnd} y2={way[1] * armEnd} />

					<line x2={way[0] * armEnd} y2={way[1] * armEnd} />

					{!showsCenter && <circle className={styles.hub} r={3} />}
				</svg>
			)}

			{showsCenter && (
				<button
					{...gripProps("center", middle, center.whyOff)}
					type="button"
					className={styles.grip}
					aria-label={`Center, ${inPercent(settings.center[0])} across and ${inPercent(settings.center[1])} down, on the picture`}
					aria-description={center.whyOff ?? "The arrow keys move it."}
					onPointerDown={(event) => !center.whyOff && take(event, "center", middle)}
				>
					<Icon name="move" size={14} />

					{wordsOf(
						"center",
						middle,
						center.whyOff ??
							`Center ${settings.center.map((share) => inPercent(share)).join(", ")}`,
						hasArm ? way : null,
					)}
				</button>
			)}

			{pull && (
				<button
					{...gripProps("size", sizeAt, pull.whyOff)}
					type="button"
					className={styles.grip}
					role="slider"
					aria-label={`${pull.name} on the picture`}
					aria-description={pull.whyOff ?? undefined}
					aria-valuemin={pull.least}
					aria-valuemax={pull.most}
					aria-valuenow={pull.value}
					aria-valuetext={`${pull.value}${pull.suffix}`}
					onPointerDown={(event) => !pull.whyOff && take(event, "size", sizeAt)}
				>
					<span className={styles.along} style={{ rotate: `${degreesOf(way)}deg` }}>
						<Icon name="scrub" size={14} />
					</span>

					{wordsOf("size", sizeAt, pull.whyOff ?? `${pull.name} ${pull.value}${pull.suffix}`, way)}
				</button>
			)}

			{turn && (
				<button
					{...gripProps("angle", angleAt, turn.whyOff)}
					type="button"
					className={styles.grip}
					role="slider"
					aria-label="Angle on the picture"
					aria-description={turn.whyOff ?? undefined}
					aria-valuemin={-180}
					aria-valuemax={180}
					aria-valuenow={settings.angle}
					aria-valuetext={`${settings.angle}°`}
					onPointerDown={(event) => !turn.whyOff && take(event, "angle", angleAt)}
				>
					<Icon name="rotateCw" size={14} />

					{wordsOf("angle", angleAt, turn.whyOff ?? `Angle ${settings.angle}°`, way)}
				</button>
			)}
		</div>
	);
};
