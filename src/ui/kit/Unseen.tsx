import type { ReactNode } from "react";

import styles from "./Unseen.module.css";

interface IUnseenProps {
	/** A heading for what's plain to see where it is: the panels' names. */
	as?: "span" | "h2" | "h3";
	children: ReactNode;
}

/** Words for whoever has the page read out, or goes through it by its headings: not on screen. */
export const Unseen = ({ as: Tag = "span", children }: IUnseenProps) => (
	<Tag className={styles.unseen}>{children}</Tag>
);
