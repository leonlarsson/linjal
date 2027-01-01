import { useHotkeys } from "@tanstack/react-hotkeys";

import { onSlider } from "#/editor/asking/typing";

import { Button, PlainSlider, Tooltip } from "../kit";

import { SpeedMenu } from "./SpeedMenu";

import styles from "./PlayBar.module.css";

interface IPlayBarProps {
	isPlaying: boolean;
	onPlayingChange: (isPlaying: boolean) => void;
	time: number;
	duration: number;
	onScrub: (time: number) => void;
	speed?: number;
	/** Sets how fast it plays, where that can be changed. */
	onSpeed?: (speed: number) => void;
	/** The frames a second the playhead rests on: an arrow key moves it one, with Shift ten. */
	frameRate?: number;
	hasShortcut?: boolean;
	keyTimes?: number[];
}

/** Play, a scrub bar and the time, for something that moves. */
export const PlayBar = ({
	isPlaying,
	onPlayingChange,
	time,
	duration,
	onScrub,
	speed = 1,
	onSpeed,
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

			{onSpeed && <SpeedMenu speed={speed} onChange={onSpeed} />}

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
