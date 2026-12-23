import { useHotkeys } from "@tanstack/react-hotkeys";

import { IconButton, PlainSlider } from "./kit";

import styles from "./PlayBar.module.css";

interface IPlayBarProps {
	isPlaying: boolean;
	onPlayingChange: (isPlaying: boolean) => void;
	time: number;
	duration: number;
	/** A scrub: playing stops, and the playhead goes there. */
	onScrub: (time: number) => void;
	/** The frames a second the playhead rests on: an arrow key moves it one, with Shift ten. */
	frameRate?: number;
	/** Whether Space plays and pauses. */
	hasShortcut?: boolean;
	/** The times of its keyframes, marked along the scrub bar. */
	keyTimes?: number[];
}

/**
 * Play, a scrub bar and the time, for something that moves: under a link preview's artwork
 * and under the patterns page's picture alike, at the left of their `BottomBar`.
 */
export const PlayBar = ({
	isPlaying,
	onPlayingChange,
	time,
	duration,
	onScrub,
	frameRate = 30,
	hasShortcut = true,
	keyTimes,
}: IPlayBarProps) => {
	useHotkeys([
		{
			hotkey: "Space",
			callback: () => onPlayingChange(!isPlaying),
			options: { enabled: hasShortcut, meta: { name: "Play or pause" } },
		},
	]);
	return (
		<>
			<IconButton
				icon={isPlaying ? "pause" : "play"}
				label={isPlaying ? "Pause" : "Play"}
				shortcut={hasShortcut ? "Space" : undefined}
				onClick={() => onPlayingChange(!isPlaying)}
			/>

			<span className={styles.scrub}>
				<PlainSlider
					label="Time"
					value={time}
					min={0}
					max={duration}
					// The playhead rests on whole frames, so a smaller step would leave it where it is.
					step={1 / frameRate}
					marks={keyTimes}
					onChange={(next) => {
						onPlayingChange(false);
						onScrub(next);
					}}
				/>
			</span>

			<span className={styles.time}>{`${time.toFixed(1)} / ${duration.toFixed(1)} s`}</span>
		</>
	);
};
