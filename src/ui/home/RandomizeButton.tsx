import { Icon, Tooltip } from "../kit";

import styles from "./Halves.module.css";

interface IRandomizeButtonProps {
	/** Its accessible name, where there's more than one on the page. */
	label: string;
	/** Has what comes next at hand, from when the button is pointed at. */
	onPrepare: () => void;
	onClick: () => void;
}

/** Shows something else in the pictures over it. */
export const RandomizeButton = ({ label, onPrepare, onClick }: IRandomizeButtonProps) => (
	<Tooltip label="Randomize">
		<button
			type="button"
			className={styles.randomize}
			aria-label={label}
			onPointerEnter={onPrepare}
			onFocus={onPrepare}
			onClick={onClick}
		>
			<Icon name="dice" size={22} />
		</button>
	</Tooltip>
);
