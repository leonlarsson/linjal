import { formatForDisplay } from "@tanstack/react-hotkeys";

import type { TGradient } from "#/doc/gradients/gradientSchema";

import { IconButton, LabeledSwitch, Segmented } from "../../kit";
import { StrengthField } from "../song/FollowFields";
import { RoomButton } from "../song/RoomButton";
import { RoomHeard } from "../song/RoomHeard";
import type { TRoomInHand } from "../song/useRoom";

import { type IRoamChoices, STAYS } from "./roamChoices";

import styles from "./Roam.module.css";

interface IRoamBarProps {
	isAwake: boolean;
	/** Something on it was pressed, or had a key. */
	onPressed: () => void;
	onKey: () => void;
	isPlaying: boolean;
	isSaved: boolean;
	/** The one that's there, whose colors the sound is shown in. */
	shown: TGradient;
	room: TRoomInHand;
	choices: IRoamChoices;
	onChoices: (choices: IRoamChoices) => void;
	onPlay: () => void;
	onNext: () => void;
	onSave: () => void;
	onOpen: () => void;
	onClose: () => void;
}

/** What there is to press while a gradient roams, gone while no hand is about. */
export const RoamBar = ({
	isAwake,
	onPressed,
	onKey,
	isPlaying,
	isSaved,
	shown,
	room,
	choices,
	onChoices,
	onPlay,
	onNext,
	onSave,
	onOpen,
	onClose,
}: IRoamBarProps) => (
	<div
		className={styles.bar}
		role="toolbar"
		aria-label="Roam"
		data-awake={isAwake || undefined}
		onPointerUp={onPressed}
		onKeyDown={onKey}
	>
		{room.isInHand && (
			<div className={styles.heard}>
				<RoomHeard room={room} gradient={shown}>
					<StrengthField followed={room.followed} onFollow={room.onFollow} />
				</RoomHeard>
			</div>
		)}

		<div className={styles.row}>
			<span className={styles.group}>
				<IconButton
					icon={isPlaying ? "pause" : "play"}
					label={isPlaying ? "Pause" : "Play"}
					shortcut={formatForDisplay("Space")}
					onClick={onPlay}
				/>

				<IconButton
					icon="skipForward"
					label="Next"
					shortcut={formatForDisplay("ArrowRight")}
					onClick={onNext}
				/>

				<RoomButton room={room} />
			</span>

			<span className={styles.choices}>
				<Segmented
					size="bar"
					label="Each stays"
					value={String(choices.seconds)}
					options={STAYS.map(({ id, label }) => ({ value: id as string, label }))}
					onChange={(id) => onChoices({ ...choices, seconds: Number(id) })}
				/>

				<LabeledSwitch
					label="Similar colors"
					checked={choices.staysNear}
					onChange={(staysNear) => onChoices({ ...choices, staysNear })}
				/>
			</span>

			<span className={styles.group}>
				<IconButton
					icon="save"
					label={isSaved ? "Saved" : "Save this one"}
					shortcut={formatForDisplay("Mod+S")}
					isDone={isSaved}
					onClick={onSave}
				/>

				<IconButton
					icon="sliders"
					label="Open in editor"
					shortcut={formatForDisplay("Enter")}
					onClick={onOpen}
				/>

				<IconButton
					icon="close"
					label="Close"
					shortcut={formatForDisplay("Escape")}
					onClick={onClose}
				/>
			</span>
		</div>
	</div>
);
