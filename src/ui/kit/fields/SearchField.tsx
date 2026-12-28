import { useHotkey } from "@tanstack/react-hotkeys";
import { type RefObject, useRef } from "react";

import { Icon } from "../Icon";

import styles from "./Fields.module.css";

interface ISearchFieldProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
	/** A few words at the right end while there's text, e.g. "12 of 401". */
	note?: string;
	inputRef?: RefObject<HTMLInputElement | null>;
	isBoxed?: boolean;
	/** As high as the buttons it's beside in a bar, `lg` as they are. */
	size?: "md" | "lg";
}

/** A box that filters a list or a panel as you type. Escape, or its cross, empties it. */
export const SearchField = ({
	label,
	value,
	onChange,
	placeholder,
	note,
	inputRef,
	isBoxed,
	size = "md",
}: ISearchFieldProps) => {
	const own = useRef<HTMLInputElement>(null);
	const input = inputRef ?? own;
	useHotkey(
		"Escape",
		() => {
			if (value) {
				onChange("");
			} else {
				input.current?.blur();
			}
		},
		{ target: input, ignoreInputs: false },
	);

	return (
		<div className={styles.well} data-search="" data-boxed={isBoxed || undefined} data-size={size}>
			<span className={styles.searchIcon}>
				<Icon name="search" size={12} />
			</span>

			<input
				ref={input}
				className={styles.wellInput}
				type="text"
				aria-label={label}
				placeholder={placeholder}
				value={value}
				spellCheck={false}
				autoComplete="off"
				onChange={(event) => onChange(event.target.value)}
			/>

			{value && note && <span className={styles.searchNote}>{note}</span>}

			{value && (
				<button
					type="button"
					className={styles.searchClear}
					aria-label="Clear search"
					onClick={() => {
						onChange("");
						input.current?.focus();
					}}
				>
					<Icon name="close" size={12} />
				</button>
			)}
		</div>
	);
};
