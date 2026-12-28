import type { ComponentProps } from "react";

import { MotionPresets } from "../MotionPresets";

import { SHELF_ID } from "./shelves";

import styles from "./Shelves.module.css";

/** What can move the pattern in hand: switches, so several can at once. */
export const MotionShelf = (props: ComponentProps<typeof MotionPresets>) => (
	<div id={SHELF_ID} className={styles.shelf}>
		<div className={styles.motions}>
			<MotionPresets {...props} listsMovingFirst />
		</div>
	</div>
);
