import { type ReactNode, useId } from "react";

import { DraftInput } from "./DraftInput";
import { Field } from "./Field";

import styles from "./Fields.module.css";

interface ITextFieldProps {
	label: string;
	value: string;
	/** Called on Enter or when the box loses focus, not per keystroke. */
	onChange: (value: string) => void;
	/** Turns what was typed into the value, or null when it can't be one (the box goes back). */
	parse?: (text: string) => string | null;
	/** Called at every keystroke, for what's cheap to show as it's typed (Enter still commits). */
	onType?: (text: string) => void;
	placeholder?: string;
	/** Takes the keyboard as soon as it shows, with its text selected. */
	startsFocused?: boolean;
	disabled?: boolean;
	action?: ReactNode;
	hint?: ReactNode;
}

/** A line of text, e.g. a name. */
export const TextField = ({
	label,
	value,
	onChange,
	parse,
	onType,
	placeholder,
	startsFocused,
	disabled,
	action,
	hint,
}: ITextFieldProps) => {
	const id = useId();
	return (
		<Field label={label} htmlFor={id} action={action} hint={hint} disabled={disabled}>
			<div className={styles.well} data-disabled={disabled || undefined}>
				<DraftInput
					id={id}
					value={value}
					onCommit={onChange}
					parse={parse}
					onType={onType}
					placeholder={placeholder}
					startsFocused={startsFocused}
					disabled={disabled}
				/>
			</div>
		</Field>
	);
};
