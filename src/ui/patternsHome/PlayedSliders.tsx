import { type IAxes, type IAxis, saidOf, valueOn } from "./playedAxes";

import styles from "./PlayedSliders.module.css";

interface IPlayedSliderProps {
	axis: IAxis;
	share: number;
	label: string;
	onMove: (share: number) => void;
}

const PlayedSlider = ({ axis, share, label, onMove }: IPlayedSliderProps) => (
	<label className={styles.slider}>
		<span>{label}</span>

		<input
			type="range"
			min={0}
			max={1}
			step={0.01}
			value={Math.round(share * 100) / 100}
			aria-valuetext={saidOf(axis, valueOn(axis, share))}
			onChange={(event) => onMove(Number(event.currentTarget.value))}
		/>
	</label>
);

interface IPlayedSlidersProps {
	axes: IAxes;
	place: { x: number; y: number };
	onMove: (place: { x: number; y: number }) => void;
	onDone: () => void;
}

/**
 * What a hand over the print does (`usePlayed.ts`), for the keyboard: seen only while it's in use.
 * What the keys have made is kept as they move on.
 */
export const PlayedSliders = ({
	axes: { across, down },
	place,
	onMove,
	onDone,
}: IPlayedSlidersProps) => (
	<div
		className={styles.sliders}
		onBlur={({ currentTarget, relatedTarget }) => {
			if (!currentTarget.contains(relatedTarget)) {
				onDone();
			}
		}}
	>
		<PlayedSlider
			axis={across}
			share={place.x}
			label={across.kind === "place" ? `${across.name}, across` : across.name}
			onMove={(x) => onMove({ x, y: place.y })}
		/>

		<PlayedSlider
			axis={down}
			share={place.y}
			label={down.kind === "place" ? `${down.name}, down` : down.name}
			onMove={(y) => onMove({ x: place.x, y })}
		/>
	</div>
);
