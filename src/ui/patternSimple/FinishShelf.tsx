import type { ComponentProps } from "react";

import { isRepeating } from "#/doc/patterns/shared/repeats/whyNoRepeat";

import { Hint } from "../kit";
import { FinishLooks, NO_FINISH_ON_TILES } from "../patterns/settings/PatternFinishes";

import { SHELF_ID } from "./shelves";

import styles from "./Shelves.module.css";

/** The finished looks, each a small picture of the pattern in hand with it. */
export const FinishShelf = (props: ComponentProps<typeof FinishLooks>) => (
	<div id={SHELF_ID} className={styles.shelf}>
		<div className={`${styles.list} ${styles.looks}`}>
			{isRepeating(props.settings) ? (
				<Hint>{NO_FINISH_ON_TILES}</Hint>
			) : (
				<FinishLooks {...props} clearsAtOnce />
			)}
		</div>
	</div>
);
