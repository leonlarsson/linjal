import { BEAT_SOURCES, type IFollowed } from "#/doc/gradients/gradientSound";

import { SelectField, SliderField } from "../../kit";

import styles from "./SongBar.module.css";

const SOURCES = BEAT_SOURCES.map(({ id, label }) => ({ value: id, label }));

interface IFollowFieldsProps {
	followed: IFollowed;
	onFollow: (followed: IFollowed) => void;
}

/** How strongly a sound is followed. */
export const StrengthField = ({ followed, onFollow }: IFollowFieldsProps) => (
	<SliderField
		label="Strength"
		value={Math.round(followed.strength * 100)}
		min={0}
		max={100}
		step={1}
		onChange={(value) => onFollow({ ...followed, strength: value / 100 })}
	/>
);

/** How a sound is followed: how strongly, and which of its beats send out waves. */
export const FollowFields = ({ followed, onFollow }: IFollowFieldsProps) => (
	<div className={styles.follow}>
		<StrengthField followed={followed} onFollow={onFollow} />

		<SelectField
			label="Beats"
			value={followed.beats}
			options={SOURCES}
			hint="Which sounds send waves through it"
			onChange={(beats) => onFollow({ ...followed, beats })}
		/>
	</div>
);
