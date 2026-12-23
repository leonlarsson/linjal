import { useHotkey } from "@tanstack/react-hotkeys";
import type { RefObject } from "react";

import { MOST_NAME_LENGTH } from "#/editor/names/word";

import styles from "./NameField.module.css";

interface INameFieldProps {
	ref: RefObject<HTMLInputElement | null>;
	/** What's typed, exactly: the picture goes by the word in it. */
	value: string;
	onChange: (value: string) => void;
	/** The box was left: an empty one gets its word back. */
	onLeave: () => void;
	/** Says whose name goes here, while the word in it is one the page came with. */
	invites: boolean;
}

/**
 * The one large box of the names page, where a name or any word is typed. No kit part's job: a
 * panel's field is a row among others, and this is the page.
 */
export const NameField = ({ ref, value, onChange, onLeave, invites }: INameFieldProps) => {
	// Done typing: a phone puts its keyboard away, and the picture gets the room.
	useHotkey("Enter", () => ref.current?.blur(), {
		target: ref,
		ignoreInputs: false,
		meta: { name: "Done" },
	});
	return (
		<label className={styles.field}>
			<input
				ref={ref}
				className={styles.input}
				type="text"
				aria-label="A name or any word"
				placeholder="Type a name"
				value={value}
				maxLength={MOST_NAME_LENGTH}
				spellCheck={false}
				autoComplete="off"
				autoCorrect="off"
				autoCapitalize="words"
				enterKeyHint="done"
				onFocus={(event) => event.target.select()}
				onChange={(event) => onChange(event.target.value)}
				onBlur={onLeave}
			/>

			{invites && (
				<span className={styles.invitation} aria-hidden>
					Type your name
				</span>
			)}
		</label>
	);
};
