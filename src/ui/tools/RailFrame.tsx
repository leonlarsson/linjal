import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";

import { useNarrowLayout } from "../shell/useMediaQuery";

import styles from "./ToolRail.module.css";

/** A tool's button and the gap under it, in a rail laid out in columns (matches the stylesheet). */
const SLOT_HEIGHT = 32;

interface IRailFrameProps {
	/** How many things there are to lay out: every button, and the colors. */
	slotCount: number;
	dividerCount: number;
	children: ReactNode;
}

/** The strip the tools are in, down the left edge, laid out by how much of it fits. */
export const RailFrame = ({ slotCount, dividerCount, children }: IRailFrameProps) => {
	const rail = useRef<HTMLElement>(null);
	// How many of them fit in one column: the rail takes another when it's too short for all (a panel is open
	// under the canvas), instead of hiding the lower tools.
	const [rowCount, setRowCount] = useState(slotCount);
	// Shorter than all of it, the rail closes up its gaps before anything scrolls out of sight.
	const [isTight, setIsTight] = useState(false);
	// And too short even for that, it takes a second column in any window.
	const [isShort, setIsShort] = useState(false);
	const isNarrow = useNarrowLayout();
	useEffect(() => {
		const element = rail.current;

		if (!element) {
			return;
		}

		// With room between everything, by its stylesheet: the padding, a button and its gap for
		// every slot but the last, the dividers and the colors.
		const roomyHeight = 12 + (slotCount - 1) * 30 + dividerCount * 9 + 34;
		const tightHeight = 12 + (slotCount - 1) * 28 + dividerCount * 3 + 32;
		const observer = new ResizeObserver(() => {
			setIsTight(element.clientHeight < roomyHeight);
			setIsShort(element.clientHeight < tightHeight);
			const fits = Math.max(Math.floor((element.clientHeight - 10) / SLOT_HEIGHT), 1);
			// Columns as even as they can be: 18 in 10 rows is two columns of 9.
			setRowCount(Math.ceil(slotCount / Math.ceil(slotCount / fits)));
		});
		observer.observe(element);

		return () => observer.disconnect();
	}, [slotCount, dividerCount]);

	return (
		<nav
			ref={rail}
			className={styles.rail}
			aria-label="Tools"
			data-part=""
			data-tight={isTight || undefined}
			data-columns={isNarrow || isShort || undefined}
			style={{ "--rail-rows": rowCount } as CSSProperties}
		>
			{children}
		</nav>
	);
};
