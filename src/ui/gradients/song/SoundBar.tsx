import type { TGradient } from "#/doc/gradients/gradientSchema";

import { SongBar } from "./SongBar";
import type { TSoundInHand } from "./useSound";

import styles from "./SongBar.module.css";

interface ISoundBarProps {
	sound: TSoundInHand;
	gradient: TGradient;
	isPlaying: boolean;
	onGoTo: () => void;
}

/** What the gradient moves to, over a gradient that has the whole screen, gone while no hand is about. */
export const SoundInFull = ({ isAwake, ...bar }: ISoundBarProps & { isAwake: boolean }) => (
	<div className={styles.full} data-awake={isAwake || undefined}>
		<SongBar {...bar} />
	</div>
);
