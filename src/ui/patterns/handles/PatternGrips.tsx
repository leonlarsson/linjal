import { useHotkeys } from "@tanstack/react-hotkeys";
import {
	type CSSProperties,
	type PointerEvent,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

import { allPlacedOf } from "#/doc/finishes/finishSettings";
import { unfinishedMarginOf } from "#/doc/finishes/finishSheet";
import {
	centerAt,
	type IPlaced,
	patternGripsOf,
	pulledTo,
	turnBetween,
	turnedTo,
	withPlaceCopied,
} from "#/doc/patterns/grips";
import { type IPlacedItem, type IPlacedList } from "#/doc/patterns/settings/items";
import { cropOf, placeSeenAt, seenAt } from "#/doc/patterns/shared/crop";
import { isRepeating } from "#/doc/patterns/shared/repeats";
import { boxInsideMargin } from "#/doc/patterns/sizes";
import type { TPatternSettings } from "#/editor/commands/patterns";
import { add, angleOf, clamp, degToRad, radToDeg, rotate, scale, type TVec } from "#/lib/math";
import { Icon, useArrows, useKeepsFocus } from "#/ui/kit";
import { useMediaQuery } from "#/ui/shell/useMediaQuery";

import type { TFinger } from "../usePictureView";

import { calledOf, DRAG_START, KEY_STEP } from "./PlaceHandles";

import styles from "./PatternGrips.module.css";

interface ISize {
	width: number;
	height: number;
}

export interface IPatternGripsProps {
	/** As the pattern is now: at the playhead, for one that moves. */
	settings: TPatternSettings;
	/** The pattern's own size, which its margin is measured in. */
	picture: ISize;
	/** Where it's shown in the room there is for pictures, in px, and that room. */
	area: ISize & { left: number; top: number };
	room: ISize;
	onChange: (settings: TPatternSettings) => void;
	/** Something is taken hold of, or let go of; dropped, all that was dragged is to be put back. */
	onHold: (isHeld: boolean, isDropped: boolean) => void;
	/** Told of something placed on it that's taken hold of, so its list shows that one. */
	onPick: (listId: IPlacedList["id"], id: string) => void;
	/**
	 * A finger lands on a grip. False where it's one of two that are on the picture, which zoom it:
	 * then it holds nothing.
	 */
	onFinger: (event: TFinger) => boolean;
}

/** How far from the middle the arm reaches, in px: the least and the most, and as shares of what's there. */
const ARM: TVec = [84, 180];
const ARM_OF_PICTURE = 0.62;
const ARM_OF_ROOM = 0.42;
/** The nearest two grips on the arm are to each other, in px: a finger takes more room. */
const APART = { mouse: 38, finger: 48 };
/** Which way the arm is for a pattern that has no angle, in degrees: up and to the right. */
const REST_ANGLE = -32;
/** How near the room's edge a grip may be, in px. */
const EDGE = 18;
/** How large the mark of a grip is, in px. */
const GRIP = 24;
/** Shift turns by steps of so many degrees, as in the editor, and sizes by so many of its own steps. */
const TURN_STEP = 15;
const PULL_STEPS = 10;
/** Alt drags so much slower, as it does a number. */
const SLOWLY = 0.1;
/** The middle goes to the very middle of the picture from this near, in px, unless Ctrl is held. */
const SNAP = 7;
/** How long they stay once the pointer rests, in ms: then the pattern is looked at, alone. */
const SHOWN_MS = 2200;
/** How many of the things on the picture show a ring: those nearest the pointer. */
const NEAR_THINGS = 5;
/** How near a thing a finger taps to pick it, and how far it may slip meanwhile, in px. */
const TAP_REACH = 32;
const TAP_SLIP = 8;

const degreesOf = (way: TVec) => radToDeg(angleOf(way));
const wayOf = (degrees: number): TVec => rotate([1, 0], degToRad(degrees));
const along = (from: TVec, way: TVec, by: number): TVec => add(from, scale(way, by));
/** What a placed thing's grip goes by on the page. */
const keyOf = ({ listId, id }: IPlaced) => `${listId} ${id}`;
const percent = (share: number) => `${Math.round(share * 100)}%`;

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
	/** Where the pointer was pressed, and where it was last. */
	from: TVec;
	last: TVec;
	/** Where what's held was, in px in the room. */
	at: TVec;
	/** How far it's gone: across and down, and round the middle in degrees; slower while Alt is held. */
	by: TVec;
	turned: number;
	isMoving: boolean;
	/** The settings it began with and what the pull was at, and how the arm was laid. */
	settings: TPatternSettings;
	value: number;
	pivot: TVec;
	way: TVec;
	reach: number;
}

/**
 * The pattern taken hold of on the picture itself. From its middle goes an arm: pulled out by the
 * grip along it the pattern gets larger, and by the one at its end it's turned; the grip in the
 * middle moves that, where the pattern has one, and what's placed on it (a sun, a hotspot, a lamp)
 * is dragged where it's to be. They're there while the pointer moves over the picture or the
 * keyboard is on one of them, and gone when it rests. Each is a field in the settings too.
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
	// What's shown of it: which is held, and how far out the size's grip is while it's pulled.
	const [holding, setHolding] = useState<{ what: IHeld["what"]; key: string } | null>(null);
	const [pulled, setPulled] = useState<number | null>(null);
	/** The grip that's pointed at, or that the keyboard is on: its words say all of it. */
	const [pointed, setPointed] = useState<string | null>(null);
	/** How far out the size's grip was let go of, and at what size: from there it goes as the size does. */
	const rest = useRef<{ of: string; value: number; reach: number } | null>(null);
	const { pull, turn, center } = patternGripsOf(settings, picture);
	const things = thingsOn(settings, picture);

	const whole = { minX: 0, minY: 0, maxX: picture.width, maxY: picture.height };
	/** What places are shares of, for a list or for the pattern itself: what's inside the margin. */
	const boxOf = (list?: IPlacedList) => {
		const margin = isRepeating(settings)
			? 0
			: list?.isOnWhole
				? unfinishedMarginOf(settings)
				: settings.margin;
		const { box } = boxInsideMargin(whole, margin);

		return {
			left: box.minX,
			top: box.minY,
			width: box.maxX - box.minX,
			height: box.maxY - box.minY,
		};
	};
	/** The same where it's shown in the room. */
	const insideOf = (list?: IPlacedList) => {
		const { left, top, width, height } = boxOf(list);
		const shownAt = area.width / picture.width;

		return {
			left: area.left + left * shownAt,
			top: area.top + top * shownAt,
			width: width * shownAt,
			height: height * shownAt,
		};
	};
	// Cropped, the pattern's places are where they're seen now. What's on the whole
	// picture isn't.
	const crop = cropOf(settings);
	const cropFor = (list?: IPlacedList) => (list?.isOnWhole ? null : crop);
	const placeOf = (place: TVec, list?: IPlacedList): TVec => {
		const inside = insideOf(list);
		const [x, y] = seenAt(cropFor(list), boxOf(list), place);

		return [inside.left + x * inside.width, inside.top + y * inside.height];
	};
	const shareOf = ([x, y]: TVec, list?: IPlacedList): TVec => {
		const inside = insideOf(list);
		const seen: TVec = [(x - inside.left) / inside.width, (y - inside.top) / inside.height];

		return placeSeenAt(cropFor(list), boxOf(list), seen);
	};
	/** A place moved by so much of the picture, as it's seen: across is across, however it's turned. */
	const nudged = (place: TVec, by: TVec, list?: IPlacedList): TVec => {
		const size = boxOf(list);

		return placeSeenAt(cropFor(list), size, add(seenAt(cropFor(list), size, place), by));
	};
	/** Whether a place is in the picture, and not in what of the pattern is outside it. */
	const isOnShow = (place: TVec, list?: IPlacedList) =>
		!cropFor(list) ||
		seenAt(cropFor(list), boxOf(list), place).every((share) => share >= 0 && share <= 1);
	const standOf = (list: IPlacedList, item: IPlacedItem): TVec => [
		item.x,
		item.standIn?.(boxOf(list)) ?? item.y,
	];
	const isInRoom = ([x, y]: TVec) =>
		x >= EDGE && y >= EDGE && x <= room.width - EDGE && y <= room.height - EDGE;

	// The arm is on the pattern's middle, or on the middle of what's seen of the picture where the
	// pattern has none, or its middle is out of sight.
	const middle = placeOf(center && !center.whyOff ? settings.center : [0.5, 0.5]);
	const seen = (start: number, length: number, all: number) =>
		(Math.max(start, 0) + Math.min(start + length, all)) / 2;
	const isMiddleShown =
		isInRoom(middle) && isOnShow(center && !center.whyOff ? settings.center : [0.5, 0.5]);
	const pivotNow: TVec =
		center && isMiddleShown
			? middle
			: [seen(area.left, area.width, room.width), seen(area.top, area.height, room.height)];
	const arm = Math.min(
		clamp(Math.min(area.width, area.height) * ARM_OF_PICTURE, ...ARM),
		Math.min(room.width, room.height) * ARM_OF_ROOM,
	);
	const isCoarse = useMediaQuery("(pointer: coarse)");
	const nearest = isCoarse ? APART.finger : APART.mouse;
	const farthest = Math.max(turn ? arm - nearest : arm, nearest);
	const ownWay = wayOf(turn && !turn.whyOff ? settings.angle + (crop?.rotation ?? 0) : REST_ANGLE);
	// Turned out of the room, it's reached from the other end.
	const isFlipped =
		!isInRoom(along(pivotNow, ownWay, arm)) && isInRoom(along(pivotNow, ownWay, -arm));
	const lying = held.current;
	const pivot = lying?.what === "size" || lying?.what === "angle" ? lying.pivot : pivotNow;
	const angleWay =
		lying?.what === "angle"
			? wayOf(degreesOf(lying.way) + turnBetween(lying.settings.angle, settings.angle))
			: null;
	const way: TVec =
		angleWay ??
		(lying?.what === "size" ? lying.way : isFlipped ? [-ownWay[0], -ownWay[1]] : ownWay);
	/** How far out the size's grip rests: from where it was let go of, as much farther as the size is larger. */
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

	// However many things there are, only the few nearest the pointer have a ring, and under a
	// finger only the one picked by a tap: they neither crowd the picture nor catch a press that's
	// meant to move it. Written straight to the page too, for the press that comes right after.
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
	const reached = useRef({ showNear, tap });
	reached.current = { showNear, tap };

	// Shown by the pointer moving anywhere over the picture's room, not only over a grip; written
	// straight to the page, so a press that comes right after finds the grip it's on.
	useEffect(() => {
		const all = grips.current;
		const around = all?.closest<HTMLElement>("[data-holds-canvas]");

		if (!all || !around) {
			return;
		}

		let resting: ReturnType<typeof setTimeout> | undefined;
		const sleep = () => {
			// Held or pointed at, they stay.
			if (held.current || all.querySelector(":hover")) {
				resting = setTimeout(sleep, SHOWN_MS);

				return;
			}

			all.removeAttribute("data-awake");
		};
		const wake = () => {
			clearTimeout(resting);
			resting = setTimeout(sleep, SHOWN_MS);
			all.setAttribute("data-awake", "");
		};
		const leave = ({ pointerType }: globalThis.PointerEvent) => {
			// A finger lifted has left too: they stay a while for it.
			if (pointerType !== "touch" && !held.current) {
				clearTimeout(resting);
				all.removeAttribute("data-awake");
			}
		};
		// Just switched on, they say so.
		wake();
		const placeIn = ({ clientX, clientY }: globalThis.PointerEvent): TVec => {
			const { left, top } = all.getBoundingClientRect();

			return [clientX - left, clientY - top];
		};
		const near = (event: globalThis.PointerEvent) => {
			pointer.current = placeIn(event);
			reached.current.showNear();
		};
		// One finger that's put down on the picture and lifted where it was has tapped it.
		let tapped: TVec | null = null;
		const land = (event: globalThis.PointerEvent) => {
			near(event);
			const isOnGrip = all.contains(event.target as Element);
			tapped =
				event.pointerType === "touch" && event.isPrimary && !isOnGrip ? placeIn(event) : null;
		};
		const lift = (event: globalThis.PointerEvent) => {
			const at = placeIn(event);

			if (tapped && Math.hypot(at[0] - tapped[0], at[1] - tapped[1]) < TAP_SLIP) {
				reached.current.tap(at);
			}

			tapped = null;
		};
		const miss = () => {
			tapped = null;
		};
		// Tabbed to or worked by the arrow keys, they're there for as long as the keyboard is on one.
		const onFocusIn = ({ target }: FocusEvent) => {
			if ((target as Element).matches(":focus-visible")) {
				all.setAttribute("data-keyed", "");
			}
		};
		const onFocusOut = () => all.removeAttribute("data-keyed");
		all.addEventListener("focusin", onFocusIn);
		all.addEventListener("focusout", onFocusOut);
		around.addEventListener("pointermove", wake);
		around.addEventListener("pointermove", near);
		around.addEventListener("pointerdown", wake);
		around.addEventListener("pointerdown", land);
		around.addEventListener("pointerup", lift);
		around.addEventListener("pointercancel", miss);
		around.addEventListener("pointerleave", leave);

		return () => {
			clearTimeout(resting);
			all.removeEventListener("focusin", onFocusIn);
			all.removeEventListener("focusout", onFocusOut);
			around.removeEventListener("pointermove", wake);
			around.removeEventListener("pointermove", near);
			around.removeEventListener("pointerdown", wake);
			around.removeEventListener("pointerdown", land);
			around.removeEventListener("pointerup", lift);
			around.removeEventListener("pointercancel", miss);
			around.removeEventListener("pointerleave", leave);
		};
	}, []);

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
			// It stays where it's let go of, or as near as an arm goes.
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

		// Alt leaves it where it was and drags a copy, as in the editor.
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

	/** The thing a grip is for, by the name it goes by on the page. */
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
				// Right and up make it larger: by a fiftieth, or its smallest step where that's more.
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
		// Taken over by the picture, for two fingers that zoom it.
		onLostPointerCapture: () => letGo(true),
	});
	/**
	 * What a grip is called and what it's at, once it's pointed at or held: beside it, to the left of
	 * the arm as it goes, so its neighbours on it aren't covered, or over what's held by a finger;
	 * and inside the room.
	 */
	const wordsOf = (key: string, [x, y]: TVec, words: string, arm: TVec | null) => {
		const isHeld = holding?.key === key;

		if (!isHeld && pointed !== key) {
			return null;
		}

		const isUnderFinger = isCoarse && isHeld;
		const [toX, toY]: TVec = !arm || isUnderFinger ? [0, y < 64 ? 1 : -1] : [arm[1], -arm[0]];
		const off = isUnderFinger ? 34 : GRIP / 2 + 4;
		// About as wide as the words are, which is near enough to keep them in sight.
		const half = Math.min(words.length * 6.5 + 14, 220) / 2;
		const middle = clamp(
			x + toX * (off + half),
			half + 4,
			Math.max(room.width - half - 4, half + 4),
		);

		return (
			<span
				className={styles.words}
				style={{
					left: `calc(50% + ${middle - x}px)`,
					top: `calc(50% + ${toY * off}px)`,
					translate: `-50% ${(toY - 1) * 50}%`,
				}}
			>
				{words}
			</span>
		);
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
					aria-label={`Center, ${percent(settings.center[0])} across and ${percent(settings.center[1])} down, on the picture`}
					aria-description={center.whyOff ?? "The arrow keys move it."}
					onPointerDown={(event) => !center.whyOff && take(event, "center", middle)}
				>
					<Icon name="move" size={14} />

					{wordsOf(
						"center",
						middle,
						center.whyOff ?? `Center ${settings.center.map((share) => percent(share)).join(", ")}`,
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
