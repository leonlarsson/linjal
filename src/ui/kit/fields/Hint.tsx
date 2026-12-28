import type { ReactNode } from "react";

import { Icon } from "../Icon";

import styles from "./Fields.module.css";

interface IHintProps {
	children: ReactNode;
	/** "warning": something to know before acting, in amber with a warning icon so it isn't missed. */
	tone?: "muted" | "warning";
	/** Buttons that settle what it says, under it. */
	actions?: ReactNode;
}

/** A small line of helper text under a field or at the end of a section. */
export const Hint = ({ children, tone = "muted", actions }: IHintProps) => {
	const text = (
		<p className={styles.hint} data-tone={tone}>
			{tone === "warning" && <Icon name="warning" size={12} />}

			<span>{children}</span>
		</p>
	);

	if (!actions) {
		return text;
	}

	return (
		<div className={styles.hintWithActions}>
			{text}

			<div className={styles.hintActions} data-tone={tone}>
				{actions}
			</div>
		</div>
	);
};
