import { type RefObject, useEffect, useRef } from "react";

import type { TVec } from "#/lib/math";

interface IPen {
	/** Where it was put down, in px of the place it draws on. */
	onStart: (spot: TVec) => void;
	/** Where it's been since. */
	onMove: (spots: TVec[]) => void;
	/** Let go, or, without a line, taken for something else: a scroll, a press. */
	onEnd: (line: TVec[] | null) => void;
	/** Where a mouse or a pen is that hasn't been put down; null once it's gone. */
	onHover: (spot: TVec | null) => void;
}

/** A finger that has rested this long before it moves draws, whichever way it goes, in ms. */
const RESTS = 130;
/** How far a finger goes before it's one or the other, and how large the least of lines is, in px. */
const SETS_OUT = 7;
const LEAST = 24;

/** Swept up or down, near enough: clearly more that way than sideways. */
const isUpright = (x: number, y: number) => Math.abs(y) >= Math.abs(x) * 1.6;

/**
 * Drawing on a part of a page that scrolls. A mouse or a pen draws at once. A finger does both:
 * set out sideways, or rested a moment first, it draws; swept up or down, it scrolls the page as
 * it would anywhere (the place says `touch-action: pan-y`).
 */
export const usePen = (place: RefObject<HTMLElement | null>, pen: IPen) => {
	const latest = useRef(pen);
	latest.current = pen;
	useEffect(() => {
		const element = place.current;

		if (!element) {
			return;
		}

		let hand: {
			id: number;
			line: TVec[];
			at: number;
			isTouch: boolean;
			/** It draws, */
			isSet: boolean;
			/** or it's a scroll, which the browser takes over. */
			isScroll: boolean;
		} | null = null;
		let box = { left: 0, top: 0 };
		const spotOf = (event: { clientX: number; clientY: number }): TVec => [
			event.clientX - box.left,
			event.clientY - box.top,
		];
		const setOut = () => {
			if (hand && !hand.isSet) {
				hand.isSet = true;
				latest.current.onStart(hand.line[0]);
				latest.current.onMove(hand.line.slice(1));
			}
		};
		/** It lay still a moment before it set out. */
		const isRested = (event: Event) => hand !== null && event.timeStamp - hand.at > RESTS;
		const down = (event: PointerEvent) => {
			if (event.button !== 0 || hand || (event.target as Element).closest("button, a")) {
				return;
			}

			box = element.getBoundingClientRect();
			latest.current.onHover(null);
			hand = {
				...{ id: event.pointerId, line: [spotOf(event)], at: event.timeStamp },
				...{ isTouch: event.pointerType === "touch", isSet: false, isScroll: false },
			};
			element.setPointerCapture(event.pointerId);

			if (event.pointerType !== "touch") {
				setOut();
			}
		};
		const move = (event: PointerEvent) => {
			if (!hand && event.pointerType !== "touch") {
				box = element.getBoundingClientRect();
				latest.current.onHover(spotOf(event));
			}

			if (hand?.id !== event.pointerId) {
				return;
			}

			// Every place it's been since the last frame, or a quick line has corners.
			const all = event.getCoalescedEvents?.() ?? [];
			const spots = (all.length > 0 ? all : [event]).map(spotOf);
			hand.line.push(...spots);

			if (hand.isSet) {
				latest.current.onMove(spots);

				return;
			}

			const [from, to] = [hand.line[0], hand.line[hand.line.length - 1]];
			const [x, y] = [Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])];

			if (hand.isScroll || Math.hypot(x, y) <= SETS_OUT) {
				return;
			}

			if (hand.isTouch && !isRested(event) && isUpright(x, y)) {
				hand.isScroll = true;
			} else {
				setOut();
			}
		};
		const end = (event: PointerEvent) => {
			if (hand?.id !== event.pointerId) {
				return;
			}

			const { line, isSet } = hand;
			hand = null;
			const xs = line.map(([x]) => x);
			const ys = line.map(([, y]) => y);
			const reach = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));

			if (isSet) {
				const isLine = event.type === "pointerup" && line.length > 3 && reach > LEAST;
				latest.current.onEnd(isLine ? line : null);
			}
		};
		const leave = () => latest.current.onHover(null);
		/** Keeps the page still under a finger that draws; one swept up or down is the page's. */
		const touch = (event: TouchEvent) => {
			if (!hand || event.touches.length > 1 || !event.cancelable) {
				return;
			}

			const { clientX, clientY } = event.touches[0];
			const [x, y] = [clientX - box.left - hand.line[0][0], clientY - box.top - hand.line[0][1]];

			if (hand.isSet || (!hand.isScroll && (isRested(event) || !isUpright(x, y)))) {
				event.preventDefault();
			}
		};
		element.addEventListener("pointerdown", down);
		element.addEventListener("pointermove", move);
		element.addEventListener("pointerup", end);
		element.addEventListener("pointercancel", end);
		element.addEventListener("pointerleave", leave);
		element.addEventListener("touchmove", touch, { passive: false });

		return () => {
			element.removeEventListener("pointerdown", down);
			element.removeEventListener("pointermove", move);
			element.removeEventListener("pointerup", end);
			element.removeEventListener("pointercancel", end);
			element.removeEventListener("pointerleave", leave);
			element.removeEventListener("touchmove", touch);
		};
	}, [place]);
};
