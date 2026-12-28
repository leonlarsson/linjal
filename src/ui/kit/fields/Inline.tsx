import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import type { CSSProperties } from "react";

import { Tooltip } from "../Tooltip";

import { DraftInput } from "./DraftInput";
import { NUMBER_FORMAT, NUMBER_LOCALE, NumberBox, ScrubCursor } from "./NumberBox";

import styles from "./Fields.module.css";

interface IInlineNumberProps {
	/** Shown inside the box before the number; drag it to scrub. Also the accessible name. */
	label: string;
	value: number;
	onChange: (value: number) => void;
	min?: number;
	max?: number;
	step?: number;
	suffix?: string;
	disabled?: boolean;
	/** The box's width, in px, or "fill" to take the room it's given. */
	width?: number | "fill";
	/** What it does, in a sentence: a tooltip on its name. */
	about?: string;
}

/** A number in a bar: one compact box with its name inside, where a full field row doesn't fit. */
export const InlineNumber = ({
	label,
	value,
	onChange,
	min,
	max,
	step = 1,
	suffix,
	disabled,
	width = 96,
	about,
}: IInlineNumberProps) => {
	const name = (
		<BaseNumberField.ScrubArea className={styles.inlineLabel}>
			<span aria-hidden="true">{label}</span>

			<ScrubCursor />
		</BaseNumberField.ScrubArea>
	);

	return (
		<BaseNumberField.Root
			className={styles.inline}
			style={{ "--inline-width": width === "fill" ? "100%" : `${width}px` } as CSSProperties}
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
			<NumberBox
				drag={{ value, onChange, step, min, max }}
				ariaLabel={label}
				suffix={suffix}
				prefix={
					about ? (
						<Tooltip label={label} about={about}>
							{name}
						</Tooltip>
					) : (
						name
					)
				}
			/>
		</BaseNumberField.Root>
	);
};

interface IInlineTextProps {
	/** The accessible name. */
	label: string;
	value: string;
	/** Called on Enter or on leaving the box, if the text changed. */
	onChange: (value: string) => void;
	/** Called at every key, for what follows the text as it's typed. */
	onType?: (value: string) => void;
	/** Called when the box is left, changed or not: a rename in a list ends here. */
	onDone?: () => void;
	/** Takes the keyboard as soon as it shows, with its text selected. */
	startsFocused?: boolean;
}

/** A bare text box for a row in a list, e.g. renaming a layer in place. */
export const InlineText = ({
	label,
	value,
	onChange,
	onType,
	onDone,
	startsFocused,
}: IInlineTextProps) => {
	return (
		<div className={styles.well} data-inline-text="">
			<DraftInput
				ariaLabel={label}
				value={value}
				onCommit={onChange}
				onType={onType}
				onDone={onDone}
				startsFocused={startsFocused}
			/>
		</div>
	);
};
