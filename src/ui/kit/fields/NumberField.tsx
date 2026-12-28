import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import { type ReactNode, useId } from "react";

import { useFieldFilter } from "../PanelFilter";

import { FieldLabel } from "./FieldLabel";
import { FieldLayout } from "./FieldLayout";
import { NUMBER_FORMAT, NUMBER_LOCALE, NumberBox, ScrubCursor } from "./NumberBox";

import styles from "./Fields.module.css";

interface INumberFieldProps {
	label: string;
	value: number;
	onChange: (value: number) => void;
	min?: number;
	max?: number;
	/** How much an arrow key or a pixel of dragging the label changes it. */
	step?: number;
	/** A unit shown inside the box: "px", "°", "%". */
	suffix?: string;
	action?: ReactNode;
	disabled?: boolean;
	hint?: ReactNode;
	/** Ready to type in as it appears: the one field of a dialog opened to type it. */
	startsFocused?: boolean;
	/**
	 * For an owner that makes another number of what's typed (the nearest of those it takes):
	 * Enter leaves the box, which then shows that number.
	 */
	settles?: boolean;
}

/**
 * A number. Type it, nudge it with the arrow keys (Shift for bigger steps), or drag the label
 * left and right to scrub it.
 */
export const NumberField = ({
	label,
	value,
	onChange,
	min,
	max,
	step = 1,
	suffix,
	action,
	disabled,
	hint,
	startsFocused,
	settles,
}: INumberFieldProps) => {
	const id = useId();
	const filter = useFieldFilter(label);

	return (
		<BaseNumberField.Root
			id={id}
			className={styles.field}
			{...filter}
			value={value}
			min={min}
			max={max}
			step={step}
			format={NUMBER_FORMAT}
			locale={NUMBER_LOCALE}
			disabled={disabled}
			onValueChange={(next) => {
				if (next !== null) {
					onChange(next);
				}
			}}
		>
			<FieldLayout
				action={action}
				hint={hint}
				disabled={disabled}
				labelCell={
					<BaseNumberField.ScrubArea className={styles.labelCell} data-scrubs="">
						<FieldLabel label={label} htmlFor={id} />

						<ScrubCursor />
					</BaseNumberField.ScrubArea>
				}
			>
				<NumberBox
					suffix={suffix}
					drag={{ value, onChange, step, min, max }}
					startsFocused={startsFocused}
					settles={settles}
				/>
			</FieldLayout>
		</BaseNumberField.Root>
	);
};
