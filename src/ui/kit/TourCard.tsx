import { useHotkey } from "@tanstack/react-hotkeys";
import {
	type CSSProperties,
	type ReactNode,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

import { clamp } from "#/lib/math";

import { Button, IconButton } from "./Button";
import { Icon } from "./Icon";

import styles from "./TourCard.module.css";

interface ITourCardProps {
	/** What it tells to do, or, once that's done, what it did. */
	title: string;
	children: ReactNode;
	/** Which step this is, from 1, of how many. */
	step: number;
	stepCount: number;
	/** What the step asks for was done: a green tick, and Next is the main thing to press. */
	isDone: boolean;
	/** The step asks for nothing, so there's nothing to skip: Next is the main thing to press at once. */
	isOnlyTold?: boolean;
	/** The controls it's about, as they are now: outlined while it shows. */
	pointsAt: () => HTMLElement[];
	/** What its words name by now, outlined in their place; the card stays where it is. */
	outlines?: () => HTMLElement[];
	/**
	 * Which side of them it's on: `beside` the panel they're in (the first of them says how high),
	 * `under` them, or `over` them. Where there's no room for either it's a strip in the page's own layout (`bottom`),
	 * so it covers nothing.
	 */
	side: "beside" | "under" | "over" | "bottom";
	/** How to start it again later, said by its close button. */
	howToReturn: string;
	onNext: () => void;
	onEnd: () => void;
}

/** How far it stays from what it points at, and from the window's edges. */
const GAP = 14;
const EDGE = 8;
/** How far down the card its arrow is, where the window's edge doesn't push it. */
const ARROW_AT = 26;

interface IPlace {
	left: number;
	top: number;
	/** Where its arrow is along its edge. */
	arrow: number;
}

/**
 * One step of a guided tour: a card beside the very controls it's about, which work as ever. It
 * covers and dims nothing, takes no focus, and goes by what's done on the page, not by reading on.
 */
export const TourCard = ({
	title,
	children,
	step,
	stepCount,
	isDone,
	isOnlyTold = false,
	pointsAt,
	outlines = pointsAt,
	side,
	howToReturn,
	onNext,
	onEnd,
}: ITourCardProps) => {
	const card = useRef<HTMLElement>(null);
	const [place, setPlace] = useState<IPlace | null>(null);
	useHotkey("Escape", onEnd, { target: card, meta: { name: "End the tour" } });
	// What it's about is outlined: marked anew each time, since what's done may change what's there.
	useEffect(() => {
		const pointed = outlines();
		for (const one of pointed) {
			one.dataset.isPointedAt = "";
		}
		return () => {
			for (const one of pointed) {
				delete one.dataset.isPointedAt;
			}
		};
	});
	// And brought into view as the step begins.
	useEffect(() => {
		const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		pointsAt()[0]?.scrollIntoView({
			block: side === "bottom" ? "start" : "nearest",
			behavior: isCalm ? "auto" : "smooth",
		});
	}, [pointsAt, side]);
	// Toasts rise over it where it's a strip along the bottom.
	useLayoutEffect(() => {
		const own = card.current;
		if (!own || side !== "bottom") {
			return;
		}
		const root = document.documentElement.style;
		const sizes = new ResizeObserver(() =>
			root.setProperty("--strip-height", `${own.offsetHeight}px`),
		);
		sizes.observe(own);
		return () => {
			sizes.disconnect();
			root.removeProperty("--strip-height");
		};
	}, [side]);
	useLayoutEffect(() => {
		const follow = () => {
			const [first] = pointsAt();
			const at = first?.getBoundingClientRect();
			const own = card.current;
			if (!at || !own || side === "bottom") {
				setPlace(null);
				return;
			}
			const { offsetWidth: width, offsetHeight: height } = own;
			if (side === "under") {
				const left = clamp(at.right - width, EDGE, window.innerWidth - width - EDGE);
				setPlace({ left, top: at.bottom + GAP, arrow: (at.left + at.right) / 2 - left });
				return;
			}
			if (side === "over") {
				const middle = (at.left + at.right) / 2;
				const left = clamp(middle - width / 2, EDGE, window.innerWidth - width - EDGE);
				setPlace({ left, top: at.top - height - GAP, arrow: middle - left });
				return;
			}
			const panel = first.closest("aside")?.getBoundingClientRect() ?? at;
			const middle = clamp(
				Math.min((at.top + at.bottom) / 2, at.top + 60),
				panel.top,
				panel.bottom,
			);
			const top = clamp(middle - ARROW_AT, panel.top + EDGE, window.innerHeight - height - EDGE);
			setPlace({
				left: panel.right + GAP,
				top,
				arrow: clamp(middle - top, ARROW_AT / 2, height - ARROW_AT / 2),
			});
		};
		follow();
		const sizes = new ResizeObserver(follow);
		const [pointed] = pointsAt();
		for (const one of [document.body, card.current, pointed, pointed?.closest("aside")]) {
			if (one) {
				sizes.observe(one);
			}
		}
		window.addEventListener("scroll", follow, { capture: true, passive: true });
		window.addEventListener("resize", follow);
		return () => {
			sizes.disconnect();
			window.removeEventListener("scroll", follow, { capture: true });
			window.removeEventListener("resize", follow);
		};
	}, [pointsAt, side, title]);
	return (
		<section
			ref={card}
			className={styles.card}
			data-side={side}
			aria-label={`Tour, step ${step} of ${stepCount}`}
			style={
				place
					? ({ left: place.left, top: place.top, "--arrow": `${place.arrow}px` } as CSSProperties)
					: undefined
			}
		>
			<div className={styles.words} aria-live="polite">
				<h2 className={styles.title}>
					{isDone && <Icon name="check" size={14} />}

					{title}
				</h2>

				<p className={styles.text}>{children}</p>
			</div>

			<span className={styles.end}>
				<IconButton
					icon="close"
					label="End the tour"
					about={howToReturn}
					size="sm"
					onClick={onEnd}
				/>
			</span>

			<div className={styles.foot}>
				<span className={styles.count}>{`${step} of ${stepCount}`}</span>

				<Button size="sm" variant={isDone || isOnlyTold ? "primary" : "secondary"} onClick={onNext}>
					{step === stepCount ? "Done" : isDone || isOnlyTold ? "Next" : "Skip"}
				</Button>
			</div>
		</section>
	);
};
