import type { RefObject } from "react";

import type { TPlayback } from "#/render/exports/exportLoops";

import { Button, Hint } from "../kit";

import { PLAYBACKS } from "./exportWords";
import type { TExportChoices } from "./useExportChoices";

import styles from "./ExportDialog.module.css";

interface IPlaybackNoteProps {
	choices: TExportChoices;
	/** Where the fields are. */
	settings: RefObject<HTMLDivElement | null>;
}

/** Says when a loop jumps as it repeats, with the ways out, or why it's set to play once. */
export const PlaybackNote = ({
	choices: {
		format,
		jumps,
		closes,
		duration,
		range,
		playback,
		pickedPlayback,
		setPickedPlayback,
		playsOnce,
		setWantedPart,
	},
	settings,
}: IPlaybackNoteProps) => {
	// The buttons under a warning go with it.
	// So before one does, the keyboard is put on the setting it changes.
	const focusPlayback = (value: TPlayback) =>
		settings.current
			?.querySelectorAll<HTMLElement>("[role=group] [aria-pressed]")
			[PLAYBACKS.findIndex((each) => each.value === value)]?.focus({ preventScroll: true });

	return (
		<div role="status" className={styles.notes}>
			{jumps && (
				<Hint
					tone="warning"
					actions={
						<>
							<Button
								size="sm"
								onClick={() => {
									focusPlayback("backAndForth");
									setPickedPlayback("backAndForth");
								}}
							>
								Play back and forth
							</Button>

							<Button
								size="sm"
								onClick={() => {
									focusPlayback("once");
									setPickedPlayback("once");
								}}
							>
								Play once
							</Button>

							{(range.start > 0 || range.end < duration) && closes && (
								<Button
									size="sm"
									onClick={() => {
										focusPlayback(playback);
										setWantedPart({ start: 0, end: duration, last: "end" });
									}}
								>
									Use whole loop
								</Button>
							)}
						</>
					}
				>
					The end doesn't match the start, so it jumps each time it repeats.
				</Hint>
			)}

			{playsOnce && !pickedPlayback && (
				<Hint>
					{format.id === "spriteSheet"
						? "The animation doesn't end where it starts, so the sheet includes its last frame."
						: "The animation doesn't end where it starts, so it's set to play once."}
				</Hint>
			)}
		</div>
	);
};
