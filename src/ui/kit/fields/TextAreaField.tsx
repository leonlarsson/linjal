import { useId } from "react";

import styles from "./Fields.module.css";

interface ITextAreaFieldProps {
	label: string;
	value: string;
	/** Called with every keystroke: for text that's still being written, not a document's own. */
	onChange: (value: string) => void;
	placeholder?: string;
	rowCount?: number;
	/** Takes the keyboard as soon as it shows. */
	startsFocused?: boolean;
	/** The text is code: set in a fixed-width face. */
	isCode?: boolean;
}

/** A few lines of text under their label. Enter starts a new line. */
export const TextAreaField = ({
	label,
	value,
	onChange,
	placeholder,
	rowCount = 3,
	startsFocused,
	isCode,
}: ITextAreaFieldProps) => {
	const id = useId();

	return (
		<div className={styles.textAreaField}>
			<label className={styles.textAreaLabel} htmlFor={id}>
				{label}
			</label>

			<textarea
				id={id}
				className={styles.textArea}
				data-code={isCode || undefined}
				value={value}
				rows={rowCount}
				placeholder={placeholder}
				spellCheck={false}
				// biome-ignore lint/a11y/noAutofocus: a dialog that asks for text starts in its text box
				autoFocus={startsFocused}
				onChange={(event) => onChange(event.target.value)}
			/>
		</div>
	);
};
