import { IconButton } from "../kit";

import styles from "./PreviewPause.module.css";

interface IPreviewPauseProps {
	isPaused: boolean;
	onChange: (isPaused: boolean) => void;
}

/** Stops and starts a preview that plays, from its corner. */
export const PreviewPause = ({ isPaused, onChange }: IPreviewPauseProps) => (
	<div className={styles.pause} data-paused={isPaused || undefined}>
		<IconButton
			icon={isPaused ? "play" : "pause"}
			label={isPaused ? "Play" : "Pause"}
			onClick={() => onChange(!isPaused)}
		/>
	</div>
);
