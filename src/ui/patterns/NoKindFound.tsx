import { Button, Hint } from "../kit";

import styles from "./NoKindFound.module.css";

/** In place of the kinds where a search finds none, with the way back to all of them. */
export const NoKindFound = ({ onShowAll }: { onShowAll: () => void }) => (
	<div className={styles.none}>
		<Hint>No kinds match.</Hint>

		<Button onClick={onShowAll}>Show all kinds</Button>
	</div>
);
