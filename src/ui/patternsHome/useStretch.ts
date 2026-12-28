import { type CSSProperties, useEffect, useRef, useState } from "react";

import type { IPatternPicture } from "#/editor/patterns/patternLink";
import { onSheet, shapeOfSheet } from "#/editor/patterns/prints";
import type { IStretch } from "#/lib/keptLook";

import { keepStretch, stretchOf } from "./stretched";
import type { TInHand } from "./useInHand";

interface ISize {
	width: number;
	height: number;
}

/** It's only on this one that there's room to. */
const SHAPE = shapeOfSheet("wide");
/** How small it can be made, as a share of how tall it hangs by itself. */
const LEAST = 0.4;

/** A drag, by how things were as it began. */
interface IDrag {
	now: ISize;
	most: ISize;
	/** How many of the picture's own px go to one of the page's: that stays as it is. */
	finer: number;
	/** The size it's put back to. */
	from: ISize;
	last: IPatternPicture;
	to: IStretch;
}

interface IStretchOptions {
	/** What's in hand as it's seen, with what a hand over it has made of it. */
	seen: () => IPatternPicture;
	/** Draws it in another size. */
	layOut: (picture: IPatternPicture) => void;
	/** Takes it in hand as it was drawn last. */
	keepLaidOut: () => void;
}

/**
 * The print's left side and its top, which can be dragged: the pattern is laid out again for the shape
 * it's given, its cells and lines as large as they were. That's the picture's own size from there on.
 */
export const useStretch = (hand: TInHand, { seen, layOut, keepLaidOut }: IStretchOptions) => {
	const frame = useRef<HTMLDivElement>(null);
	const { picture } = hand;
	const own = stretchOf(picture);
	const [dragged, setDragged] = useState<IStretch | null>(null);
	const [size, setSize] = useState<{ now: ISize; most: ISize } | null>(null);
	const shown = dragged ?? own;
	const tall = own?.tall ?? 1;
	const isDragged = dragged !== null;
	const run = useRef<IDrag | null>(null);
	useEffect(() => {
		const element = frame.current;
		const room = element?.parentElement;

		if (!element || !room) {
			return;
		}

		const measure = () => {
			// Measured from what a drag has just changed, one side's rounding would creep into the other.
			if (run.current) {
				return;
			}

			const { width, height } = element.getBoundingClientRect();
			const [, beside] = getComputedStyle(room).gridTemplateColumns.split(" ");
			setSize({
				now: { width, height },
				most: { width: Number.parseFloat(beside), height: height / tall },
			});
		};
		const seenBy = new ResizeObserver(measure);
		seenBy.observe(element);
		seenBy.observe(room);

		return () => seenBy.disconnect();
	}, [tall, isDragged]);

	const begun = () => {
		if (!run.current && size) {
			const { now, most } = size;
			const last = seen();
			const finer = own
				? last.height / now.height
				: onSheet(last, SHAPE).height / Math.max(now.height, now.width / SHAPE);
			const { width, height } = picture;
			const from = own?.from ?? { width, height };
			run.current = { now, most, finer, from, last, to: { wide: 0, tall: 0 } };
		}

		return run.current;
	};
	const stretch = (to: Partial<ISize>) => {
		const drag = begun();

		if (!drag) {
			return;
		}

		const { now, most } = drag;
		const width = Math.min(to.width ?? now.width, most.width);
		const height = Math.min(to.height ?? now.height, most.height);
		drag.to = { wide: width / most.height, tall: height / most.height };
		drag.last = {
			...drag.last,
			width: Math.round(width * drag.finer),
			height: Math.round(height * drag.finer),
		};
		setDragged(drag.to);
		layOut(drag.last);
	};
	const done = () => {
		const { current } = run;

		if (current && current.to.wide > 0) {
			keepStretch(current.last, { ...current.to, from: current.from });
			keepLaidOut();
		}

		run.current = null;
		setDragged(null);
	};
	const putBack = () => {
		if (own) {
			hand.change({ ...picture, ...own.from });
		}
	};

	return {
		frame,
		style: shown ? ({ "--wide": shown.wide, "--tall": shown.tall } as CSSProperties) : undefined,
		size,
		least: size ? LEAST * size.most.height : 0,
		isDragged,
		stretch,
		done,
		putBack,
	};
};

export type TStretch = ReturnType<typeof useStretch>;
