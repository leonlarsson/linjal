import { formatForDisplay } from "@tanstack/react-hotkeys";

import { IconButton } from "../../kit";
import { SpeedMenu } from "../../timeline/SpeedMenu";

import styles from "./FullScreenBar.module.css";

interface IFullScreenBarProps {
	isAwake: boolean;
	isPlaying: boolean;
	onPlay: () => void;
	speed: number;
	speedLabel: string;
	onSpeed: (speed: number) => void;
	onLeave: () => void;
}

/** What's over a gradient that has the whole screen, gone while no hand is about. */
export const FullScreenBar = ({
	isAwake,
	isPlaying,
	onPlay,
	speed,
	speedLabel,
	onSpeed,
	onLeave,
}: IFullScreenBarProps) => (
	<div className={styles.bar} data-awake={isAwake || undefined}>
		<IconButton
			icon={isPlaying ? "pause" : "play"}
			label={isPlaying ? "Pause" : "Play"}
			shortcut={formatForDisplay("Space")}
			onClick={onPlay}
		/>

		<SpeedMenu speed={speed} label={speedLabel} onChange={onSpeed} side="bottom" />

		<IconButton
			icon="close"
			label="Leave full screen"
			shortcut={formatForDisplay("Escape")}
			onClick={onLeave}
		/>
	</div>
);
