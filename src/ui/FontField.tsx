import { useRef, useState } from "react";

import { addFontFile, fontChoices } from "#/editor/text";

import { IconButton, SelectField } from "./kit";

import styles from "./FontField.module.css";

interface IFontFieldProps {
	/** The font's id: one of the built-in ones, or one added from a file. */
	value: string;
	onChange: (fontId: string) => void;
}

/** Whether a font can be set in right now: built in, or added from a file in this browser. */
export const hasFont = (fontId: string) => fontChoices().some((choice) => choice.id === fontId);

/**
 * The font a text is set in: the built-in ones and those added from files, with a button that
 * adds another from a file (kept in this browser) and picks it. Wherever a font is chosen.
 */
export const FontField = ({ value, onChange }: IFontFieldProps) => {
	const fileInput = useRef<HTMLInputElement>(null);
	// The fonts on offer aren't in a store: a font added here draws the list again.
	const [, setAdded] = useState(0);
	const choices = fontChoices();
	return (
		<>
			<SelectField
				label="Font"
				value={value}
				options={[
					...choices.map((choice) => ({ value: choice.id, label: choice.label })),
					...(hasFont(value) ? [] : [{ value, label: "Missing font" }]),
				]}
				onChange={onChange}
				action={
					<IconButton
						size="sm"
						icon="upload"
						label="Add font…"
						about="A TTF, OTF or WOFF file from this computer. It's kept in this browser and sent nowhere."
						onClick={() => fileInput.current?.click()}
					/>
				}
			/>

			<input
				ref={fileInput}
				className={styles.file}
				type="file"
				accept=".ttf,.otf,.woff"
				aria-label="Font file"
				tabIndex={-1}
				onChange={(event) => {
					const file = event.target.files?.[0];
					event.target.value = "";
					if (file) {
						void addFontFile(file).then((choice) => {
							if (choice) {
								setAdded((count) => count + 1);
								onChange(choice.id);
							}
						});
					}
				}}
			/>
		</>
	);
};
