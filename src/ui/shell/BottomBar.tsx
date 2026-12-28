import type { ReactNode } from "react";

import styles from "./BottomBar.module.css";

interface IBottomBarProps {
	start?: ReactNode;
	middle?: ReactNode;
	end?: ReactNode;
	/** Only for where it goes (pinned to a column's foot), never how it looks. */
	className?: string;
}

/**
 * The bar along the bottom of a picture or a column.
 * As tall as the top bar's row.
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
