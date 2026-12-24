import { formatForDisplay, useHotkeys } from "@tanstack/react-hotkeys";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { hotkeyWhen, isTyping } from "#/editor/typing";

import { Button, IconButton, SearchField, Tooltip, useDialogInFront } from "./kit";
import { type IUndoButtonsProps, UndoButtons } from "./UndoButtons";

import styles from "./ColumnHead.module.css";

/** What's typed into the settings' search, and where it goes. */
interface ISettingsSearch {
	query: string;
	onQuery: (query: string) => void;
}

interface IColumnHeadProps {
	/** The one button's words: Randomize, and for a grid Randomize all. */
	name: string;
	/** What it throws and what it leaves. */
	hint: string;
	onRandomize: () => void;
	/** Undo and Redo, where there's no bar for them (the dialog, or the page on a phone). */
	undo?: IUndoButtonsProps;
	/** A search over every setting, which takes the row while it's used (one pattern's). */
	search?: ISettingsSearch;
	/** Under the row and pinned with it. */
	under?: ReactNode;
}

/** Whether a letter is for what has the keyboard: a field, or a list that goes to what's typed. */
const takesLetters = (target: EventTarget | null) =>
	isTyping(target) ||
	(target instanceof Element &&
		target.closest('[role="combobox"], [role="listbox"], [role="menu"]') !== null);

/**
 * The top of the settings, pinned as they scroll: the one throw of everything, and the search. Each
 * group under it has a die of its own for what's in it.
 */
export const ColumnHead = ({ name, hint, onRandomize, undo, search, under }: IColumnHeadProps) => {
	const [isSearching, setSearching] = useState(false);
	const box = useRef<HTMLInputElement>(null);
	// The box takes the keyboard as soon as it's drawn in the row's place.
	useEffect(() => {
		if (isSearching) {
			box.current?.focus();
		}
	}, [isSearching]);
	// The key is the page's own: in the editor's dialog R would be a letter of someone's drawing.
	const isPage = useDialogInFront() === null;
	const throwKey = hotkeyWhen((target) => !takesLetters(target), onRandomize);
	useHotkeys([{ hotkey: "R", ...throwKey, options: { ...throwKey.options, meta: { name } } }], {
		enabled: isPage,
	});
	// Left empty, the box gives the row back.
	const isOpen = !!search && (isSearching || search.query !== "");
	return (
		<div
			className={styles.head}
			onBlur={() => {
				if (search?.query === "") {
					setSearching(false);
				}
			}}
		>
			<div className={styles.row}>
				{isOpen ? (
					<SearchField
						label="Search settings"
						placeholder="Search every setting"
						value={search.query}
						inputRef={box}
						onChange={search.onQuery}
					/>
				) : (
					<>
						<Tooltip label={hint} shortcut={isPage ? formatForDisplay("R") : undefined}>
							<Button icon="dice" block onClick={onRandomize}>
								{name}
							</Button>
						</Tooltip>

						{undo && <UndoButtons {...undo} />}

						{search && (
							<IconButton
								icon="search"
								label="Search every setting"
								onClick={() => setSearching(true)}
							/>
						)}
					</>
				)}
			</div>

			{under}
		</div>
	);
};
