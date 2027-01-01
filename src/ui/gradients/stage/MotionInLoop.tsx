import { SPEEDS } from "#/doc/animation/speed";
import { LEAST_SECONDS } from "#/editor/gradients/loop";
import { round } from "#/lib/math";

import { Button, NumberField, Popover, SelectField } from "../../kit";

import styles from "./MotionInLoop.module.css";

interface IMotionInLoopProps {
	seconds: number;
	most: number;
	speed: number;
	/** Which one of the loop it is. */
	name: string;
	onSeconds: (seconds: number) => void;
	onSpeed: (speed: number) => void;
}

/** How long one of a loop is there and how fast it moves, under its picture. */
export const MotionInLoop = ({
	seconds,
	most,
	speed,
	name,
	onSeconds,
	onSpeed,
}: IMotionInLoopProps) => {
	const shown = round(seconds, 1);

	return (
		<Popover
			label={`Time and speed of ${name}`}
			align="center"
			trigger={
				<Button
					variant="ghost"
					block
					hint="Time and speed"
					aria-label={`Time and speed of ${name}, ${shown} s, ${speed}×`}
				>
					{shown} s · {speed}×
				</Button>
			}
		>
			<div className={styles.fields}>
				<NumberField
					label="Time"
					value={shown}
					min={LEAST_SECONDS}
					max={most}
					suffix="s"
					settles
					onChange={onSeconds}
				/>

				<SelectField
					label="Speed"
					value={`${speed}`}
					options={SPEEDS.map((one) => ({ value: `${one}`, label: `${one}×` }))}
					onChange={(picked) => onSpeed(Number(picked))}
				/>
			</div>
		</Popover>
	);
};
