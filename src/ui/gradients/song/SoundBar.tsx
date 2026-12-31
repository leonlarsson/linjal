import type { TGradient } from "#/doc/gradients/gradientSchema";

import { RoomBar } from "./RoomBar";
import { SongBar } from "./SongBar";
import type { TSoundInHand } from "./useSound";

import styles from "./SongBar.module.css";

interface ISoundBarProps {
	sound: TSoundInHand;
	gradient: TGradient;
	isPlaying: boolean;
	onGoTo: () => void;
}

/** What the gradient moves to, if it moves to a sound: the room, or the song in hand. */
export const SoundBar = ({ sound, gradient, isPlaying, onGoTo }: ISoundBarProps) =>
	sound.room.isInHand ? (
		<RoomBar room={sound.room} gradient={gradient} />
	) : (
		<SongBar sound={sound} gradient={gradient} isPlaying={isPlaying} onGoTo={onGoTo} />
	);

/** The same over a gradient that has the whole screen, gone while no hand is about. */
export const SoundInFull = ({ isAwake, ...bar }: ISoundBarProps & { isAwake: boolean }) => (
	<div className={styles.full} data-awake={isAwake || undefined}>
		<SoundBar {...bar} />
	</div>
);
