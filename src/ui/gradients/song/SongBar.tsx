import type { TGradient } from "#/doc/gradients/gradientSchema";

import { IconButton, SliderField } from "../../kit";
import { OverTools } from "../stage/OverTools";

import { SongLine } from "./SongLine";
import type { TSongInHand } from "./useSong";

import styles from "./SongBar.module.css";

interface ISongBarProps {
	song: TSongInHand;
	gradient: TGradient;
	isPlaying: boolean;
	onGoTo: () => void;
}

/** The song a gradient moves to: where it is, and how strongly it's followed. */
export const SongBar = ({ song, gradient, isPlaying, onGoTo }: ISongBarProps) => {
	const { inHand, strength, setStrength, remove } = song;

	return (
		inHand && (
			<OverTools label={inHand.song.name}>
				<SongLine
					sound={inHand.song.sound}
					player={inHand.player}
					gradient={gradient}
					isPlaying={isPlaying}
					onGoTo={onGoTo}
				/>

				<div className={styles.strength}>
					<SliderField
						label="Strength"
						value={Math.round(strength * 100)}
						min={0}
						max={100}
						step={1}
						onChange={(value) => setStrength(value / 100)}
					/>
				</div>

				<IconButton icon="close" label={`Remove ${inHand.song.name}`} onClick={remove} />
			</OverTools>
		)
	);
};
