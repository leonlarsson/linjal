import { type RefObject, useLayoutEffect, useRef, useState } from "react";

/** How far what a part of a bar holds runs out of it, over what's beside it, once it's squeezed. */
const spillOf = (part: Element) =>
	getComputedStyle(part).overflowX === "visible" ? part.scrollWidth - part.clientWidth : 0;

/** How much wider than its room a bar is: past its edge, or into the margin inside it. */
const overBy = (element: HTMLElement) => {
	const edge =
		element.getBoundingClientRect().right -
		Number.parseFloat(getComputedStyle(element).paddingRight || "0");
	const ends = [...element.children].map((child) => child.getBoundingClientRect().right);

	return Math.ceil(
		Math.max(element.scrollWidth - element.clientWidth, ...ends.map((end) => end - edge)) +
			[...element.children].reduce((sum, part) => sum + spillOf(part), 0),
	);
};

/**
 * How far a bar has to fold to fit its width: 0 when everything fits, up to `most`. It's measured,
 * never guessed from the window's width, so the bar fits whatever it holds: while it's wider than
 * its room it folds a step further, and it unfolds a step once its room is as wide as it was
 * when it needed that step. The bar and its children are watched, so a longer name or label
 * counts as much as a narrower window. Folding is the bar's to do, by the step it's at.
 * A bar laid out in more ways than one (on one row, or on two) says which in `layout`: it needs
 * another width in each, so it starts over when that changes.
 */
export const useFoldsToFit = (
	bar: RefObject<HTMLElement | null>,
	most: number,
	layout?: string,
) => {
	const [step, setStep] = useState(0);
	// The width each step needed, written when it didn't fit, so it unfolds only once it would.
	const needs = useRef<number[]>([]);
	const check = useRef(() => {});
	check.current = () => {
		const element = bar.current;

		if (!element) {
			return;
		}

		const over = overBy(element);
		const isOver = over > 1;

		if (isOver && step < most) {
			needs.current[step] = element.clientWidth + over;
			setStep(step + 1);
		} else if (!isOver && step > 0 && element.clientWidth >= (needs.current[step - 1] ?? 0)) {
			setStep(step - 1);
		}
	};
	useLayoutEffect(() => {
		const element = bar.current;

		if (!element) {
			return;
		}

		const observer = new ResizeObserver(() => check.current());
		observer.observe(element);

		for (const child of element.children) {
			observer.observe(child);
		}

		return () => observer.disconnect();
	}, [bar]);
	useLayoutEffect(() => {
		needs.current = [];
		setStep(0);
	}, [layout]);
	// After each step, before it's painted, whether it fits now or needs another.
	useLayoutEffect(() => {
		check.current();
	}, [step, layout]);

	return step;
};
