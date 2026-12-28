import { type ReactNode } from "react";

import { Field } from "../kit";

import styles from "./Inspector.module.css";

/**
 * A row of buttons, starting where the controls do so they line up with the fields above. A
 * button never cuts its words short: one that doesn't fit beside the others takes the next line.
 */
export const Actions = ({ children }: { children: ReactNode }) => (
	<Field label="">
		<div className={styles.actions}>{children}</div>
	</Field>
);
