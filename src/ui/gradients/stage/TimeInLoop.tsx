import { LEAST_SECONDS } from "#/editor/gradients/loop";
import { round } from "#/lib/math";

import { Button, NumberField, Popover } from "../../kit";

import styles from "./TimeInLoop.module.css";

interface ITimeInLoopProps {
	seconds: number;
	most: number;
	/** Whose time it is. */
	label: string;
	onChange: (seconds: number) => void;
}

/** How long one of a loop is there, under its picture. */
export const TimeInLoop = ({ seconds, most, label, onChange }: ITimeInLoopProps) => {
	const shown = round(seconds, 1);

	return (
		<Popover
			label={label}
			align="center"
			trigger={
				<Button variant="ghost" hint={label} aria-label={`${label}, ${shown} s`}>
					{shown} s
				</Button>
			}
		>
			<div className={styles.field}>
				<NumberField
					label="Time"
					value={shown}
					min={LEAST_SECONDS}
					max={most}
					step={1}
					suffix="s"
					settles
					onChange={onChange}
				/>
			</div>
		</Popover>
	);
};
