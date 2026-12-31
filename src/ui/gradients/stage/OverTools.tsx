import type { ReactNode } from "react";

import styles from "./OverTools.module.css";

interface IOverToolsProps {
	/** What it's for, for one who can't see it. */
	label: string;
	children: ReactNode;
}

/** A bar over the tools, as wide as the picture has room for. */
export const OverTools = ({ label, children }: IOverToolsProps) => (
	<section className={styles.bar} aria-label={label}>
		{children}
	</section>
);
