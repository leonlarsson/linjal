import { useRef, useState } from "react";

import { useDescription } from "./description";

import styles from "./Fields.module.css";

interface IDraftInputProps {
	value: string;
	/** Called with the new value on Enter or when the box loses focus, if it changed. */
	onCommit: (value: string) => void;
	/**
	 * Turns what was typed into the value to commit, or null when it can't be one (the box then
	 * goes back to the current value). Without it, the text is taken as typed.
	 */
	parse?: (text: string) => string | null;
	id?: string;
	/** The accessible name, when no `<label>` points at the box. */
	ariaLabel?: string;
	placeholder?: string;
	disabled?: boolean;
	/** Shown in the monospaced font, and selected whole on focus: a code such as a hex colour. */
	isCode?: boolean;
	maxLength?: number;
	/** Takes the keyboard as soon as it shows, with its text selected. */
	startsFocused?: boolean;
	/** Called when the box is left, whether or not anything changed. */
	onDone?: () => void;
	/** Called with the text at every keystroke, for what's cheap to show as it's typed. */
	onType?: (text: string) => void;
}

/**
 * A text box that keeps what's typed to itself until Enter or leaving it, so a document isn't
 * rewritten (and an undo step made) per keystroke. It follows `value` when that changes from
 * outside. Sits inside a well (`styles.well`), which draws the box.
 */
export const DraftInput = ({
	value,
	onCommit,
	parse,
	id,
	ariaLabel,
	placeholder,
	disabled,
	isCode,
	maxLength,
	startsFocused,
	onDone,
	onType,
}: IDraftInputProps) => {
	const input = useRef<HTMLInputElement>(null);
	const description = useDescription();
	// The text being typed, with the value it started from: a new value from outside replaces it.
	const [draft, setDraft] = useState({ text: value, from: value });
	let text = draft.text;

	if (draft.from !== value) {
		text = value;
		setDraft({ text: value, from: value });
	}

	const commit = () => {
		const parsed = parse ? parse(text) : text;
		// Shown as it will be stored (or put back), whether or not the owner takes the change.
		setDraft({ text: parsed ?? value, from: value });

		if (parsed !== null && parsed !== value) {
			onCommit(parsed);
		}
	};

	return (
		<form
			className={styles.draftForm}
			onSubmit={(event) => {
				// Enter: leaving the box commits (below), and gives single-key shortcuts back to the editor.
				event.preventDefault();
				event.stopPropagation();
				input.current?.blur();
			}}
		>
			<input
				ref={input}
				id={id}
				className={styles.wellInput}
				data-code={isCode ? "" : undefined}
				type="text"
				value={text}
				placeholder={placeholder}
				disabled={disabled}
				maxLength={maxLength}
				aria-label={ariaLabel}
				aria-description={description}
				autoComplete="off"
				spellCheck={false}
				onChange={(event) => {
					setDraft({ text: event.target.value, from: value });
					onType?.(event.target.value);
				}}
				// biome-ignore lint/a11y/noAutofocus: a rename box is opened by the person who then types in it
				autoFocus={startsFocused}
				onFocus={(event) => {
					if (isCode || startsFocused) {
						event.currentTarget.select();
					}
				}}
				onBlur={() => {
					commit();
					onDone?.();
				}}
			/>
		</form>
	);
};
