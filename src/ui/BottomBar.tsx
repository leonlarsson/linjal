import type { ReactNode } from "react";

import styles from "./BottomBar.module.css";

interface IBottomBarProps {
	/** At the left: what's said and set about what's above (the picture's size, play and time). */
	start?: ReactNode;
	/**
	 * Between them, taking the room there is: a play bar beside other controls. Where the bar is
	 * too narrow for all three, it's on a row of its own above them.
	 */
	middle?: ReactNode;
	/** At the right: the zoom, a switch. */
	end?: ReactNode;
	/** Only for where it goes (pinned to a column's foot), never how it looks. */
	className?: string;
}

/**
 * The bar along the bottom of a picture or a column: the line under the patterns page's
 * picture, under a link preview's artwork and at the foot of the pattern settings are all
 * this, so they're drawn alike and line up where they meet. As tall as the top bar's row.
 */
export const BottomBar = ({ start, middle, end, className }: IBottomBarProps) => (
	<footer className={className ? `${styles.bar} ${className}` : styles.bar}>
		<div className={styles.row}>
			<div className={styles.start}>{start}</div>

			{middle && <div className={styles.middle}>{middle}</div>}

			<div className={styles.end}>{end}</div>
		</div>
	</footer>
);
