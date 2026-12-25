import { type CSSProperties, useEffect, useRef, useState } from "react";

import type { IPatternPicture } from "#/editor/patternLink";
import { onSheet, shapeOfSheet } from "#/editor/prints";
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
	const tall = shown?.tall ?? 1;
	useEffect(() => {
		const element = frame.current;
		const room = element?.parentElement;
		if (!element || !room) {
			return;
		}
		const measure = () => {
			const { offsetWidth: width, offsetHeight: height } = element;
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
	}, [tall]);

	/** How many of the picture's own px go to one of the page's, as the drag begins: that stays as it is. */
	const run = useRef<{ finer: number; from: ISize; last: IPatternPicture; to: IStretch } | null>(
		null,
	);
	const begun = () => {
		if (!run.current && size) {
			const { now } = size;
			const last = seen();
			const finer = own
				? last.height / now.height
				: onSheet(last, SHAPE).height / Math.max(now.height, now.width / SHAPE);
			const { width, height } = picture;
			run.current = { finer, from: own?.from ?? { width, height }, last, to: { wide: 0, tall: 0 } };
		}
		return run.current;
	};
	const stretch = (to: Partial<ISize>) => {
		const drag = begun();
		if (!drag || !size) {
			return;
		}
		const { width, height } = { ...size.now, ...to };
		drag.to = { wide: width / size.most.height, tall: height / size.most.height };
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
		isDragged: dragged !== null,
		stretch,
		done,
		putBack,
	};
};

export type TStretch = ReturnType<typeof useStretch>;
