import { useHotkeys } from "@tanstack/react-hotkeys";

import { onSlider } from "#/editor/asking/typing";

import { Button, PlainSlider, Tooltip } from "../kit";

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
	const toggle = () => onPlayingChange(!isPlaying);
	// The scrub bar keeps the keyboard after it's dragged, and Space means the same there.
	const fromSlider = onSlider(toggle);
	const about = { enabled: hasShortcut, meta: { name: "Play or pause" } };
	useHotkeys([{ hotkey: "Space", callback: toggle, options: about }]);
	useHotkeys(
		[
			{
				hotkey: "Space",
				callback: fromSlider.callback,
				options: { ...fromSlider.options, enabled: hasShortcut },
			},
		],
		{ conflictBehavior: "allow" },
	);

	return (
		<>
			{/* With its word, since what moves mostly waits for it. */}
			<span className={styles.toggle}>
				<Tooltip label={isPlaying ? "Pause" : "Play"} shortcut={hasShortcut ? "Space" : undefined}>
					<Button block size="sm" icon={isPlaying ? "pause" : "play"} onClick={toggle}>
						{isPlaying ? "Pause" : "Play"}
					</Button>
				</Tooltip>
			</span>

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
