import { type ReactNode } from "react";

import styles from "../GuideDialog.module.css";

export const Topic = ({ title, children }: { title: string; children: ReactNode }) => (
	<section className={styles.topic}>
		<h3 className={styles.heading}>{title}</h3>

		<div className={styles.text}>{children}</div>
	</section>
);
