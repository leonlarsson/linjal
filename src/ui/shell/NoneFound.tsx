import { Button, Hint } from "../kit";

import styles from "./NoneFound.module.css";

interface INoneFoundProps {
	/** What was looked through. */
	things: "kinds" | "examples" | "gradients";
	onShowAll: () => void;
}

/** In place of a list where a search finds nothing, with the way back to all of it. */
export const NoneFound = ({ things, onShowAll }: INoneFoundProps) => (
	<div className={styles.none}>
		<Hint>{`No ${things} match.`}</Hint>

		<Button onClick={onShowAll}>{`Show all ${things}`}</Button>
	</div>
);
