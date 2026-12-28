import type { ReactNode } from "react";

import styles from "./ByWidth.module.css";

/** One thing in a window with room for it and another on a phone, for a page the server draws. */
export const ByWidth = ({ wide, phone }: { wide: ReactNode; phone: ReactNode }) => (
	<>
		<span className={styles.wide}>{wide}</span>

		<span className={styles.phone}>{phone}</span>
	</>
);
