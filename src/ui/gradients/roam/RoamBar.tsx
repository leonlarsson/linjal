import { formatForDisplay } from "@tanstack/react-hotkeys";

import { IconButton, LabeledSwitch, Segmented } from "../../kit";

import { type IRoamChoices, STAYS } from "./roamChoices";

import styles from "./Roam.module.css";

interface IRoamBarProps {
	isAwake: boolean;
	/** Something on it was pressed. */
	onPressed: () => void;
	isPlaying: boolean;
	isSaved: boolean;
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
	isPlaying,
	isSaved,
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
	>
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
);
