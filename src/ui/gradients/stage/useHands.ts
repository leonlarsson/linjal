import { type PointerEvent, type RefObject, useEffect, useRef } from "react";

import type { TBendKind, TGradient } from "#/doc/gradients/gradientSchema";
import { placeIn, unitsOf } from "#/doc/gradients/gradientUnits";
import {
	bendNear,
	bendOf,
	endedAt,
	flowedOn,
	isFull,
	isWayFull,
	kindOf,
	movedWhole,
	reachWithin,
	stirredOn,
	type TGradientTool,
	takenHold,
	turnedBy,
	withBend,
} from "#/editor/gradients/bends";
import { carriedBy, drawnOn } from "#/editor/gradients/ribbons";
import {
	angleOf,
	distance,
	lerpVec,
	radToDeg,
	scale,
	sub,
	type TVec,
	turnBetween,
} from "#/lib/math";

/** Where the picture is in its room, in px. */
export interface IPictureBox {
	left: number;
	top: number;
	width: number;
	height: number;
}

/** What of a bend is in hand: where it was pulled to, the ring of its reach, or its knob. */
export type TBendPart = "place" | "reach" | "knob";

/** How far a hand moves, in px, before it's more than a press. */
const A_PRESS = 4;
/** How near what was placed, in px, a press picks it: a finger covers more than a pointer. */
const ON_ONE = 26;
/** How near the middle of a drop, in px, a press is one on it. */
const ON_A_DROP = 12;
/** How many px across make a whole turn, and how many up make it twice as large. */
const PX_PER_TURN = 300;
const PX_PER_DOUBLE = 130;
/** How far the knob is from the place it turns, in px, while that's as large as it was. */
export const KNOB_FAR = 58;
/** How long back a hand's speed is taken from, in ms, when it lets go. */
const SPEED_OVER = 70;

interface IPress {
	/** The gradient as it was when the hand came down. */
	from: TGradient;
	start: TVec;
	part: TBendPart | "whole";
	bendId: string | null;
	/** As it was at the last move, for a turn that goes round more than once. */
	angle: number;
	turned: number;
	isPress: boolean;
	/** Where it was lately, and when, by the clock of its events. */
	lately: { at: TVec; time: number }[];
}

interface IPinch {
	from: TGradient;
	middle: TVec;
	between: number;
	angle: number;
	turned: number;
}

interface IHands {
	room: RefObject<HTMLElement | null>;
	box: IPictureBox;
	gradient: TGradient;
	tool: TGradientTool;
	reach: number;
	picked: string | null;
	onPick: (id: string | null) => void;
	/** What the hand makes of it so far, and null when it let go of nothing. */
	onDraft: (draft: TGradient | null) => void;
	onChange: (gradient: TGradient) => void;
	onReach: (reach: number, kind: TBendKind) => void;
	/** How many bends there can be. */
	most: number;
	onHeld: (isHeld: boolean) => void;
	onFull: () => void;
	onAt: (at: TVec | null) => void;
}

/** What the pointers on the picture do to it: one takes hold of it, and two pull, turn and size at once. */
export const useHands = (hands: IHands) => {
	const now = useRef(hands);
	useEffect(() => {
		now.current = hands;
	});
	const press = useRef<IPress | null>(null);
	const pinch = useRef<IPinch | null>(null);
	const fingers = useRef(new Map<number, TVec>());
	const draft = useRef<TGradient | null>(null);

	const placeOf = ([x, y]: TVec): TVec => {
		const { box } = now.current;

		return placeIn(box.width, box.height, [x - box.left, y - box.top]);
	};
	const inRoom = ({ clientX, clientY }: { clientX: number; clientY: number }): TVec => {
		const rect = now.current.room.current?.getBoundingClientRect();

		return [clientX - (rect?.left ?? 0), clientY - (rect?.top ?? 0)];
	};
	const hasRoom = (gradient: TGradient) => !isFull(gradient, now.current.most);
	const show = (gradient: TGradient) => {
		draft.current = gradient;
		now.current.onDraft(gradient);
	};
	const drag = (held: IPress, at: TVec) => {
		const { tool, onPick, reach, onFull, onReach } = now.current;
		const by = sub(placeOf(at), placeOf(held.start));

		if (held.part === "whole" && tool === "move") {
			show(movedWhole(held.from, { about: [0, 0], by }));

			return;
		}

		if (!held.bendId) {
			if (!hasRoom(held.from)) {
				press.current = null;
				onFull();

				return;
			}

			const taken = takenHold(held.from, placeOf(held.start), reach, kindOf(tool));
			held.from = taken.gradient;
			held.bendId = taken.id;
			onPick(taken.id);
		}

		const id = held.bendId;
		const bend = bendOf(held.from, id);

		if (!bend) {
			return;
		}

		const [x, y] = placeOf(at);

		if (held.part === "reach") {
			const far = reachWithin(distance([x, y], [bend.toX, bend.toY]));
			onReach(far, bend.kind);
			show(withBend(held.from, id, { reach: far }));
		} else if (held.part === "knob") {
			const way = sub([x, y], [bend.toX, bend.toY]);
			const angle = radToDeg(angleOf(way));
			held.turned += turnBetween(held.angle, angle);
			held.angle = angle;
			const before = distance(placeOf(held.start), [bend.toX, bend.toY]);
			show(
				withBend(held.from, id, {
					...turnedBy(bend, held.turned),
					...(bend.kind !== "drop" && {
						growth: (bend.growth * Math.hypot(...way)) / Math.max(before, 0.01),
					}),
				}),
			);
		} else if (held.part === "whole" && tool === "twirl") {
			show(
				withBend(held.from, id, {
					turn: ((held.start[0] - at[0]) / PX_PER_TURN) * 360,
				}),
			);
		} else if (held.part === "whole" && tool === "swell") {
			show(withBend(held.from, id, { growth: 2 ** ((held.start[1] - at[1]) / PX_PER_DOUBLE) }));
		} else if (held.part === "whole" && kindOf(tool) === "drop") {
			const far = reachWithin(distance([x, y], [bend.x, bend.y]));
			onReach(far, "drop");
			show(withBend(held.from, id, { reach: far }));
		} else if (tool === "draw") {
			show(
				held.part === "whole"
					? drawnOn(draft.current ?? held.from, id, [x, y])
					: withBend(held.from, id, carriedBy(bend, by)),
			);
		} else if (held.part === "whole" && tool === "stir") {
			stir(held, bend.reach, [x, y]);
		} else {
			show(withBend(held.from, id, endedAt(bend, [bend.toX + by[0], bend.toY + by[1]])));
		}
	};
	const stir = (held: IPress, reach: number, to: TVec) => {
		let from = draft.current ?? held.from;
		const bend = bendOf(from, held.bendId);

		// One stir holds only so long a way: a longer one goes on as the next.
		if (bend && isWayFull(bend) && hasRoom(from)) {
			const taken = takenHold(from, [bend.toX, bend.toY], reach, "stir");
			from = taken.gradient;
			held.from = from;
			held.bendId = taken.id;
			now.current.onPick(taken.id);
		}

		show(stirredOn(from, held.bendId ?? "", to));
	};
	/** How fast the hand goes, in the picture's own units a second. */
	const speedOf = ({ lately }: IPress, time: number): TVec => {
		const [first, last] = [lately.find((each) => time - each.time < SPEED_OVER), lately.at(-1)];

		if (!first || !last || last.time - first.time < 8) {
			return [0, 0];
		}

		return scale(sub(placeOf(last.at), placeOf(first.at)), 1000 / (last.time - first.time));
	};
	const twoOf = () => {
		const [one, other] = [...fingers.current.values()];

		return {
			middle: placeOf(lerpVec(one, other, 0.5)),
			between: Math.max(distance(one, other), 12),
			// Up is up in the picture, and down on the screen.
			angle: -radToDeg(angleOf(sub(other, one))),
		};
	};
	/** Two fingers turn and size the place in hand, or all of it where a tool has no such place. */
	const turnsWhole = () => {
		const { tool } = now.current;

		return tool === "move" || kindOf(tool) !== "pull";
	};
	const startPinch = () => {
		const { gradient, reach, onPick } = now.current;
		const two = twoOf();
		let from = draft.current ?? gradient;

		if (turnsWhole()) {
			press.current = null;
		} else if (!press.current?.bendId && hasRoom(from)) {
			const taken = takenHold(from, two.middle, reach);
			from = taken.gradient;
			onPick(taken.id);
			press.current = {
				...(press.current ?? { start: [0, 0], angle: 0, turned: 0, isPress: false, lately: [] }),
				part: "whole",
				from,
				bendId: taken.id,
			};
		}

		pinch.current = { from, ...two, turned: 0 };
	};
	const movePinch = (held: IPinch) => {
		const two = twoOf();
		held.turned += turnBetween(held.angle, two.angle);
		held.angle = two.angle;
		const times = two.between / held.between;
		const by = sub(two.middle, held.middle);
		const bend = turnsWhole() ? undefined : bendOf(held.from, bendIdInHand());

		show(
			bend
				? withBend(held.from, bend.id, {
						toX: bend.toX + by[0],
						toY: bend.toY + by[1],
						turn: bend.turn + held.turned,
						growth: bend.growth * times,
					})
				: movedWhole(held.from, { about: held.middle, by, turn: held.turned, times }),
		);
	};
	const bendIdInHand = () => press.current?.bendId ?? null;
	/** A press lets a drop fall, of the size the last one was; on one there is, right in its middle. */
	const dropAt = ({ from, start, bendId }: IPress) => {
		const { box, onChange, onFull, onPick, reach, tool } = now.current;
		const at = placeOf(start);
		const near = ON_A_DROP / unitsOf(box.width, box.height);
		// By where it is, since a drop's mark may not be there yet.
		const under =
			bendOf(from, bendId) ??
			(tool === "drop"
				? from.bends.find(
						({ kind, toX, toY }) => kind === "drop" && distance(at, [toX, toY]) < near,
					)
				: undefined);
		const place: TVec = under ? [under.toX, under.toY] : at;

		if (!hasRoom(from)) {
			onFull();
		} else {
			const taken = takenHold(from, place, reach, "drop");
			onChange(taken.gradient);

			if (tool === "place") {
				onPick(taken.id);
			}
		}
	};
	const letGo = (time: number) => {
		const { onChange, onDraft, onHeld, onPick, tool } = now.current;
		const held = press.current;

		if (draft.current) {
			const isStirred = held?.part === "whole" && tool === "stir" && held.bendId;
			onChange(
				isStirred ? flowedOn(draft.current, held.bendId ?? "", speedOf(held, time)) : draft.current,
			);
		} else if (
			held?.isPress &&
			(held.part === "whole" ? kindOf(tool) === "drop" : held.part === "place" && tool === "drop")
		) {
			dropAt(held);
		} else if (held?.isPress && held.part === "whole") {
			const { box, picked } = now.current;
			const under = bendNear(
				held.from,
				placeOf(held.start),
				ON_ONE / unitsOf(box.width, box.height),
			);
			onPick(under && under.id !== picked ? under.id : null);
		}

		press.current = null;
		pinch.current = null;
		draft.current = null;
		onDraft(null);
		onHeld(false);
	};

	/** Takes hold of the picture, or of a part of one of its bends. */
	const takeHold = (event: PointerEvent, part: IPress["part"], bendId: string | null) => {
		if (event.button !== 0) {
			return;
		}

		const { room, gradient, onHeld, onPick } = now.current;
		const at = inRoom(event);
		room.current?.setPointerCapture(event.pointerId);
		fingers.current.set(event.pointerId, at);
		onHeld(true);

		if (fingers.current.size === 2) {
			startPinch();

			return;
		}

		if (fingers.current.size > 2) {
			return;
		}

		const bend = bendOf(gradient, bendId);

		if (bend) {
			onPick(bend.id);
		}

		press.current = {
			from: gradient,
			start: at,
			part,
			bendId,
			angle: bend ? radToDeg(angleOf(sub(placeOf(at), [bend.toX, bend.toY]))) : 0,
			turned: 0,
			isPress: true,
			lately: [{ at, time: event.timeStamp }],
		};
	};
	const onPointerMove = (event: PointerEvent) => {
		const at = inRoom(event);

		if (event.pointerType !== "touch") {
			now.current.onAt(at);
		}

		if (!fingers.current.has(event.pointerId)) {
			return;
		}

		fingers.current.set(event.pointerId, at);

		if (pinch.current && fingers.current.size >= 2) {
			movePinch(pinch.current);

			return;
		}

		const held = press.current;

		if (!held || pinch.current) {
			return;
		}

		if (held.isPress && distance(at, held.start) < A_PRESS) {
			return;
		}

		held.isPress = false;
		held.lately = [...held.lately.slice(-12), { at, time: event.timeStamp }];
		drag(held, at);
	};
	const onPointerUp = (event: PointerEvent) => {
		if (!fingers.current.delete(event.pointerId)) {
			return;
		}

		// The last finger of two leaves it as it is, or it would jump to where that one is.
		if (fingers.current.size === 0) {
			letGo(event.timeStamp);
		}
	};

	return {
		takeHold,
		onPointerMove,
		onPointerUp,
		onPointerLeave: () => now.current.onAt(null),
	};
};
