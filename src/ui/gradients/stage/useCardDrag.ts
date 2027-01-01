import { type CSSProperties, type PointerEvent, type RefObject, useRef, useState } from "react";

import { clamp } from "#/lib/math";

/** How far a pointer goes before it's a drag and not a click, in px. */
const LIFTS_AFTER = 5;
/** How long a finger rests on one before it's a drag and not a scroll, in ms. */
const RESTS = 280;
/** How near an end of the row it scrolls on, and how far at a time, in px. */
const EDGE = 28;
const SCROLL = 6;

interface IDrag {
	from: number;
	to: number;
	/** How far it was dragged, and from the middle of one to the middle of the next. */
	by: number;
	pitch: number;
}

/** Cards in a row that are dragged to another place: the others make room, and it's put there as it's let go. */
export const useCardDrag = (
	row: RefObject<HTMLElement | null>,
	onMove: (from: number, to: number) => void,
) => {
	const [drag, setDrag] = useState<IDrag | null>(null);
	const hasDragged = useRef(false);

	const onPointerDown = (event: PointerEvent, from: number) => {
		const list = row.current;
		hasDragged.current = false;

		if (!list || event.button !== 0 || list.children.length < 2) {
			return;
		}

		const { pointerId, clientX: startX, clientY: startY } = event;
		const isTouch = event.pointerType === "touch";
		const [first, second] = [...list.children].map((card) => card.getBoundingClientRect().left);
		const pitch = second - first;
		const scrolled = list.scrollLeft;
		const last = list.children.length - 1;
		let x = startX;
		let held: IDrag | null = null;
		let frame = 0;

		const follow = () => {
			const { left, right } = list.getBoundingClientRect();
			list.scrollLeft += x < left + EDGE ? -SCROLL : x > right - EDGE ? SCROLL : 0;
			const by = clamp(
				x - startX + list.scrollLeft - scrolled,
				-from * pitch,
				(last - from) * pitch,
			);
			held = { from, to: from + Math.round(by / pitch), by, pitch };
			setDrag(held);
			frame = requestAnimationFrame(follow);
		};
		const lift = () => {
			if (!held) {
				hasDragged.current = true;
				follow();
			}
		};
		const resting = isTouch ? setTimeout(lift, RESTS) : undefined;
		const stop = () => {
			clearTimeout(resting);
			cancelAnimationFrame(frame);
			setDrag(null);
			gone.abort();
		};
		const move = (moved: globalThis.PointerEvent) => {
			if (moved.pointerId !== pointerId) {
				return;
			}

			x = moved.clientX;

			if (!held && Math.hypot(x - startX, moved.clientY - startY) > LIFTS_AFTER) {
				if (isTouch) {
					stop();
				} else {
					lift();
				}
			}
		};
		const drop = (up: globalThis.PointerEvent) => {
			if (up.pointerId !== pointerId) {
				return;
			}

			const put = held;
			stop();

			if (put && put.to !== from) {
				onMove(from, put.to);
			}
		};
		const gone = new AbortController();
		const { signal } = gone;
		window.addEventListener("pointermove", move, { signal });
		window.addEventListener("pointerup", drop, { signal });
		window.addEventListener("pointercancel", stop, { signal });
		// A finger that holds one doesn't scroll the row.
		window.addEventListener("touchmove", (touch) => held && touch.preventDefault(), {
			signal,
			passive: false,
		});
		window.addEventListener(
			"keydown",
			(key) => {
				if (held && key.key === "Escape") {
					key.stopPropagation();
					stop();
				}
			},
			{ signal, capture: true },
		);
	};

	/** Where a card is while one is dragged. */
	const styleOf = (place: number): CSSProperties | undefined => {
		if (!drag) {
			return undefined;
		}

		const { from, to, by, pitch } = drag;
		const gives = place > from && place <= to ? -pitch : place < from && place >= to ? pitch : 0;

		return { transform: `translateX(${place === from ? by : gives}px)` };
	};

	return {
		dragged: drag?.from ?? null,
		styleOf,
		onPointerDown,
		/** What was dragged wasn't clicked. */
		onClickCapture: (event: { preventDefault: () => void; stopPropagation: () => void }) => {
			if (hasDragged.current) {
				hasDragged.current = false;
				event.preventDefault();
				event.stopPropagation();
			}
		},
	};
};
