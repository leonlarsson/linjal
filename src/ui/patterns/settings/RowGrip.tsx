import { createContext, useContext, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { announce } from "#/editor/asking/announce";
import { IconButton, useArrows } from "#/ui/kit";

/** A list with one item taken from its place and put at another. */
export const movedIn = <T,>(list: T[], from: number, to: number) => {
	const kept = list.filter((_, index) => index !== from);
	kept.splice(to, 0, list[from]);

	return kept;
};

interface IRowGripProps {
	index: number;
	count: number;
	/** What a row holds, for the grip's name: "color", "border". */
	itemName: string;
	/** The number a row's item goes by, where that isn't its place in the rows. */
	itemNumber?: number;
	/** Puts the item at `index` at another place. */
	onMove: (from: number, to: number) => void;
}

/** Whether a list's rows show their settings, which its rows and their grips change. */
interface IPickFold {
	isFolded: boolean;
	setIsFolded: (isFolded: boolean) => void;
	/** While a row is dragged, the settings are out of the way whether folded or not. */
	setIsDragging: (isDragging: boolean) => void;
}

export const PickFoldContext = createContext<IPickFold | null>(null);

/** Changes what's shown while `held` stays where it is on screen, as far as its column can scroll. */
const holdingStill = (held: Element | null, change: () => void) => {
	const before = held?.getBoundingClientRect().top ?? 0;
	flushSync(change);
	let scroller = held?.parentElement;

	while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) {
		scroller = scroller.parentElement;
	}

	if (held && scroller) {
		scroller.scrollTop += held.getBoundingClientRect().top - before;
	}
};

/**
 * The handle that reorders a row of a list (the colours): dragged to the row the
 * pointer is over, among its siblings marked `data-grip-row`, or moved a row up or down by the arrow
 * keys. The rows go by place, so the item being moved leaves its grip behind: a drag keeps count of
 * where its item has got to, and the keyboard goes along to that row's grip.
 */
export const RowGrip = ({
	index,
	count,
	itemName,
	itemNumber = index + 1,
	onMove,
}: IRowGripProps) => {
	const grip = useRef<HTMLButtonElement>(null);
	const [isHeld, setIsHeld] = useState(false);
	const fold = useContext(PickFoldContext);
	// A drag outlives the render it began in, so it reads the colours as they are now from here.
	const latest = useRef({ count, onMove });
	latest.current = { count, onMove };
	/** Moves the colour at `from` by `steps` rows, and says where it went. */
	const moved = (from: number, steps: number) => {
		const to = Math.min(Math.max(from + steps, 0), latest.current.count - 1);

		if (to !== from) {
			latest.current.onMove(from, to);
		}

		return to;
	};
	const rowsOf = () => {
		const list = grip.current?.closest("[data-grip-row]")?.parentElement;

		return list ? [...list.querySelectorAll<HTMLElement>(":scope > [data-grip-row]")] : [];
	};
	useArrows(grip, {
		name: `Move ${itemName}`,
		onMove: (_, dy) => {
			const to = moved(index, dy);

			if (to !== index) {
				announce(`Moved to ${to + 1} of ${count}`);
				requestAnimationFrame(() =>
					rowsOf()[to]?.querySelector<HTMLElement>("[data-grip]")?.focus(),
				);
			}
		},
	});

	return (
		<IconButton
			ref={grip}
			icon="grip"
			label={`Drag to reorder ${itemName} ${itemNumber}`}
			aria-description="The up and down arrow keys move it."
			data-grip=""
			size="sm"
			disabled={count <= 1}
			data-held={isHeld || undefined}
			onPointerDown={(event) => {
				if (count <= 1) {
					return;
				}

				event.preventDefault();
				let at = index;
				const hold = (isHolding: boolean) =>
					holdingStill(grip.current, () => {
						setIsHeld(isHolding);
						fold?.setIsDragging(isHolding);
					});
				const topOf = () => grip.current?.getBoundingClientRect().top ?? 0;
				const before = topOf();
				hold(true);
				// A column that can't scroll far enough leaves the row somewhere else than the pointer.
				const shift = topOf() - before;
				// The colour goes to the row the pointer is over, as the rows are now.
				const follow = (move: PointerEvent) => {
					const rows = rowsOf();
					const y = move.clientY + shift;
					let over = rows.findIndex((row) => y < row.getBoundingClientRect().bottom);

					if (over === -1) {
						over = rows.length - 1;
					}

					if (over !== at) {
						at = moved(at, over - at);
					}
				};
				const stop = () => {
					window.removeEventListener("pointermove", follow);
					window.removeEventListener("pointerup", stop);
					window.removeEventListener("pointercancel", stop);
					hold(false);
				};
				window.addEventListener("pointermove", follow);
				window.addEventListener("pointerup", stop);
				window.addEventListener("pointercancel", stop);
			}}
		/>
	);
};
