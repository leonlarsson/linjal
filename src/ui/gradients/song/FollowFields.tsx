import { BEAT_SOURCES } from "#/doc/gradients/gradientSound";

import { SelectField, SliderField } from "../../kit";

import type { TSoundInHand } from "./useSound";

import styles from "./SongBar.module.css";

const SOURCES = BEAT_SOURCES.map(({ id, label }) => ({ value: id, label }));

type TFollowFieldsProps = Pick<TSoundInHand, "followed" | "onFollow">;

/** How a sound is followed: how strongly, and which of its beats send out waves. */
export const FollowFields = ({ followed, onFollow }: TFollowFieldsProps) => (
	<div className={styles.follow}>
		<SliderField
			label="Strength"
			value={Math.round(followed.strength * 100)}
			min={0}
			max={100}
			step={1}
			onChange={(value) => onFollow({ ...followed, strength: value / 100 })}
		/>

		<SelectField
			label="Beats"
			value={followed.beats}
			options={SOURCES}
			hint="Which sounds send waves through it"
			onChange={(beats) => onFollow({ ...followed, beats })}
		/>
	</div>
);
