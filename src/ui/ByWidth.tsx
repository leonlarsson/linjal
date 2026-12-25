import type { ReactNode } from "react";

import styles from "./ByWidth.module.css";

/**
 * One thing in a window with room for it and another on a phone, for a page the server draws: it
 * doesn't know how wide the window is, so it sends both and the styles show one, where
 * `useMediaQuery()` would swap them once the page's scripts have run.
 */
export const ByWidth = ({ wide, phone }: { wide: ReactNode; phone: ReactNode }) => (
	<>
		<span className={styles.wide}>{wide}</span>

		<span className={styles.phone}>{phone}</span>
	</>
);
